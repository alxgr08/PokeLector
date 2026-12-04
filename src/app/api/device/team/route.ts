import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.slice(0, max) : null);
const int = (value: unknown) => (Number.isInteger(value) ? (value as number) : 0);

// PokeLector envía el equipo del último guardado, ya traducido con los nombres de la ROM del jugador.
export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const body = await readBody(request);
  if (!body || !Array.isArray(body.party)) return fail("Equipo no válido.");
  const party = body.party.slice(0, 6).map((p: Record<string, unknown>) => ({
    slot: int(p?.slot), nickname: text(p?.nickname, 24), species: int(p?.species), speciesName: text(p?.speciesName, 24), level: int(p?.level),
  }));
  const issues = Array.isArray(body.issues) ? body.issues.filter((x: unknown) => typeof x === "string").slice(0, 30).map((x: string) => x.slice(0, 300)) : [];
  const savedAt = typeof body.savedAt === "string" && !Number.isNaN(Date.parse(body.savedAt)) ? new Date(body.savedAt).toISOString() : null;
  await sql(
    `INSERT INTO teams (user_id, save_name, saved_at, uploaded_at, format, legal, showdown, issues, party)
     VALUES ($1, $2, $3, now(), $4, $5, $6, $7, $8)
     ON CONFLICT (user_id) DO UPDATE SET save_name = $2, saved_at = $3, uploaded_at = now(), format = $4, legal = $5, showdown = $6, issues = $7, party = $8`,
    [user.id, text(body.saveName, 120), savedAt, text(body.format, 60), body.legal === true, text(body.showdown, 20000), JSON.stringify(issues), JSON.stringify(party)],
  );
  return json({ ok: true });
}
