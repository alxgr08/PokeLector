import { checkCredentials, createDeviceToken, createUser, fail, json, readBody } from "@/lib/auth";

// Crear la cuenta desde PokeLector: es la misma cuenta de la web y queda vinculada al instante.
export async function POST(request: Request) {
  const body = await readBody(request);
  const problem = checkCredentials(body?.nick, body?.password);
  if (problem) return fail(problem);
  const user = await createUser(body!.nick as string, body!.password as string);
  if (!user) return fail("Ese nick ya existe.", 409);
  return json({ nick: user.nick, token: await createDeviceToken(user) });
}
