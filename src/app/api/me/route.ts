import { checkCharacter, currentUser, fail, json, readBody, updateCharacter } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const [[device], [deaths]] = await Promise.all([
    sql<{ devices: number; last_seen: string | null }>("SELECT count(*)::int AS devices, max(last_seen) AS last_seen FROM devices WHERE user_id = $1", [user.id]),
    sql<{ total: number }>("SELECT count(*)::int AS total FROM deaths WHERE user_id = $1", [user.id]),
  ]);
  return json({ user, deaths: deaths.total, device: { linked: device.devices > 0, lastSeen: device.last_seen } });
}

// Crear o cambiar el personaje: entrenador y color.
export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const body = await readBody(request);
  const problem = checkCharacter(body?.trainer, body?.color);
  if (problem) return fail(problem);
  return json({ user: await updateCharacter(user.id, body!.trainer as string, body!.color as string) });
}
