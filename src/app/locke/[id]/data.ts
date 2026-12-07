import { api } from "../../api";
import type { LockeEvent } from "./forum";

export type Events = { events: LockeEvent[]; total: number; max: number };

export function mergeEvents(older: LockeEvent[], newer: LockeEvent[]): LockeEvent[] {
  return [...new Map([...older, ...newer].map((event) => [event.id, event])).values()].sort((a, b) => a.id - b.id);
}

// Reconciliar huecos con before, sin descargar all=1 ni descartar las páginas ya leídas.
export async function readEventHistory(path: string, previous: Events | null): Promise<{ page: Events; replace: boolean }> {
  const page = await api<Events>(path);
  if (!previous?.events.length) return { page, replace: true };
  let rows = page.events;

  async function extendTo(id: number) {
    while (rows.length < page.total && rows[0]?.id > id) {
      const before = rows[0].id;
      const older = await api<Events>(`${path}?before=${before}`);
      if (!older.events.length || older.events[0].id >= before) break;
      rows = mergeEvents(older.events, rows);
    }
  }

  const last = previous.events.at(-1)!.id;
  await extendTo(last);
  const added = rows.filter((event) => event.id > last).length;
  const removed = page.total < previous.total + added;
  // Si hubo limpieza, reconstruir la ventana desde el servidor: no resucitar filas borradas.
  if (removed) await extendTo(previous.events[0].id);
  const known = new Set(previous.events.map((event) => event.id));
  const overlap = rows.some((event) => known.has(event.id));
  const replace = removed || !overlap;
  return { page: { ...page, events: replace ? rows : mergeEvents(previous.events, rows) }, replace };
}
