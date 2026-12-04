import { currentUser, fail, json } from "@/lib/auth";
import { getLocke, isMember } from "@/lib/lockes";
import { standings } from "@/lib/score";

// Clasificación del Quadralocke: vidas, puntos, hitos, torneos, logros, sanciones y cementerio.
export async function GET(request: Request, ctx: RouteContext<"/api/lockes/[id]/standings">) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const locke = await getLocke(Number((await ctx.params).id));
  if (!locke || !(await isMember(locke.id, user.id))) return fail("No eres miembro de este Nuzlocke.", 403);
  return json(await standings(locke));
}
