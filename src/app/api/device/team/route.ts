import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";
import { applyBadges } from "@/lib/badges";
import { lockeChannel, publish } from "@/lib/realtime";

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
  const medals = Number.isInteger(body.badges) && (body.badges as number) >= 0 && (body.badges as number) <= 255 ? (body.badges as number) : null;
  await sql(
    `INSERT INTO locke_teams (locke_id, user_id, save_name, saved_at, uploaded_at, format, legal, showdown, issues, party, badges)
     VALUES ($1, $2, $3, $4, now(), $5, $6, $7, $8, $9, $10)
     ON CONFLICT (locke_id, user_id) DO UPDATE SET save_name = $3, saved_at = $4, uploaded_at = now(), format = $5,
       legal = $6, showdown = $7, issues = $8, party = $9, badges = COALESCE($10, locke_teams.badges)`,
    [locke.id, user.id, text(body.saveName, 120), savedAt, text(body.format, 60), body.legal === true, text(body.showdown, 20000), JSON.stringify(issues), JSON.stringify(party), medals],
  );
  await publish(lockeChannel(locke.id), "team", { userId: user.id });
  // Antes de empezar solo se guardan: se aplican al empezar el Nuzlocke.
  if (locke.status === "closed" && medals !== null) await applyBadges(locke.id, user.id, medals);
  return json({ ok: true });
}
