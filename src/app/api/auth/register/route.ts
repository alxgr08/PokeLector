import { checkCharacter, checkCredentials, createUser, fail, json, readBody, sessionCookie, withCookie } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await readBody(request);
  const problem = checkCredentials(body?.nick, body?.password) ?? checkCharacter(body?.trainer, body?.color);
  if (problem) return fail(problem);
  const user = await createUser(body!.nick as string, body!.password as string, body!.trainer as string, body!.color as string);
  if (!user) return fail("Ese nick ya existe.", 409);
  return withCookie(json({ user }), await sessionCookie(user));
}
