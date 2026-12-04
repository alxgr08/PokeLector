// Personaje del jugador: entrenador (recortado de images/trainers.png) y color de su tarjeta.
export const TRAINERS = {
  hombre: ["h1", "h2", "h3", "h4", "h5"],
  mujer: ["m1", "m2", "m3", "m4", "m5"],
} as const;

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

const ALL_TRAINERS: readonly string[] = [...TRAINERS.hombre, ...TRAINERS.mujer];

export function isTrainer(value: unknown): value is string {
  return typeof value === "string" && ALL_TRAINERS.includes(value);
}

export function isColor(value: unknown): value is ColorKey {
  return typeof value === "string" && Object.hasOwn(COLORS, value);
}

export function colorHex(key: string | null | undefined): string {
  return isColor(key) ? COLORS[key] : "#5c6b85";
}

export function trainerSrc(trainer: string | null | undefined): string | null {
  return isTrainer(trainer) ? `/trainers/${trainer}.webp` : null;
}
