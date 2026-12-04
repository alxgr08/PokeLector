import { currentUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { invitationsFor, lockesOf, openLockes, summary } from "@/lib/lockes";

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
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const max = body?.maxPlayers;
  if (name.length < 3 || name.length > 40) return fail("El nombre del Nuzlocke debe tener de 3 a 40 caracteres.");
  if (typeof max !== "number" || !Number.isInteger(max) || max < 1 || max > 4) return fail("Un Nuzlocke admite de 1 a 4 jugadores.");
  const [locke] = await sql<{ id: number }>(
    "INSERT INTO lockes (name, owner_id, max_players) VALUES ($1, $2, $3) RETURNING id",
    [name, user.id, max],
  );
  await sql("INSERT INTO locke_members (locke_id, user_id) VALUES ($1, $2)", [locke.id, user.id]);
  return json({ id: locke.id });
}
