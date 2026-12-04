import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { createLocke } from "@/lib/lockes";

// Nuzlockes del jugador para elegir en PokeLector antes de jugar.
export async function GET(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const lockes = await sql(
    `SELECT l.id, l.name, o.nick AS owner, l.status, l.max_players AS "maxPlayers", m.rom_name AS "romName",
       (SELECT count(*)::int FROM locke_members x WHERE x.locke_id = l.id) AS members
     FROM locke_members m JOIN lockes l ON l.id = m.locke_id JOIN users o ON o.id = l.owner_id
     WHERE m.user_id = $1 ORDER BY (l.status = 'closed') DESC, l.created_at DESC`,
    [user.id],
  );
  return json({ lockes });
}

export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const body = await readBody(request);
  const created = await createLocke(user.id, body?.name, body?.maxPlayers);
  return typeof created === "string" ? fail(created) : json(created);
}
