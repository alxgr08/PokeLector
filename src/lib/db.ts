// Acceso a datos: Neon Postgres en producción (DATABASE_URL) y PGlite en local, con el mismo SQL.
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
  `CREATE TABLE IF NOT EXISTS teams (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    save_name TEXT,
    saved_at TIMESTAMPTZ,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    format TEXT,
    legal BOOLEAN NOT NULL DEFAULT FALSE,
    showdown TEXT,
    issues JSONB NOT NULL DEFAULT '[]',
    party JSONB NOT NULL DEFAULT '[]'
  )`,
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
];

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
  for (const statement of SCHEMA) await query(statement);
  return query;
}

export async function sql<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!cache.cuadraloqueDb) cache.cuadraloqueDb = connect().catch((error) => { cache.cuadraloqueDb = null; throw error; });
  return (await (await cache.cuadraloqueDb)(text, params)) as T[];
}
