import { createDeviceToken, fail, json, readBody, verifyUser } from "@/lib/auth";

// PokeLector se vincula con el nick y la contraseña de la web y recibe un token propio.
export async function POST(request: Request) {
  const body = await readBody(request);
  const user = await verifyUser(body?.nick, body?.password);
  if (!user) return fail("Nick o contraseña incorrectos.", 401);
  return json({ nick: user.nick, token: await createDeviceToken(user) });
}
