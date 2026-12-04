import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getLocke, isMember } from "@/lib/lockes";

// Muertes compartidas del locke: solo las de sus miembros desde que se cerró.
export async function GET(request: Request, ctx: RouteContext<"/api/lockes/[id]/deaths">) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const locke = await getLocke(Number((await ctx.params).id));
  if (!locke || !(await isMember(locke.id, user.id))) return fail("No eres miembro de este Nuzlocke.", 403);
  if (locke.status !== "closed") return json({ deaths: [] });
  const deaths = await sql(
    `SELECT d.id, u.nick AS player, d.nickname, d.species, d.species_name AS "speciesName", d.level, d.slot, d.died_at AS "diedAt"
     FROM deaths d JOIN users u ON u.id = d.user_id
     JOIN locke_members m ON m.user_id = d.user_id AND m.locke_id = $1
     WHERE d.received_at >= $2 ORDER BY d.id DESC LIMIT 100`,
    [locke.id, locke.started_at],
  );
  return json({ deaths });
}
