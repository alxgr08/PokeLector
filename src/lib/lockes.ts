// Lockes: grupos de 1 a 4 jugadores. Mientras están abiertos se puede entrar y salir; al cerrarlos empieza
// la partida y todos los miembros ven en tiempo real las muertes de los demás.
import { sql } from "./db";
import { DEFAULT_LIVES, type Mode } from "./quadra";

export type LockeRow = {
  id: number;
  name: string;
  owner_id: number;
  owner: string;
  max_players: number;
  status: "open" | "closed" | "finished";
  started_at: string | null;
  finished_at: string | null;
  finish_requested_at: string | null;
  winners: number[];
  members: number;
  lives: number;
  mode: "serio" | "flexible";
};

const SELECT = `SELECT l.id, l.name, l.owner_id, o.nick AS owner, l.max_players, l.status, l.started_at, l.lives, l.mode, l.finished_at, l.finish_requested_at, l.winners,
  (SELECT count(*)::int FROM locke_members m WHERE m.locke_id = l.id) AS members
  FROM lockes l JOIN users o ON o.id = l.owner_id`;

export function summary(l: LockeRow) {
  return { id: l.id, name: l.name, owner: l.owner, maxPlayers: l.max_players, status: l.status, startedAt: l.started_at, members: l.members, lives: l.lives, mode: l.mode,
    finishedAt: l.finished_at, finishRequestedAt: l.finish_requested_at, winners: l.winners ?? [] };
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
  // Primero el Nuzlocke donde el jugador envió equipo más recientemente desde PokeLector.
  return sql<LockeRow>(
    `${SELECT} WHERE l.id IN (SELECT locke_id FROM locke_members WHERE user_id = $1)
     ORDER BY (SELECT GREATEST(t.uploaded_at, t.live_at) FROM locke_teams t WHERE t.locke_id = l.id AND t.user_id = $1) DESC NULLS LAST, l.created_at DESC`,
    [userId],
  );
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

export const MAX_OWNED = 2;

function checkName(name: unknown): string | { title: string } {
  const title = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  return title.length < 3 || title.length > 40 ? "El nombre del Nuzlocke debe tener de 3 a 40 caracteres." : { title };
}

const taken = (title: string) => `Ya existe un Nuzlocke llamado «${title}». Elige otro nombre.`;

// Crea el Nuzlocke con nombre único. Cada jugador puede crear 2, salvo el administrador.
export function checkRules(lives: unknown, mode: unknown): { lives: number; mode: Mode } | string {
  const count = lives === undefined ? DEFAULT_LIVES : lives;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 99) return "Las vidas deben ser de 1 a 99.";
  const kind = mode === undefined ? "serio" : mode;
  if (kind !== "serio" && kind !== "flexible") return "Elige el modo serio o flexible.";
  return { lives: count, mode: kind };
}

export async function createLocke(user: { id: number; isAdmin: boolean }, name: unknown, max: unknown, lives?: unknown, mode?: unknown): Promise<{ id: number } | string> {
  const checked = checkName(name);
  if (typeof checked === "string") return checked;
  const { title } = checked;
  if (typeof max !== "number" || !Number.isInteger(max) || max < 1 || max > 4) return "Un Nuzlocke admite de 1 a 4 jugadores.";
  const rules = checkRules(lives, mode);
  if (typeof rules === "string") return rules;
  const [same] = await sql<{ id: number; owner_id: number; recent: boolean }>(
    "SELECT id, owner_id, created_at > now() - interval '1 minute' AS recent FROM lockes WHERE lower(name) = lower($1)",
    [title],
  );
  // Un doble clic devuelve el que se acaba de crear en vez de fallar.
  if (same) return same.owner_id === user.id && same.recent ? { id: same.id } : taken(title);
  if (!user.isAdmin) {
    const [owned] = await sql<{ total: number }>("SELECT count(*)::int AS total FROM lockes WHERE owner_id = $1", [user.id]);
    if (owned.total >= MAX_OWNED) return `Puedes crear como máximo ${MAX_OWNED} Nuzlockes. Borra uno para crear otro.`;
  }
  const [locke] = await sql<{ id: number }>(
    "INSERT INTO lockes (name, owner_id, max_players, lives, mode) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id",
    [title, user.id, max, rules.lives, rules.mode],
  );
  if (!locke) return taken(title);
  await sql("INSERT INTO locke_members (locke_id, user_id) VALUES ($1, $2)", [locke.id, user.id]);
  return { id: locke.id };
}

// Nuzlocke al que el programa envía datos: el jugador debe ser miembro.
export async function deviceLocke(lockeId: unknown, userId: number) {
  if (typeof lockeId !== "number" || !Number.isInteger(lockeId)) return null;
  const locke = await getLocke(lockeId);
  return locke && (await isMember(locke.id, userId)) ? locke : null;
}

// Añade al jugador solo si el Nuzlocke tiene sitio. Devuelve false si no pudo entrar.
export async function addMember(lockeId: number, userId: number): Promise<boolean> {
  const rows = await sql(
    `INSERT INTO locke_members (locke_id, user_id)
     SELECT $1, $2 WHERE EXISTS (
       SELECT 1 FROM lockes l WHERE l.id = $1
       AND (SELECT count(*) FROM locke_members m WHERE m.locke_id = $1) < l.max_players)
     ON CONFLICT DO NOTHING RETURNING user_id`,
    [lockeId, userId],
  );
  if (rows.length > 0) await sql("DELETE FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  return rows.length > 0;
}
