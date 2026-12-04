import { currentUser, fail, json, readBody } from "@/lib/auth";
import { createLocke, invitationsFor, lockesOf, openLockes, summary } from "@/lib/lockes";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const [mine, invitations, open] = await Promise.all([lockesOf(user.id), invitationsFor(user.id), openLockes(user.id)]);
  return json({
    mine: mine.map(summary),
    invitations: invitations.map(summary),
    open: open.filter((l) => l.mine !== "invite").map((l) => ({ ...summary(l), requested: l.mine === "request" })),
  });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const body = await readBody(request);
  const created = await createLocke(user, body?.name, body?.maxPlayers, body?.lives, body?.mode);
  return typeof created === "string" ? fail(created) : json(created);
}
