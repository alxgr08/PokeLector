export type User = { id: number; nick: string; isAdmin: boolean; trainer: string | null; color: string | null };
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

export type Mon = { slot: number; nickname: string | null; species: number; speciesName: string | null; level: number; down?: boolean };
export type Team = {
  id: number; nick: string; trainer: string | null; color: string | null; romName: string | null; saveName: string | null; savedAt: string | null; uploadedAt: string | null;
  format: string | null; legal: boolean | null; showdown: string | null; issues: string[] | null; party: Mon[] | null;
  live: Mon[] | null; liveAt: string | null;
};

// Los sprites se llaman como la especie, en minúsculas y sin signos: "Mr. Mime" → mrmime, "Nidoran♀" → nidoranf.
export function spriteSlug(name: string | null): string | null {
  if (!name) return null;
  const slug = name.replace(/♀/g, "f").replace(/♂/g, "m").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return slug || null;
}

// Equipo a mostrar: el de la partida en vivo si es más reciente que el último guardado.
export function currentParty(t: Team): Mon[] {
  const live = t.live && t.liveAt && (!t.uploadedAt || t.liveAt >= t.uploadedAt) ? t.live : null;
  return live ?? t.party ?? [];
}

// Petición adelantada: se lanza a la vez que la de sesión para no encadenar dos viajes al servidor.
const early = new Map<string, Promise<unknown>>();
export function prefetch(path: string) {
  if (!early.has(path)) early.set(path, api(path).catch(() => null));
}
export function firstLoad<T>(path: string): Promise<T> {
  const ready = early.get(path) as Promise<T | null> | undefined;
  early.delete(path);
  return ready ? ready.then((value) => value ?? api<T>(path)) : api<T>(path);
}
