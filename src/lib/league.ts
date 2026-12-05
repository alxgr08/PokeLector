// Acciones del creador sobre el Quadralocke: sorteo, hitos, torneos, logros, sanciones, vidas y revivir.
import { sql } from "./db";
import { addEvent } from "./events";
import type { LockeRow } from "./lockes";
import { DEATH_POINTS, MILESTONES, TOURNAMENTS, achievement, penalty, semifinals } from "./quadra";
import { counted } from "./score";

const int = (value: unknown) => (typeof value === "number" && Number.isInteger(value) ? value : null);

async function seats(lockeId: number): Promise<Map<number, number>> {
  const rows = await sql<{ user_id: number; seat: number | null }>("SELECT user_id, seat FROM locke_members WHERE locke_id = $1", [lockeId]);
  return new Map(rows.filter((r) => r.seat).map((r) => [r.seat!, r.user_id]));
}

// Sorteo de asientos J1..J4 al empezar: decide los cruces de todos los torneos.
export async function draw(lockeId: number, by: number) {
  const members = await sql<{ user_id: number; nick: string }>(
    "SELECT m.user_id, u.nick FROM locke_members m JOIN users u ON u.id = m.user_id WHERE m.locke_id = $1", [lockeId]);
  const order = members.map((m) => ({ m, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.m);
  for (const [i, m] of order.entries()) await sql("UPDATE locke_members SET seat = $3 WHERE locke_id = $1 AND user_id = $2", [lockeId, m.user_id, i + 1]);
  await addEvent(lockeId, by, "draw", { seats: order.map((m, i) => ({ seat: i + 1, nick: m.nick })) });
}

async function memberOf(lockeId: number, userId: number | null) {
  if (!userId) return false;
  const rows = await sql("SELECT 1 FROM locke_members WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  return rows.length > 0;
}

export async function leagueAction(locke: LockeRow, by: number, action: string, body: Record<string, unknown>): Promise<string | null | undefined> {
  const target = int(body.userId);
  switch (action) {
    case "milestone": {
      const id = String(body.milestone ?? "");
      if (!MILESTONES.includes(id) || !(await memberOf(locke.id, target))) return "Hito o jugador no válido.";
      if (body.done === false) {
        await sql("DELETE FROM locke_progress WHERE locke_id = $1 AND user_id = $2 AND milestone = $3", [locke.id, target, id]);
        return null;
      }
      const clean = body.clean === true;
      const rows = await sql<{ inserted: boolean }>(
        `INSERT INTO locke_progress (locke_id, user_id, milestone, clean, source) VALUES ($1, $2, $3, $4, 'manual')
         ON CONFLICT (locke_id, user_id, milestone) DO UPDATE SET clean = $4 RETURNING (xmax = 0) AS inserted`,
        [locke.id, target, id, clean],
      );
      if (rows[0]?.inserted) await addEvent(locke.id, target, "milestone", { milestone: id, clean });
      return null;
    }
    case "match": {
      const t = int(body.tournament), winner = int(body.winnerId), match = String(body.match ?? "");
      if (!t || t < 1 || t > TOURNAMENTS || !winner || !["sf1", "sf2", "final", "third"].includes(match)) return "Combate no válido.";
      const seat = await seats(locke.id);
      if (seat.size < 4) return "El sorteo necesita 4 jugadores. Con menos, registra los puestos directamente.";
      const played = await sql<{ match: string; winner_id: number; loser_id: number }>(
        "SELECT match, winner_id, loser_id FROM locke_matches WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      const result = (m: string) => played.find((p) => p.match === m);
      const [a, b] = semifinals(t);
      const pairs: Record<string, [number | undefined, number | undefined]> = {
        sf1: [seat.get(a[0]), seat.get(a[1])],
        sf2: [seat.get(b[0]), seat.get(b[1])],
        final: [result("sf1")?.winner_id, result("sf2")?.winner_id],
        third: [result("sf1")?.loser_id, result("sf2")?.loser_id],
      };
      const [p1, p2] = pairs[match];
      if (!p1 || !p2) return "Primero registra las dos semifinales.";
      if (winner !== p1 && winner !== p2) return "Ese jugador no juega este combate.";
      const loser = winner === p1 ? p2 : p1;
      // Cambiar una semifinal invalida la final, el tercer puesto y los puestos ya calculados.
      if (match.startsWith("sf")) {
        await sql("DELETE FROM locke_matches WHERE locke_id = $1 AND tournament = $2 AND match IN ('final', 'third')", [locke.id, t]);
        await sql("DELETE FROM locke_places WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      }
      await sql(
        `INSERT INTO locke_matches (locke_id, tournament, match, winner_id, loser_id) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (locke_id, tournament, match) DO UPDATE SET winner_id = $4, loser_id = $5`,
        [locke.id, t, match, winner, loser],
      );
      const now = await sql<{ match: string; winner_id: number; loser_id: number }>(
        "SELECT match, winner_id, loser_id FROM locke_matches WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      const final = now.find((m) => m.match === "final"), third = now.find((m) => m.match === "third");
      if (final && third) {
        return setPlaces(locke.id, t, [final.winner_id, final.loser_id, third.winner_id, third.loser_id]);
      }
      return null;
    }
    case "places": {
      const t = int(body.tournament);
      const order = Array.isArray(body.order) ? body.order.map(int) : [];
      if (!t || t < 1 || t > TOURNAMENTS || order.length < 2 || order.some((id) => !id) || new Set(order).size !== order.length) return "Puestos no válidos.";
      for (const id of order) if (!(await memberOf(locke.id, id))) return "Jugador no válido.";
      await sql("DELETE FROM locke_matches WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      return setPlaces(locke.id, t, order as number[]);
    }
    case "reset_tournament": {
      const t = int(body.tournament);
      await sql("DELETE FROM locke_matches WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      await sql("DELETE FROM locke_places WHERE locke_id = $1 AND tournament = $2", [locke.id, t]);
      return null;
    }
    case "award": {
      const code = String(body.code ?? "");
      const found = achievement(code), bad = penalty(code);
      if ((!found || found.auto) && !bad) return "Logro o sanción no válido.";
      if (!(await memberOf(locke.id, target))) return "Jugador no válido.";
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) || null : null;
      const rows = await sql(
        "INSERT INTO locke_awards (locke_id, user_id, kind, code, points, note) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING id",
        [locke.id, target, found ? "achievement" : "penalty", code, found ? found.points : bad!.points, note],
      );
      if (!rows.length) return "Ese jugador ya tiene este logro.";
      await addEvent(locke.id, target, "award", { code, name: found?.name ?? bad!.name, points: found?.points ?? bad!.points, penalty: !found, note });
      return null;
    }
    case "remove_award": {
      await sql("DELETE FROM locke_awards WHERE locke_id = $1 AND id = $2", [locke.id, int(body.awardId)]);
      return null;
    }
    case "revive": {
      if (locke.mode !== "flexible") return "En el modo serio un Pokémon muerto no se puede revivir.";
      const [death] = await sql<{ user_id: number; nickname: string; species_name: string | null }>(
        "UPDATE deaths SET revoked = TRUE WHERE locke_id = $1 AND id = $2 AND NOT revoked AND NOT repeat RETURNING user_id, nickname, species_name",
        [locke.id, int(body.deathId)],
      );
      if (!death) return "Esa muerte no existe o ya fue revivida.";
      await addEvent(locke.id, death.user_id, "revive", { nickname: death.nickname, speciesName: death.species_name });
      return null;
    }
    case "restore_life": {
      if (locke.mode !== "flexible") return "En el modo serio las vidas no se recuperan.";
      if (!(await memberOf(locke.id, target))) return "Jugador no válido.";
      await sql("UPDATE locke_members SET lives_bonus = lives_bonus + 1 WHERE locke_id = $1 AND user_id = $2", [locke.id, target]);
      await addEvent(locke.id, target, "life", {});
      return null;
    }
    // Quitar una vida vale en cualquier modo y resta los mismos puntos que una muerte.
    case "remove_life": {
      if (!(await memberOf(locke.id, target))) return "Jugador no válido.";
      const [row] = await sql<{ left: number }>(
        `SELECT $3::int + m.lives_bonus - m.lives_removed - (
           SELECT count(*)::int FROM deaths d JOIN lockes l ON l.id = d.locke_id WHERE ${counted("$1")} AND d.user_id = $2
         ) AS left FROM locke_members m WHERE m.locke_id = $1 AND m.user_id = $2`,
        [locke.id, target, locke.lives],
      );
      if (!row || row.left <= 0) return "Ese jugador ya no tiene vidas.";
      await sql("UPDATE locke_members SET lives_removed = lives_removed + 1 WHERE locke_id = $1 AND user_id = $2", [locke.id, target]);
      await addEvent(locke.id, target, "life_lost", { points: DEATH_POINTS });
      return null;
    }
    default:
      return undefined;
  }
}

async function setPlaces(lockeId: number, tournament: number, order: number[]) {
  await sql("DELETE FROM locke_places WHERE locke_id = $1 AND tournament = $2", [lockeId, tournament]);
  for (const [i, id] of order.entries()) {
    await sql("INSERT INTO locke_places (locke_id, tournament, user_id, place) VALUES ($1, $2, $3, $4)", [lockeId, tournament, id, i + 1]);
  }
  const [winner] = await sql<{ nick: string }>("SELECT nick FROM users WHERE id = $1", [order[0]]);
  await addEvent(lockeId, order[0], "tournament", { tournament, winner: winner?.nick });
  return null;
}
