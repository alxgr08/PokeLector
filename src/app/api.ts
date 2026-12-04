export type User = { id: number; nick: string; isAdmin: boolean };
export type Death = { id: number; player: string; nickname: string; species: number; speciesName: string | null; level: number; slot: number; diedAt: string };

// "Rodney (Snivy)"; sin mote, solo la especie. Las muertes antiguas sin nombre muestran el número.
export function monName(d: Death): string {
  const species = d.speciesName ?? `#${d.species}`;
  return d.nickname && d.nickname.toLowerCase() !== species.toLowerCase() ? `${d.nickname} (${species})` : species;
}
export type Locke = { id: number; name: string; owner: string; maxPlayers: number; status: "open" | "closed"; startedAt: string | null; members: number };
export type Me = { user: User; deaths: number; device: { linked: boolean; lastSeen: string | null } };

export async function api<T>(path: string, init?: RequestInit & { body?: string }): Promise<T> {
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json" }, cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? "Error de conexión."), { status: response.status });
  return data as T;
}

export function ago(iso: string | null): string {
  if (!iso) return "nunca";
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "hace un momento";
  if (seconds < 3600) return `hace ${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `hace ${Math.round(seconds / 3600)} h`;
  return new Date(iso).toLocaleDateString("es");
}
