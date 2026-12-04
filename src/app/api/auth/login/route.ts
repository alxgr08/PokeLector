import { fail, json, readBody, sessionCookie, verifyUser, withCookie } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await readBody(request);
  const user = await verifyUser(body?.nick, body?.password);
  if (!user) return fail("Nick o contraseña incorrectos.", 401);
  return withCookie(json({ user }), await sessionCookie(user));
}
