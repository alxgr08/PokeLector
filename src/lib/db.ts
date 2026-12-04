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
