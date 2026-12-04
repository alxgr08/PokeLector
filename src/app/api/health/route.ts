import { connection } from "next/server";
import { json } from "@/lib/auth";
import { databaseUrl, sql } from "@/lib/db";

// Diagnóstico del despliegue: dice qué falta configurar, sin mostrar valores secretos.
export async function GET() {
  await connection();
  let database = "sin configurar";
  if (databaseUrl()) {
    try { await sql("SELECT 1"); database = "ok"; }
    catch (error) { database = "error: " + (error as Error).message.slice(0, 160); }
  }
  return json({
    database,
    sessionSecret: Boolean(process.env.SESSION_SECRET),
    adminNick: Boolean(process.env.ADMIN_NICK),
    realtime: Boolean(process.env.ABLY_API_KEY),
  });
}
