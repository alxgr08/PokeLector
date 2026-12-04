import { fail, json, login, readBody, sessionCookie, withCookie } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await readBody(request);
  const user = await login(body?.nick, body?.password);
  if (typeof user === "string") return fail(user, 401);
  return withCookie(json({ user }), await sessionCookie(user));
}
