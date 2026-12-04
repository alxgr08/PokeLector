// Lockes: grupos de 1 a 4 jugadores. Mientras están abiertos se puede entrar y salir; al cerrarlos empieza
// la partida y todos los miembros ven en tiempo real las muertes de los demás.
import { sql } from "./db";

export type LockeRow = {
  id: number;
  name: string;
  owner_id: number;
  owner: string;
  max_players: number;
  status: "open" | "closed";
  started_at: string | null;
  members: number;
};

const SELECT = `SELECT l.id, l.name, l.owner_id, o.nick AS owner, l.max_players, l.status, l.started_at,
  (SELECT count(*)::int FROM locke_members m WHERE m.locke_id = l.id) AS members
  FROM lockes l JOIN users o ON o.id = l.owner_id`;

export function summary(l: LockeRow) {
  return { id: l.id, name: l.name, owner: l.owner, maxPlayers: l.max_players, status: l.status, startedAt: l.started_at, members: l.members };
}

export async function getLocke(id: number): Promise<LockeRow | null> {
  const rows = await sql<LockeRow>(`${SELECT} WHERE l.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function isMember(lockeId: number, userId: number): Promise<boolean> {
  const rows = await sql("SELECT 1 FROM locke_members WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  return rows.length > 0;
}

export async function lockesOf(userId: number): Promise<LockeRow[]> {
  return sql<LockeRow>(`${SELECT} WHERE l.id IN (SELECT locke_id FROM locke_members WHERE user_id = $1) ORDER BY l.created_at DESC`, [userId]);
}

export async function openLockes(userId: number) {
  return sql<LockeRow & { mine: string | null }>(
    `${SELECT.replace("FROM lockes l", ", (SELECT kind FROM locke_requests r WHERE r.locke_id = l.id AND r.user_id = $1) AS mine FROM lockes l")}
     WHERE l.status = 'open' AND l.id NOT IN (SELECT locke_id FROM locke_members WHERE user_id = $1)
     ORDER BY l.created_at DESC LIMIT 30`,
    [userId],
  );
}

export async function invitationsFor(userId: number): Promise<LockeRow[]> {
  return sql<LockeRow>(
    `${SELECT} WHERE l.status = 'open' AND l.id IN (SELECT locke_id FROM locke_requests WHERE user_id = $1 AND kind = 'invite')
     ORDER BY l.created_at DESC`,
    [userId],
  );
}

// Lockes en curso del jugador: a ellos se envía cada muerte que detecta su PokeLector.
export async function activeLockeIds(userId: number): Promise<number[]> {
  const rows = await sql<{ id: number }>(
    `SELECT l.id FROM lockes l JOIN locke_members m ON m.locke_id = l.id WHERE m.user_id = $1 AND l.status = 'closed'`,
    [userId],
  );
  return rows.map((r) => r.id);
}

// Añade al jugador solo si el locke sigue abierto y tiene sitio. Devuelve false si no pudo entrar.
export async function addMember(lockeId: number, userId: number): Promise<boolean> {
  const rows = await sql(
    `INSERT INTO locke_members (locke_id, user_id)
     SELECT $1, $2 WHERE EXISTS (
       SELECT 1 FROM lockes l WHERE l.id = $1 AND l.status = 'open'
       AND (SELECT count(*) FROM locke_members m WHERE m.locke_id = $1) < l.max_players)
     ON CONFLICT DO NOTHING RETURNING user_id`,
    [lockeId, userId],
  );
  if (rows.length > 0) await sql("DELETE FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  return rows.length > 0;
}
