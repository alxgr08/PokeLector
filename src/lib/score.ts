// Clasificación del Quadralocke: vidas, puntos y estado de cada jugador, calculados con lo registrado.
import { sql } from "./db";
import { ACHIEVEMENTS, DEATH_POINTS, GYMS, TOURNAMENTS, achievement, milestonePoints, penalty, placePoints, semifinals } from "./quadra";
import type { LockeRow } from "./lockes";

// Muertes que cuentan: desde que empezó, sin las revividas en modo flexible ni las de un Pokémon ya muerto.
export const counted = (locke: string) => `d.locke_id = ${locke} AND l.started_at IS NOT NULL AND d.received_at >= l.started_at
  AND (l.finished_at IS NULL OR d.received_at <= l.finished_at) AND NOT d.revoked AND NOT d.repeat`;

const time = (value: string) => new Date(value).getTime();

export async function standings(locke: LockeRow) {
  const [members, deaths, progress, matches, places, awards] = await Promise.all([
    sql<{ id: number; nick: string; trainer: string | null; color: string | null; seat: number | null; badges: number; lives_bonus: number; lives_removed: number }>(
      `SELECT u.id, u.nick, u.trainer, u.color, m.seat, m.badges, m.lives_bonus, m.lives_removed FROM locke_members m JOIN users u ON u.id = m.user_id
       WHERE m.locke_id = $1 ORDER BY m.seat NULLS LAST, m.joined_at`, [locke.id]),
    sql<{ id: number; user_id: number; nickname: string; species_name: string | null; species: number; level: number; pid: string; received_at: string; revoked: boolean; repeat: boolean }>(
      `SELECT d.id, d.user_id, d.nickname, d.species_name, d.species, d.level, d.pid, d.received_at, d.revoked, d.repeat
       FROM deaths d JOIN lockes l ON l.id = d.locke_id
       WHERE d.locke_id = $1 AND l.started_at IS NOT NULL AND d.received_at >= l.started_at
         AND (l.finished_at IS NULL OR d.received_at <= l.finished_at) ORDER BY d.id`, [locke.id]),
    sql<{ user_id: number; milestone: string; clean: boolean; source: string; at: string }>(
      "SELECT user_id, milestone, clean, source, at FROM locke_progress WHERE locke_id = $1 ORDER BY at", [locke.id]),
    sql<{ tournament: number; match: string; winner_id: number; loser_id: number }>(
      "SELECT tournament, match, winner_id, loser_id FROM locke_matches WHERE locke_id = $1", [locke.id]),
    sql<{ tournament: number; user_id: number; place: number }>(
      "SELECT tournament, user_id, place FROM locke_places WHERE locke_id = $1", [locke.id]),
    sql<{ id: number; user_id: number; kind: string; code: string; points: number; note: string | null; at: string }>(
      "SELECT id, user_id, kind, code, points, note, at FROM locke_awards WHERE locke_id = $1 ORDER BY at", [locke.id]),
  ]);

  const players = members.map((m) => {
    const all = deaths.filter((d) => d.user_id === m.id);
    const counted = all.filter((d) => !d.revoked && !d.repeat);
    const mine = progress.filter((p) => p.user_id === m.id);
    const done = (id: string) => mine.find((p) => p.milestone === id);
    const deathsBefore = (at: string | undefined) => (at ? counted.filter((d) => time(d.received_at) <= time(at)).length : null);

    const progression = mine.reduce((sum, p) => sum + milestonePoints(p.milestone, p.clean), 0);
    const myPlaces = places.filter((p) => p.user_id === m.id).sort((a, b) => a.tournament - b.tournament);
    const pvp = myPlaces.reduce((sum, p) => sum + placePoints(p.tournament, p.place), 0);
    const wins = myPlaces.filter((p) => p.place === 1).map((p) => p.tournament);

    // Logros automáticos.
    const auto: string[] = [];
    const gym4 = done("gym4");
    if (gym4 && deathsBefore(gym4.at) === 0 && GYMS.slice(0, 4).every((g) => done(g.id))) auto.push("inmortal");
    let streak = 0, best = 0;
    for (let t = 1; t <= TOURNAMENTS; t++) {
      const played = places.some((p) => p.tournament === t);
      if (!played) continue;
      streak = wins.includes(t) ? streak + 1 : 0;
      best = Math.max(best, streak);
    }
    if (best >= 3) auto.push("imparable");
    if (wins.length >= 5) auto.push("dominador");
    if (done("champion") && counted.length === 0) auto.push("superviviente");

    const manual = awards.filter((a) => a.user_id === m.id && a.kind === "achievement");
    const achievements = [...auto, ...manual.map((a) => a.code)];
    const achievementPoints = achievements.reduce((sum, code) => sum + (achievement(code)?.points ?? 0), 0);
    const penalties = awards.filter((a) => a.user_id === m.id && a.kind === "penalty");
    const penaltyPoints = penalties.reduce((sum, p) => sum + p.points, 0) + (counted.length + m.lives_removed) * DEATH_POINTS;

    const lives = Math.max(0, locke.lives + m.lives_bonus - m.lives_removed - counted.length);
    const status = penalties.some((p) => p.code === "descalificacion") ? "descalificado"
      : lives === 0 || penalties.some((p) => p.code === "sin_pokemon") ? "eliminado" : "activo";
    const total = progression + pvp + achievementPoints + penaltyPoints;

    return {
      id: m.id, nick: m.nick, trainer: m.trainer, color: m.color, seat: m.seat,
      badges: m.badges, medals: GYMS.filter((g) => done(g.id)).length,
      deaths: counted.length, lives, maxLives: locke.lives + m.lives_bonus, livesBonus: m.lives_bonus, livesRemoved: m.lives_removed,
      progression, pvp, achievementPoints, penaltyPoints, total, status, tournamentsWon: wins.length,
      progress: mine.map((p) => ({ milestone: p.milestone, clean: p.clean, source: p.source, at: p.at })),
      achievements: achievements.map((code) => ({ code, auto: auto.includes(code), id: manual.find((a) => a.code === code)?.id ?? null })),
      penalties: penalties.map((p) => ({ id: p.id, code: p.code, name: penalty(p.code)?.name ?? p.code, points: p.points, note: p.note, at: p.at })),
      cemetery: all.map((d) => ({
        id: d.id, nickname: d.nickname, speciesName: d.species_name, species: d.species, level: d.level, pid: d.pid,
        at: d.received_at, revoked: d.revoked, repeat: d.repeat,
      })),
    };
  });

  // Posición entre los activos; los empates comparten puesto.
  const ranked = players.map((p) => ({
    ...p,
    position: p.status === "activo" ? 1 + players.filter((o) => o.status === "activo" && o.total > p.total).length : null,
  })).sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || b.total - a.total);

  return {
    rules: { lives: locke.lives, mode: locke.mode, started: Boolean(locke.started_at), finished: locke.status === "finished", winners: locke.winners ?? [] },
    players: ranked,
    matches,
    places,
    achievementsList: ACHIEVEMENTS,
    semifinals: Array.from({ length: TOURNAMENTS }, (_, i) => semifinals(i + 1)),
  };
}
