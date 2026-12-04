import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";
import { addEvent } from "@/lib/events";
import { GYMS } from "@/lib/quadra";
import { lockeChannel, publish } from "@/lib/realtime";
import { counted } from "@/lib/score";

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.slice(0, max) : null);
const int = (value: unknown) => (Number.isInteger(value) ? (value as number) : 0);

// PokeLector envía el equipo del último guardado, ya traducido con los nombres de la ROM del jugador.
export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const body = await readBody(request);
  const locke = await deviceLocke(body?.lockeId, user.id);
  if (!locke) return fail("No eres miembro de ese Nuzlocke.", 403);
  if (!Array.isArray(body?.party)) return fail("Equipo no válido.");
  const party = body.party.slice(0, 6).map((p: Record<string, unknown>) => ({
    slot: int(p?.slot), pid: typeof p?.pid === "string" && /^[0-9a-f]{8}$/.test(p.pid) ? p.pid : null, nickname: text(p?.nickname, 24), species: int(p?.species), speciesName: text(p?.speciesName, 24), level: int(p?.level),
  }));
  const issues = Array.isArray(body.issues) ? body.issues.filter((x: unknown) => typeof x === "string").slice(0, 30).map((x: string) => x.slice(0, 300)) : [];
  const savedAt = typeof body.savedAt === "string" && !Number.isNaN(Date.parse(body.savedAt)) ? new Date(body.savedAt).toISOString() : null;
  await sql(
    `INSERT INTO locke_teams (locke_id, user_id, save_name, saved_at, uploaded_at, format, legal, showdown, issues, party)
     VALUES ($1, $2, $3, $4, now(), $5, $6, $7, $8, $9)
     ON CONFLICT (locke_id, user_id) DO UPDATE SET save_name = $3, saved_at = $4, uploaded_at = now(), format = $5,
       legal = $6, showdown = $7, issues = $8, party = $9`,
    [locke.id, user.id, text(body.saveName, 120), savedAt, text(body.format, 60), body.legal === true, text(body.showdown, 20000), JSON.stringify(issues), JSON.stringify(party)],
  );
  await publish(lockeChannel(locke.id), "team", { userId: user.id });
  const medals = body.badges;
  if (locke.status === "closed" && typeof medals === "number" && Number.isInteger(medals) && medals >= 0 && medals <= 255) await badges(locke.id, user.id, medals);
  return json({ ok: true });
}

// Medallas nuevas del guardado: cada una es su gimnasio vencido. Sin muertes si no hubo ninguna desde el hito anterior.
async function badges(lockeId: number, userId: number, value: number) {
  const [row] = await sql<{ badges: number }>("SELECT badges FROM locke_members WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  if (!row || row.badges === value) return;
  await sql("UPDATE locke_members SET badges = $3 WHERE locke_id = $1 AND user_id = $2", [lockeId, userId, value]);
  const gained = GYMS.map((g, i) => ({ g, i })).filter(({ i }) => (value & (1 << i)) && !(row.badges & (1 << i)));
  for (const { g, i } of gained) {
    const [{ clean }] = await sql<{ clean: boolean }>(
      `SELECT NOT EXISTS (
         SELECT 1 FROM deaths d JOIN lockes l ON l.id = d.locke_id WHERE ${counted("$1")} AND d.user_id = $2
         AND d.received_at > COALESCE((SELECT max(at) FROM locke_progress WHERE locke_id = $1 AND user_id = $2 AND milestone LIKE 'gym%'), l.started_at)
       ) AS clean`,
      [lockeId, userId],
    );
    const added = await sql(
      "INSERT INTO locke_progress (locke_id, user_id, milestone, clean, source) VALUES ($1, $2, $3, $4, 'auto') ON CONFLICT DO NOTHING RETURNING milestone",
      [lockeId, userId, g.id, clean],
    );
    if (added.length) await addEvent(lockeId, userId, "milestone", { milestone: g.id, gym: i + 1, clean, auto: true });
  }
}
