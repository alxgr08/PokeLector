import { currentUser, fail, json, readBody, type User } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addMember, getLocke, isMember, summary, type LockeRow } from "@/lib/lockes";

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
    `SELECT u.id, u.nick, m.joined_at AS "joinedAt",
       m.rom_name AS "romName",
       (SELECT count(*)::int FROM deaths d WHERE d.user_id = u.id AND d.locke_id = $1 AND $2::timestamptz IS NOT NULL AND d.received_at >= $2) AS deaths
     FROM locke_members m JOIN users u ON u.id = m.user_id WHERE m.locke_id = $1 ORDER BY m.joined_at`,
    [locke.id, locke.started_at],
  );
  const pending = owner
    ? await sql(`SELECT u.id, u.nick, r.kind FROM locke_requests r JOIN users u ON u.id = r.user_id WHERE r.locke_id = $1 ORDER BY r.created_at`, [locke.id])
    : [];
  const [mine] = await sql<{ kind: string }>("SELECT kind FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [locke.id, user.id]);
  return json({ locke: summary(locke), members, pending, role: owner ? "owner" : member ? "member" : "visitor", myRequest: mine?.kind ?? null });
}

function int(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

async function act(user: User, locke: LockeRow, body: Record<string, unknown>): Promise<string | null> {
  const owner = locke.owner_id === user.id;
  const member = await isMember(locke.id, user.id);
  const target = int(body.userId);
  // El creador administra su Nuzlocke en cualquier momento, también después de empezar.
  switch (body.action) {
    case "edit": {
      if (!owner) return "Solo el creador puede editar el Nuzlocke.";
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const max = int(body.maxPlayers);
      if (name.length < 3 || name.length > 40) return "El nombre del Nuzlocke debe tener de 3 a 40 caracteres.";
      if (!max || max < 1 || max > 4) return "Un Nuzlocke admite de 1 a 4 jugadores.";
      if (max < locke.members) return `Ya hay ${locke.members} jugadores: quita a alguno antes de bajar el máximo.`;
      await sql("UPDATE lockes SET name = $2, max_players = $3 WHERE id = $1", [locke.id, name, max]);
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
      if (existing?.kind === "request") return (await addMember(locke.id, invitee.id)) ? null : "El Nuzlocke está lleno.";
      await sql(`INSERT INTO locke_requests (locke_id, user_id, kind) VALUES ($1, $2, 'invite') ON CONFLICT DO NOTHING`, [locke.id, invitee.id]);
      return null;
    }
    case "accept": {
      // El creador acepta una solicitud, o el invitado acepta su invitación.
      const who = owner && target ? target : user.id;
      const kind = who === user.id ? "invite" : "request";
      const [row] = await sql("SELECT 1 FROM locke_requests WHERE locke_id = $1 AND user_id = $2 AND kind = $3", [locke.id, who, kind]);
      if (!row) return "No hay ninguna solicitud pendiente.";
      return (await addMember(locke.id, who)) ? null : "El Nuzlocke está lleno.";
    }
    case "decline": {
      const who = owner && target ? target : user.id;
      await sql("DELETE FROM locke_requests WHERE locke_id = $1 AND user_id = $2", [locke.id, who]);
      return null;
    }
    case "leave": {
      if (owner) return "El creador no puede salir: borra el Nuzlocke si ya no lo quieres.";
      await sql("DELETE FROM locke_members WHERE locke_id = $1 AND user_id = $2", [locke.id, user.id]);
      return null;
    }
    case "kick": {
      if (!owner || !target || target === user.id) return "Acción no permitida.";
      await sql("DELETE FROM locke_members WHERE locke_id = $1 AND user_id = $2", [locke.id, target]);
      return null;
    }
    case "close": {
      if (!owner) return "Solo el creador puede cerrar el Nuzlocke.";
      await sql("UPDATE lockes SET status = 'closed', started_at = now() WHERE id = $1 AND status = 'open'", [locke.id]);
      await sql("DELETE FROM locke_requests WHERE locke_id = $1", [locke.id]);
      return null;
    }
    case "delete": {
      if (!owner) return "Solo el creador puede borrar el Nuzlocke.";
      await sql("DELETE FROM lockes WHERE id = $1", [locke.id]);
      return null;
    }
    default:
      return "Acción desconocida.";
  }
}

export async function POST(request: Request, ctx: RouteContext<"/api/lockes/[id]">) {
  const { user, locke } = await load(request, ctx);
  if (!user) return fail("Sin sesión.", 401);
  if (!locke) return fail("Ese Nuzlocke no existe.", 404);
  const problem = await act(user, locke, (await readBody(request)) ?? {});
  return problem ? fail(problem) : json({ ok: true });
}
