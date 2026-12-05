import type { LockeEvent } from "./locke/[id]/forum";
export type User = { id: number; nick: string; isAdmin: boolean; trainer: string | null; color: string | null };
export type Death = { id: number; player: string; nickname: string; species: number; speciesName: string | null; level: number; slot: number; diedAt: string };

// "Rodney (Snivy)"; sin mote, solo la especie. Las muertes antiguas sin nombre muestran el número.
export function monName(d: Pick<Death, "nickname" | "speciesName" | "species">): string {
  const species = d.speciesName ?? `#${d.species}`;
  return d.nickname && d.nickname.toLowerCase() !== species.toLowerCase() ? `${d.nickname} (${species})` : species;
}
export type Locke = { id: number; name: string; owner: string; maxPlayers: number; status: "open" | "closed" | "finished"; startedAt: string | null; members: number; lives: number; mode: "serio" | "flexible";
  finishedAt: string | null; finishRequestedAt: string | null; winners: number[] };
export type Me = { user: User; deaths: number; device: { linked: boolean; lastSeen: string | null }; activity?: (LockeEvent & { lockeId: number; lockeName: string })[]; champion?: { owned: string[]; available: number } };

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

export type Mon = { slot: number; pid?: string | null; nickname: string | null; species: number; speciesName: string | null; level: number; down?: boolean };
export type Team = {
  id: number; nick: string; trainer: string | null; color: string | null; romName: string | null; saveName: string | null; savedAt: string | null; uploadedAt: string | null;
  format: string | null; legal: boolean | null; showdown: string | null; issues: string[] | null; party: Mon[] | null;
  live: Mon[] | null; liveAt: string | null; liveClosedAt: string | null;
};

// Los sprites se llaman como la especie, en minúsculas y sin signos: "Mr. Mime" → mrmime, "Nidoran♀" → nidoranf.
export function spriteSlug(name: string | null): string | null {
  if (!name) return null;
  const slug = name.replace(/♀/g, "f").replace(/♂/g, "m").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return slug || null;
}

// Equipo a mostrar: el último detectado en vivo, salvo que la partida se haya guardado después.
// Se compara con la hora del guardado (no con la de subida): al abrir PokeLector se vuelve a subir un guardado viejo.
function liveIsNewer(t: Team): boolean {
  if (!t.live || !t.liveAt) return false;
  const saved = t.savedAt ?? t.uploadedAt;
  return !saved || new Date(t.liveAt) >= new Date(saved);
}

export function currentParty(t: Team): Mon[] {
  return (liveIsNewer(t) ? t.live : null) ?? t.party ?? [];
}

// De dónde sale el equipo que se muestra y cuándo se detectó.
export function partySource(t: Team): string | null {
  if (liveIsNewer(t)) return t.liveClosedAt
    ? `Último equipo detectado antes de cerrar PokeLector · ${ago(t.liveClosedAt)}`
    : `Equipo en vivo · actualizado ${ago(t.liveAt)}`;
  return t.party ? `Equipo del último guardado · ${ago(t.savedAt ?? t.uploadedAt)}` : null;
}

// Aplica un aviso "team" del canal en vivo a la lista de equipos.
export function applyLive(list: Team[] | null, update: { userId: number; live: Mon[]; liveAt?: string; liveClosedAt?: string | null }): Team[] | null {
  return list?.map((t) => (t.id === update.userId
    ? { ...t, live: update.live, liveAt: update.liveAt ?? new Date().toISOString(), liveClosedAt: update.liveClosedAt ?? null }
    : t)) ?? null;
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
