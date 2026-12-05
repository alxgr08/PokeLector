// Personaje del jugador: protagonista de la saga (public/trainers) y color de su tarjeta.
// Las versiones campeón (public/trainers/champion) se desbloquean al ganar un torneo.
export const TRAINERS = {
  hombre: ["red", "ethan", "brendan", "lucas", "hilbert", "nate", "calem", "elio", "victor", "rei"],
  mujer: ["leaf", "kris", "lyra", "may", "dawn", "hilda", "rosa", "serena", "selene", "elaine", "akari"],
} as const;

// Protagonistas con versión campeón.
const CHAMPIONS: readonly string[] = [
  "red", "ethan", "brendan", "lucas", "hilbert", "nate", "calem", "elio", "victor",
  "leaf", "kris", "lyra", "may", "dawn", "hilda", "rosa", "serena", "selene", "akari",
];
const CHAMPION = "-champion";

export const COLORS = {
  rojo: "#e53935",
  naranja: "#fb8c00",
  amarillo: "#fdd835",
  verde: "#43a047",
  celeste: "#00acc1",
  azul: "#1e88e5",
  morado: "#8e24aa",
  rosa: "#ec407a",
  cafe: "#8d6e63",
  gris: "#78909c",
} as const;

export type ColorKey = keyof typeof COLORS;
export type Gender = keyof typeof TRAINERS;

const BASE: readonly string[] = [...TRAINERS.hombre, ...TRAINERS.mujer];

export const championOf = (base: string) => `${base}${CHAMPION}`;
export const isChampion = (value: string) => value.endsWith(CHAMPION) && CHAMPIONS.includes(value.slice(0, -CHAMPION.length));
export const baseOf = (value: string) => (value.endsWith(CHAMPION) ? value.slice(0, -CHAMPION.length) : value);
export const championsFor = (gender: Gender) => TRAINERS[gender].filter((t) => CHAMPIONS.includes(t)).map(championOf);
export const genderOf = (value: string): Gender => ((TRAINERS.mujer as readonly string[]).includes(baseOf(value)) ? "mujer" : "hombre");
export const trainerName = (value: string) => {
  const base = baseOf(value);
  return base.charAt(0).toUpperCase() + base.slice(1) + (isChampion(value) ? " campeón" : "");
};

export function isTrainer(value: unknown): value is string {
  return typeof value === "string" && (BASE.includes(value) || isChampion(value));
}

export function isColor(value: unknown): value is ColorKey {
  return typeof value === "string" && Object.hasOwn(COLORS, value);
}

export function colorHex(key: string | null | undefined): string {
  return isColor(key) ? COLORS[key] : "#5c6b85";
}

export function trainerSrc(trainer: string | null | undefined): string | null {
  if (!isTrainer(trainer)) return null;
  return isChampion(trainer) ? `/trainers/champion/${baseOf(trainer)}.webp` : `/trainers/${trainer}.webp`;
}

// SQL para pasar los personajes antiguos (h1..h5, m1..m5) a un protagonista al azar del mismo género.
export const LEGACY_TRAINERS_SQL = `UPDATE users SET trainer = CASE
    WHEN trainer LIKE 'h%' THEN (ARRAY['${TRAINERS.hombre.join("','")}'])[1 + floor(random() * ${TRAINERS.hombre.length})::int]
    ELSE (ARRAY['${TRAINERS.mujer.join("','")}'])[1 + floor(random() * ${TRAINERS.mujer.length})::int] END
  WHERE trainer ~ '^[hm][1-5]$'`;
