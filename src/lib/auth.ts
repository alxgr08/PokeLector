import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "./db";

export type User = { id: number; nick: string; isAdmin: boolean };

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

export async function createUser(nick: string, password: string): Promise<User | null> {
  const key = nick.toLowerCase();
  const admin = key === (process.env.ADMIN_NICK ?? "").toLowerCase();
  const hash = await bcrypt.hash(password, 10);
  const rows = await sql<{ id: number; nick: string; is_admin: boolean }>(
    `INSERT INTO users (nick, nick_key, password_hash, is_admin) VALUES ($1, $2, $3, $4)
     ON CONFLICT (nick_key) DO NOTHING RETURNING id, nick, is_admin`,
    [nick, key, hash, admin],
  );
  return rows[0] ? { id: rows[0].id, nick: rows[0].nick, isAdmin: rows[0].is_admin } : null;
}

export async function verifyUser(nick: unknown, password: unknown): Promise<User | null> {
  if (typeof nick !== "string" || typeof password !== "string") return null;
  const rows = await sql<{ id: number; nick: string; is_admin: boolean; password_hash: string }>(
    "SELECT id, nick, is_admin, password_hash FROM users WHERE nick_key = $1",
    [nick.toLowerCase()],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return null;
  return { id: row.id, nick: row.nick, isAdmin: row.is_admin };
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
    const rows = await sql<{ id: number; nick: string; is_admin: boolean }>(
      "SELECT id, nick, is_admin FROM users WHERE id = $1",
      [payload.uid],
    );
    return rows[0] ? { id: rows[0].id, nick: rows[0].nick, isAdmin: rows[0].is_admin } : null;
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
  return token;
}

export async function deviceUser(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const rows = await sql<{ id: number; nick: string; is_admin: boolean }>(
    `UPDATE devices SET last_seen = now() FROM users
     WHERE devices.token_hash = $1 AND users.id = devices.user_id
     RETURNING users.id, users.nick, users.is_admin`,
    [hashToken(header.slice(7).trim())],
  );
  return rows[0] ? { id: rows[0].id, nick: rows[0].nick, isAdmin: rows[0].is_admin } : null;
}
