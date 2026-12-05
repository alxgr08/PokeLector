import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { isChampion, isColor, isTrainer } from "./character";
import { sql } from "./db";

export type User = { id: number; nick: string; isAdmin: boolean; trainer: string | null; color: string | null };

type UserRow = { id: number; nick: string; is_admin: boolean; trainer: string | null; color: string | null };
const USER_COLUMNS = "id, nick, is_admin, trainer, color";

function toUser(row: UserRow): User {
  return { id: row.id, nick: row.nick, isAdmin: row.is_admin, trainer: row.trainer, color: row.color };
}

const COOKIE = "cq_session";
const MAX_AGE = 60 * 60 * 24 * 30;
const NICK = /^[A-Za-z0-9_]{3,16}$/;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value && process.env.VERCEL) throw new Error("Falta SESSION_SECRET en Vercel.");
  return new TextEncoder().encode(value ?? "solo-para-desarrollo-local");
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function checkCredentials(nick: unknown, password: unknown): string | null {
  if (typeof nick !== "string" || !NICK.test(nick)) return "El nick debe tener de 3 a 16 letras, números o _.";
  if (typeof password !== "string" || password.length < 4 || password.length > 64) return "La contraseña debe tener de 4 a 64 caracteres.";
  return null;
}

export function checkCharacter(trainer: unknown, color: unknown, owned: readonly string[] = []): string | null {
  if (!isTrainer(trainer)) return "Elige un entrenador.";
  if (isChampion(trainer) && !owned.includes(trainer)) return "Esa versión campeón no es tuya: se gana al ganar un Nuzlocke.";
  if (!isColor(color)) return "Elige un color.";
  return null;
}

export async function createUser(nick: string, password: string, trainer: string | null = null, color: string | null = null): Promise<User | null> {
  const key = nick.toLowerCase();
  const admin = key === (process.env.ADMIN_NICK ?? "").toLowerCase();
  const hash = await bcrypt.hash(password, 10);
  const rows = await sql<UserRow>(
    `INSERT INTO users (nick, nick_key, password_hash, is_admin, trainer, color) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (nick_key) DO NOTHING RETURNING ${USER_COLUMNS}`,
    [nick, key, hash, admin, trainer, color],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

// Versiones campeón: cada Nuzlocke ganado da derecho a elegir una; las elegidas quedan para siempre.
export async function champions(userId: number): Promise<{ owned: string[]; available: number }> {
  const [[user], owned] = await Promise.all([
    sql<{ credits: number }>("SELECT champion_credits AS credits FROM users WHERE id = $1", [userId]),
    sql<{ trainer: string }>("SELECT trainer FROM user_champions WHERE user_id = $1 ORDER BY at", [userId]),
  ]);
  return { owned: owned.map((o) => o.trainer), available: Math.max(0, (user?.credits ?? 0) - owned.length) };
}

// Gasta uno de sus premios en una versión campeón nueva.
export async function claimChampion(userId: number, trainer: string): Promise<boolean> {
  const rows = await sql(
    `INSERT INTO user_champions (user_id, trainer)
     SELECT $1, $2 WHERE (SELECT champion_credits FROM users WHERE id = $1) > (SELECT count(*) FROM user_champions WHERE user_id = $1)
     ON CONFLICT DO NOTHING RETURNING trainer`,
    [userId, trainer],
  );
  return rows.length > 0;
}

export async function updateCharacter(userId: number, trainer: string, color: string): Promise<User | null> {
  const rows = await sql<UserRow>(`UPDATE users SET trainer = $2, color = $3 WHERE id = $1 RETURNING ${USER_COLUMNS}`, [userId, trainer, color]);
  return rows[0] ? toUser(rows[0]) : null;
}

export async function verifyUser(nick: unknown, password: unknown): Promise<User | null> {
  if (typeof nick !== "string" || typeof password !== "string") return null;
  const rows = await sql<UserRow & { password_hash: string }>(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE nick_key = $1`,
    [nick.toLowerCase()],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return null;
  return toUser(row);
}

const MAX_FAILURES = 10;
const LOCK_MINUTES = 15;

// Entrar con nick y contraseña. Tras 10 fallos en 15 minutos ese nick queda bloqueado un rato.
export async function login(nick: unknown, password: unknown): Promise<User | string> {
  const wrong = "Nick o contraseña incorrectos.";
  if (typeof nick !== "string" || typeof password !== "string" || nick.length > 32) return wrong;
  const key = nick.toLowerCase();
  const [recent] = await sql<{ total: number }>(
    `SELECT count(*)::int AS total FROM login_failures WHERE nick_key = $1 AND at > now() - make_interval(mins => $2)`,
    [key, LOCK_MINUTES],
  );
  if (recent.total >= MAX_FAILURES) return `Demasiados intentos fallidos. Espera ${LOCK_MINUTES} minutos e inténtalo de nuevo.`;
  const user = await verifyUser(nick, password);
  if (user) {
    await sql("DELETE FROM login_failures WHERE nick_key = $1 OR at < now() - interval '1 day'", [key]);
    return user;
  }
  await sql("INSERT INTO login_failures (nick_key) VALUES ($1)", [key]);
  return wrong;
}

export async function sessionCookie(user: User): Promise<string> {
  const token = await new SignJWT({ uid: user.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function withCookie(response: Response, cookie: string): Response {
  response.headers.append("Set-Cookie", cookie);
  return response;
}

export async function currentUser(request: Request): Promise<User | null> {
  const cookie = request.headers.get("cookie") ?? "";
  const token = cookie.split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const rows = await sql<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [payload.uid]);
    return rows[0] ? toUser(rows[0]) : null;
  } catch {
    return null;
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createDeviceToken(user: User): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql("INSERT INTO devices (user_id, token_hash, last_seen) VALUES ($1, $2, now())", [user.id, hashToken(token)]);
  // Cada vinculación crea un token: se conservan los 5 más recientes del jugador y se borran los viejos.
  await sql(
    `DELETE FROM devices WHERE user_id = $1 AND id NOT IN (SELECT id FROM devices WHERE user_id = $1 ORDER BY last_seen DESC NULLS LAST, id DESC LIMIT 5)`,
    [user.id],
  );
  return token;
}

export async function deviceUser(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const rows = await sql<UserRow>(
    `UPDATE devices SET last_seen = now() FROM users
     WHERE devices.token_hash = $1 AND users.id = devices.user_id
     RETURNING users.id, users.nick, users.is_admin, users.trainer, users.color`,
    [hashToken(header.slice(7).trim())],
  );
  return rows[0] ? toUser(rows[0]) : null;
}
