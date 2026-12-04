import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";

// Borra un jugador junto con sus programas vinculados y sus muertes. El administrador no puede borrarse a sí mismo.
export async function DELETE(request: Request, ctx: RouteContext<"/api/admin/users/[id]">) {
  const user = await currentUser(request);
  if (!user?.isAdmin) return fail("Solo el administrador.", 403);
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return fail("ID inválido.");
  if (id === user.id) return fail("No puedes borrar tu propia cuenta.");
  await sql("DELETE FROM users WHERE id = $1", [id]);
  return json({ ok: true });
}
