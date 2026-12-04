import { connection } from "next/server";
import { json } from "@/lib/auth";
import { databaseUrl, sql } from "@/lib/db";

// Diagnóstico del despliegue: dice qué falta configurar, sin mostrar valores secretos.
export async function GET() {
  await connection();
  let database = "sin configurar";
  let queryMs: number | null = null;
  const dbRegion = databaseUrl().match(/\.([a-z]{2}-[a-z]+-\d)\.aws/)?.[1] ?? null;
  if (databaseUrl()) {
    try {
      await sql("SELECT 1");
      const start = Date.now();
      await sql("SELECT 1");
      queryMs = Date.now() - start;
      database = "ok";
    }
    catch (error) { database = "error: " + (error as Error).message.slice(0, 160); }
  }
  return json({
    database,
    sessionSecret: Boolean(process.env.SESSION_SECRET),
    adminNick: Boolean(process.env.ADMIN_NICK),
    realtime: Boolean(process.env.ABLY_API_KEY),
    functionRegion: process.env.VERCEL_REGION ?? null,
    dbRegion,
    queryMs,
  });
}
