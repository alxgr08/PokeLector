import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function DELETE(request: Request, ctx: RouteContext<"/api/admin/deaths/[id]">) {
  const user = await currentUser(request);
  if (!user?.isAdmin) return fail("Solo el administrador.", 403);
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return fail("ID inválido.");
  await sql("DELETE FROM deaths WHERE id = $1", [id]);
  return json({ ok: true });
}
