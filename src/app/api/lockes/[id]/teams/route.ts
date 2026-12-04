import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getLocke, isMember } from "@/lib/lockes";

// Equipo de cada miembro en este Nuzlocke: el de la partida en vivo y el del último guardado para Showdown.
export async function GET(request: Request, ctx: RouteContext<"/api/lockes/[id]/teams">) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const locke = await getLocke(Number((await ctx.params).id));
  if (!locke || !(await isMember(locke.id, user.id))) return fail("No eres miembro de este Nuzlocke.", 403);
  const teams = await sql(
    `SELECT u.id, u.nick, u.trainer, u.color, m.rom_name AS "romName", t.save_name AS "saveName", t.saved_at AS "savedAt", t.uploaded_at AS "uploadedAt",
            t.format, t.legal, t.showdown, t.issues, t.party, t.live_party AS live, t.live_at AS "liveAt", t.live_closed_at AS "liveClosedAt"
     FROM locke_members m JOIN users u ON u.id = m.user_id LEFT JOIN locke_teams t ON t.user_id = u.id AND t.locke_id = m.locke_id
     WHERE m.locke_id = $1 ORDER BY (u.id = $2) DESC, m.joined_at`,
    [locke.id, user.id],
  );
  return json({ teams });
}
