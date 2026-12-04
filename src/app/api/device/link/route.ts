import { createDeviceToken, fail, json, login, readBody } from "@/lib/auth";

// PokeLector se vincula con el nick y la contraseña de la web y recibe un token propio.
export async function POST(request: Request) {
  const body = await readBody(request);
  const user = await login(body?.nick, body?.password);
  if (typeof user === "string") return fail(user, 401);
  return json({ nick: user.nick, token: await createDeviceToken(user) });
}
