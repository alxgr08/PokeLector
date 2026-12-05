import { currentUser, fail, json, readBody, type User } from "@/lib/auth";
import { sql } from "@/lib/db";
import { applySavedBadges } from "@/lib/badges";
import { addEvent, clearEvents } from "@/lib/events";
import { finishAction, finishVotes } from "@/lib/finish";
import { draw, leagueAction } from "@/lib/league";
import { addMember, checkRules, getLocke, isMember, summary, type LockeRow } from "@/lib/lockes";
import { lockeChannel, publish } from "@/lib/realtime";

async function load(request: Request, ctx: RouteContext<"/api/lockes/[id]">) {
  const user = await currentUser(request);
  const id = Number((await ctx.params).id);
  const locke = user && Number.isInteger(id) ? await getLocke(id) : null;
  return { user, locke };
}

export async function GET(request: Request, ctx: RouteContext<"/api/lockes/[id]">) {
  const { user, locke } = await load(request, ctx);
  if (!user) return fail("Sin sesión.", 401);
  if (!locke) return fail("Ese Nuzlocke no existe.", 404);
  const member = await isMember(locke.id, user.id);
  const owner = locke.owner_id === user.id;
  const members = await sql(
    `SELECT u.id, u.nick, u.trainer, u.color, m.seat, m.joined_at AS "joinedAt",
       m.rom_name AS "romName",
       (SELECT count(*)::int FROM deaths d WHERE d.user_id = u.id AND d.locke_id = $1 AND $2::timestamptz IS NOT NULL AND d.received_at >= $2 AND NOT d.revoked AND NOT d.repeat) AS deaths
     FROM locke_members m JOIN users u ON u.id = m.user_id WHERE m.locke_id = $1 ORDER BY m.joined_at`,
    [locke.id, locke.started_at],
  );
  const pending = owner
    ? await sql(`SELECT u.id, u.nick, r.kind FROM locke_requests r JOIN users u ON u.id = r.user_id WHERE r.locke_id = $1 ORDER BY r.created_at`, [locke.id])
    : [];
  const [mine] = await sql<{ kind: string }>("SELECT kind FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [locke.id, user.id]);
  const votes = locke.finish_requested_at ? await finishVotes(locke.id) : [];
  return json({ locke: summary(locke), members, pending, votes, role: owner ? "owner" : member ? "member" : "visitor", myRequest: mine?.kind ?? null, canDelete: owner || user.isAdmin });
}

function int(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

// Añade al jugador y lo anuncia en el foro.
async function join(lockeId: number, userId: number): Promise<string | null> {
  if (!(await addMember(lockeId, userId))) return "El Nuzlocke está lleno.";
  await addEvent(lockeId, userId, "member_join");
  return null;
}

async function act(user: User, locke: LockeRow, body: Record<string, unknown>): Promise<string | null> {
  const owner = locke.owner_id === user.id;
  const member = await isMember(locke.id, user.id);
  const target = int(body.userId);
  // El creador administra su Nuzlocke en cualquier momento, también después de empezar.
  switch (body.action) {
    // El nombre no se cambia: PokeLector y la ROM de cada jugador están ligados a él.
    case "edit": {
      if (!owner) return "Solo el creador puede editar el Nuzlocke.";
      const max = int(body.maxPlayers);
      if (!max || max < 1 || max > 4) return "Un Nuzlocke admite de 1 a 4 jugadores.";
      if (max < locke.members) return `Ya hay ${locke.members} jugadores: quita a alguno antes de bajar el máximo.`;
      // Vidas y modo solo se cambian antes de empezar: después alterarían la partida en curso.
      const rules = locke.status === "open" ? checkRules(body.lives ?? locke.lives, body.mode ?? locke.mode) : { lives: locke.lives, mode: locke.mode };
      if (typeof rules === "string") return rules;
      await sql("UPDATE lockes SET max_players = $2, lives = $3, mode = $4 WHERE id = $1", [locke.id, max, rules.lives, rules.mode]);
      return null;
    }
    case "request": {
      if (member) return "Ya eres miembro.";
      if (locke.members >= locke.max_players) return "El Nuzlocke está lleno.";
      await sql(`INSERT INTO locke_requests (locke_id, user_id, kind) VALUES ($1, $2, 'request') ON CONFLICT DO NOTHING`, [locke.id, user.id]);
      return null;
    }
    case "invite": {
      if (!owner) return "Solo el creador puede invitar.";
      if (typeof body.nick !== "string") return "Escribe un nick.";
      const [invitee] = await sql<{ id: number }>("SELECT id FROM users WHERE nick_key = $1", [body.nick.trim().toLowerCase()]);
      if (!invitee) return "No existe ningún jugador con ese nick.";
      if (await isMember(locke.id, invitee.id)) return "Ese jugador ya está en el Nuzlocke.";
      const [existing] = await sql<{ kind: string }>("SELECT kind FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [locke.id, invitee.id]);
      if (existing?.kind === "request") return join(locke.id, invitee.id);
      await sql(`INSERT INTO locke_requests (locke_id, user_id, kind) VALUES ($1, $2, 'invite') ON CONFLICT DO NOTHING`, [locke.id, invitee.id]);
      return null;
    }
    case "accept": {
      // El creador acepta una solicitud, o el invitado acepta su invitación.
      const who = owner && target ? target : user.id;
      const kind = who === user.id ? "invite" : "request";
      const [row] = await sql("SELECT 1 FROM locke_requests WHERE locke_id = $1 AND user_id = $2 AND kind = $3", [locke.id, who, kind]);
      if (!row) return "No hay ninguna solicitud pendiente.";
      return join(locke.id, who);
    }
    case "decline": {
      const who = owner && target ? target : user.id;
      await sql("DELETE FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [locke.id, who]);
      return null;
    }
    case "leave": {
      if (owner) return "El creador no puede salir: borra el Nuzlocke si ya no lo quieres.";
      await sql("DELETE FROM locke_members WHERE locke_id = $1 AND user_id = $2", [locke.id, user.id]);
      await addEvent(locke.id, user.id, "member_leave");
      return null;
    }
    case "kick": {
      if (!owner || !target || target === user.id) return "Acción no permitida.";
      const removed = await sql("DELETE FROM locke_members WHERE locke_id = $1 AND user_id = $2 RETURNING user_id", [locke.id, target]);
      if (removed.length) await addEvent(locke.id, target, "member_leave", { kicked: true });
      return null;
    }
    case "close": {
      if (!owner) return "Solo el creador puede cerrar el Nuzlocke.";
      const started = await sql("UPDATE lockes SET status = 'closed', started_at = now() WHERE id = $1 AND status = 'open' RETURNING id", [locke.id]);
      await sql("DELETE FROM locke_requests WHERE locke_id = $1", [locke.id]);
      if (started.length) {
        await addEvent(locke.id, user.id, "start", { lives: locke.lives, mode: locke.mode });
        await draw(locke.id, user.id);
        await applySavedBadges(locke.id);
      }
      return null;
    }
    case "finish_request":
    case "finish_cancel":
    case "finish_vote": {
      if (!member) return "No eres miembro de este Nuzlocke.";
      return finishAction(locke, user.id, owner, body.action, body.yes);
    }
    case "clear_events": {
      if (!owner) return "Solo el creador puede vaciar el historial.";
      await clearEvents(locke.id);
      return null;
    }
    case "delete": {
      // El administrador también puede borrarlo, por ejemplo uno abandonado.
      if (!owner && !user.isAdmin) return "Solo el creador puede borrar el Nuzlocke.";
      await sql("DELETE FROM lockes WHERE id = $1", [locke.id]);
      return null;
    }
    default: {
      if (!owner) return "Solo el creador administra el Nuzlocke.";
      if (locke.status === "finished") return "El Nuzlocke ya terminó: los resultados quedan fijos.";
      if (locke.status !== "closed") return "Primero empieza el Nuzlocke.";
      const result = await leagueAction(locke, user.id, String(body.action), body);
      return result === undefined ? "Acción desconocida." : result;
    }
  }
}

export async function POST(request: Request, ctx: RouteContext<"/api/lockes/[id]">) {
  const { user, locke } = await load(request, ctx);
  if (!user) return fail("Sin sesión.", 401);
  if (!locke) return fail("Ese Nuzlocke no existe.", 404);
  const body = (await readBody(request)) ?? {};
  const problem = await act(user, locke, body);
  if (problem) return fail(problem);
  // Cualquier cambio se avisa a los miembros conectados para que recarguen sin pulsar F5.
  if (body.action !== "delete") await publish(lockeChannel(locke.id), "changed", { action: String(body.action ?? "") });
  return json({ ok: true });
}
