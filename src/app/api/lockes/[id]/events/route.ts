import { currentUser, fail, json } from "@/lib/auth";
import { listEvents } from "@/lib/events";
import { getLocke, isMember } from "@/lib/lockes";

// Foro del Nuzlocke: ?before=<id> para ver más antiguos, ?all=1 para exportar todo.
export async function GET(request: Request, ctx: RouteContext<"/api/lockes/[id]/events">) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const locke = await getLocke(Number((await ctx.params).id));
  if (!locke || !(await isMember(locke.id, user.id))) return fail("No eres miembro de este Nuzlocke.", 403);
  const params = new URL(request.url).searchParams;
  const before = Number(params.get("before"));
  return json(await listEvents(locke.id, Number.isInteger(before) && before > 0 ? before : null, params.get("all") === "1"));
}
