// Reglamento Quadralocke (Boundless Black 2): hitos, puntos, torneos, logros y sanciones.
// Lo usan el servidor (puntuación) y la web (tablas y formularios).

export type Mode = "serio" | "flexible";
export const DEFAULT_LIVES = 15;

export const GYMS = [
  { id: "gym1", leader: "Cheren", type: "Normal", badge: "Medalla Básica" },
  { id: "gym2", leader: "Hiedra", type: "Veneno", badge: "Medalla Toxina" },
  { id: "gym3", leader: "Camus", type: "Bicho", badge: "Medalla Insecto" },
  { id: "gym4", leader: "Camila", type: "Eléctrico", badge: "Medalla Voltio" },
  { id: "gym5", leader: "Yakón", type: "Tierra", badge: "Medalla Temblor" },
  { id: "gym6", leader: "Gerania", type: "Volador", badge: "Medalla Jet" },
  { id: "gym7", leader: "Lirio", type: "Dragón", badge: "Medalla Leyenda" },
  { id: "gym8", leader: "Ciprián", type: "Agua", badge: "Medalla Ola" },
] as const;

export const LEAGUE = [
  { id: "e4_1", label: "Alto Mando · Anís", points: 2 },
  { id: "e4_2", label: "Alto Mando · Aza", points: 2 },
  { id: "e4_3", label: "Alto Mando · Catleya", points: 2 },
  { id: "e4_4", label: "Alto Mando · Lotto", points: 2 },
  { id: "champion", label: "Campeona · Iris", points: 5 },
  { id: "league_clean", label: "Liga completa sin muertes", points: 3 },
] as const;

export const GYM_POINTS = 3;
export const GYM_CLEAN_BONUS = 1;
export const MILESTONES: string[] = [...GYMS.map((g) => g.id), ...LEAGUE.map((l) => l.id)];

export function milestoneLabel(id: string): string {
  const gym = GYMS.findIndex((g) => g.id === id);
  if (gym >= 0) return `Gimnasio ${gym + 1} · ${GYMS[gym].leader}`;
  return LEAGUE.find((l) => l.id === id)?.label ?? id;
}

export function milestonePoints(id: string, clean: boolean): number {
  if (id.startsWith("gym")) return GYM_POINTS + (clean ? GYM_CLEAN_BONUS : 0);
  return LEAGUE.find((l) => l.id === id)?.points ?? 0;
}

// Torneos: uno tras cada medalla (I–VIII) y el gran torneo tras vencer al campeón (IX).
export const TOURNAMENTS = 9;
export const PLACE_POINTS = [4, 2, 0, -1];
export const FINAL_PLACE_POINTS = [8, 4, 1, -2];
export const placePoints = (tournament: number, place: number) => (tournament === 9 ? FINAL_PLACE_POINTS : PLACE_POINTS)[place - 1] ?? 0;

// Semifinales por asiento (J1..J4) según el número del torneo, como en el Excel.
export function semifinals(tournament: number): [[number, number], [number, number]] {
  const turn = (tournament - 1) % 3;
  if (turn === 0) return [[1, 2], [3, 4]];
  if (turn === 1) return [[1, 3], [2, 4]];
  return [[1, 4], [2, 3]];
}

export const tournamentMilestone = (tournament: number) => (tournament === 9 ? "champion" : `gym${tournament}`);
export const roman = (n: number) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"][n - 1] ?? String(n);

// Logros: los automáticos se calculan con los datos; los manuales los concede el creador.
export const ACHIEVEMENTS = [
  { code: "inmortal", name: "El inmortal", requirement: "Primeras 4 medallas sin muertes", points: 3, auto: true },
  { code: "imparable", name: "Imparable", requirement: "3 torneos consecutivos ganados", points: 2, auto: true },
  { code: "dominador", name: "Dominador", requirement: "5 torneos ganados durante la aventura", points: 3, auto: true },
  { code: "vinculo", name: "Vínculo eterno", requirement: "Vencer al campeón con el inicial vivo y en el equipo", points: 2, auto: false },
  { code: "verdugo", name: "El verdugo", requirement: "Ganar un torneo sin sufrir debilitamientos PvP", points: 2, auto: false },
  { code: "superviviente", name: "Superviviente perfecto", requirement: "Completar toda la aventura sin muertes", points: 5, auto: true },
] as const;

export const PENALTIES = [
  { code: "wipeout", name: "Derrota completa (wipeout)", points: -2 },
  { code: "level_cap", name: "Superar el level cap", points: -1 },
  { code: "objeto", name: "Objeto prohibido", points: -1 },
  { code: "grave", name: "Infracción grave deliberada", points: -5 },
  { code: "sin_pokemon", name: "Sin Pokémon utilizables (eliminado)", points: 0 },
  { code: "descalificacion", name: "Descalificación", points: 0 },
] as const;

export const DEATH_POINTS = -1;
export const achievement = (code: string) => ACHIEVEMENTS.find((a) => a.code === code);
export const penalty = (code: string) => PENALTIES.find((p) => p.code === code);
