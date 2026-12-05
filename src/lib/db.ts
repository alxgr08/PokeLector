// Acceso a datos: Neon Postgres en producción (DATABASE_URL) y PGlite en local, con el mismo SQL.
import { LEGACY_TRAINERS_SQL } from "./character";
export type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    nick TEXT NOT NULL,
    nick_key TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS devices (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS deaths (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL,
    species INT NOT NULL,
    level INT NOT NULL,
    slot INT NOT NULL,
    pid TEXT NOT NULL,
    died_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS deaths_recent ON deaths (id DESC)`,
  `ALTER TABLE deaths ADD COLUMN IF NOT EXISTS species_name TEXT`,
  `CREATE TABLE IF NOT EXISTS lockes (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    max_players INT NOT NULL CHECK (max_players BETWEEN 1 AND 4),
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    started_at TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS locke_members (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (locke_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS locke_requests (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('invite', 'request')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (locke_id, user_id)
  )`,
  // Cada jugador juega un Nuzlocke con una ROM concreta: sus muertes y su equipo van solo a ese Nuzlocke.
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS rom_name TEXT`,
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS rom_key TEXT`,
  `ALTER TABLE deaths ADD COLUMN IF NOT EXISTS locke_id INT REFERENCES lockes(id) ON DELETE SET NULL`,
  `CREATE INDEX IF NOT EXISTS deaths_locke ON deaths (locke_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS locke_teams (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    save_name TEXT,
    saved_at TIMESTAMPTZ,
    uploaded_at TIMESTAMPTZ,
    format TEXT,
    legal BOOLEAN NOT NULL DEFAULT FALSE,
    showdown TEXT,
    issues JSONB NOT NULL DEFAULT '[]',
    party JSONB NOT NULL DEFAULT '[]',
    live_party JSONB,
    live_at TIMESTAMPTZ,
    PRIMARY KEY (locke_id, user_id)
  )`,
  // Nombres únicos: los repetidos que ya existían conservan el original en el más antiguo y el resto lleva su número.
  `UPDATE lockes SET name = left(name, 32) || ' #' || id WHERE id NOT IN (SELECT min(id) FROM lockes GROUP BY lower(name))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS lockes_name_unique ON lockes (lower(name))`,
  // Personaje: entrenador elegido y color de su tarjeta.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS trainer TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS color TEXT`,
  // Índices para las búsquedas por jugador: siguen rápidas aunque crezcan las tablas.
  `CREATE INDEX IF NOT EXISTS locke_members_user ON locke_members (user_id)`,
  `CREATE INDEX IF NOT EXISTS locke_requests_user ON locke_requests (user_id)`,
  `CREATE INDEX IF NOT EXISTS devices_user ON devices (user_id)`,
  `CREATE INDEX IF NOT EXISTS deaths_user ON deaths (user_id)`,
  // Intentos fallidos de entrar, para frenar a quien prueba contraseñas.
  `CREATE TABLE IF NOT EXISTS login_failures (nick_key TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS login_failures_key ON login_failures (nick_key, at)`,
  // Momento en que PokeLector se cerró: el equipo en vivo queda fijo como el último detectado.
  `ALTER TABLE locke_teams ADD COLUMN IF NOT EXISTS live_closed_at TIMESTAMPTZ`,
  // Foro: historial de lo que pasa en cada Nuzlocke.
  `CREATE TABLE IF NOT EXISTS locke_events (
    id SERIAL PRIMARY KEY,
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    kind TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS locke_events_recent ON locke_events (locke_id, id DESC)`,
  // Solo la primera vez (tabla vacía): las muertes que ya contaban pasan al foro.
  `INSERT INTO locke_events (locke_id, user_id, kind, data, created_at)
   SELECT d.locke_id, d.user_id, 'death',
     jsonb_build_object('nickname', d.nickname, 'species', d.species, 'speciesName', d.species_name, 'level', d.level, 'slot', d.slot),
     d.received_at
   FROM deaths d JOIN lockes l ON l.id = d.locke_id
   WHERE l.status = 'closed' AND d.received_at >= l.started_at AND NOT EXISTS (SELECT 1 FROM locke_events)
   ORDER BY d.id`,
  // Quadralocke: vidas y modo por Nuzlocke, asiento sorteado y medallas por jugador.
  `ALTER TABLE lockes ADD COLUMN IF NOT EXISTS lives INT NOT NULL DEFAULT 15`,
  `ALTER TABLE lockes ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'serio'`,
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS seat INT`,
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS badges INT NOT NULL DEFAULT 0`,
  `ALTER TABLE locke_teams ADD COLUMN IF NOT EXISTS badges INT`,
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS lives_bonus INT NOT NULL DEFAULT 0`,
  // Vidas que quitó el creador: cada una resta lo mismo que una muerte.
  `ALTER TABLE locke_members ADD COLUMN IF NOT EXISTS lives_removed INT NOT NULL DEFAULT 0`,
  // revoked: revivido en modo flexible. repeat: el Pokémon ya estaba muerto, no cuenta otra vez.
  `ALTER TABLE deaths ADD COLUMN IF NOT EXISTS revoked BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE deaths ADD COLUMN IF NOT EXISTS repeat BOOLEAN NOT NULL DEFAULT FALSE`,
  `CREATE INDEX IF NOT EXISTS deaths_locke_pid ON deaths (locke_id, user_id, pid)`,
  `CREATE TABLE IF NOT EXISTS locke_progress (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    milestone TEXT NOT NULL,
    clean BOOLEAN NOT NULL DEFAULT FALSE,
    source TEXT NOT NULL DEFAULT 'manual',
    at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (locke_id, user_id, milestone)
  )`,
  `CREATE TABLE IF NOT EXISTS locke_matches (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    tournament INT NOT NULL,
    match TEXT NOT NULL,
    winner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    loser_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (locke_id, tournament, match)
  )`,
  `CREATE TABLE IF NOT EXISTS locke_places (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    tournament INT NOT NULL,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place INT NOT NULL,
    PRIMARY KEY (locke_id, tournament, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS locke_awards (
    id SERIAL PRIMARY KEY,
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    code TEXT NOT NULL,
    points INT NOT NULL,
    note TEXT,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS seen_at TIMESTAMPTZ`,
  LEGACY_TRAINERS_SQL,
  // Versiones campeón: se desbloquean para siempre al ganar un torneo, aunque luego se borre el Nuzlocke.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS champion BOOLEAN NOT NULL DEFAULT FALSE`,
  `UPDATE users SET champion = TRUE WHERE NOT champion AND id IN (SELECT user_id FROM locke_places WHERE place = 1)`,
  // Final del Nuzlocke por votación y premio: una versión campeón a elegir por cada Nuzlocke ganado.
  `ALTER TABLE lockes ADD COLUMN IF NOT EXISTS finish_requested_at TIMESTAMPTZ`,
  `ALTER TABLE lockes ADD COLUMN IF NOT EXISTS finished_at TIMESTAMPTZ`,
  `ALTER TABLE lockes ADD COLUMN IF NOT EXISTS winners JSONB NOT NULL DEFAULT '[]'`,
  `CREATE TABLE IF NOT EXISTS locke_finish_votes (
    locke_id INT NOT NULL REFERENCES lockes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vote BOOLEAN NOT NULL,
    PRIMARY KEY (locke_id, user_id)
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS champion_credits INT NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS user_champions (
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    trainer TEXT NOT NULL,
    at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, trainer)
  )`,
  // Quien ya lleva una versión campeón la conserva.
  `INSERT INTO user_champions (user_id, trainer) SELECT id, trainer FROM users WHERE trainer LIKE '%-champion' ON CONFLICT DO NOTHING`,
  `CREATE UNIQUE INDEX IF NOT EXISTS locke_awards_once ON locke_awards (locke_id, user_id, code) WHERE kind = 'achievement'`,
];
// Súbelo al cambiar SCHEMA: así cada arranque en frío hace una sola consulta en vez de todo el esquema.
const SCHEMA_VERSION = 15;

const cache = globalThis as unknown as { cuadraloqueDb?: Promise<Query> | null };

// La integración de Neon en Vercel puede usar cualquiera de estos nombres.
export function databaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_PRISMA_URL || "";
}

async function connect(): Promise<Query> {
  const url = databaseUrl();
  let query: Query;
  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    query = (text, params = []) => sql.query(text, params) as Promise<Row[]>;
  } else {
    if (process.env.VERCEL) throw new Error("Falta DATABASE_URL: conecta Neon al proyecto de Vercel.");
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
    mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    query = async (text, params = []) => (await db.query<Row>(text, params)).rows;
  }
  const current = await query("SELECT version FROM schema_meta").catch(() => []);
  if (current[0]?.version !== SCHEMA_VERSION) {
    for (const statement of SCHEMA) await query(statement);
    await query("CREATE TABLE IF NOT EXISTS schema_meta (version INT NOT NULL)");
    await query("DELETE FROM schema_meta");
    await query("INSERT INTO schema_meta (version) VALUES ($1)", [SCHEMA_VERSION]);
  }
  return query;
}

export async function sql<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!cache.cuadraloqueDb) cache.cuadraloqueDb = connect().catch((error) => { cache.cuadraloqueDb = null; throw error; });
  return (await (await cache.cuadraloqueDb)(text, params)) as T[];
}
