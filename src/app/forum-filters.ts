import type { LockeEvent } from "./locke/[id]/forum";

export const EVENT_LABELS: Record<string, string> = {
  game_join: "Entrada al juego", game_leave: "Salida del juego", member_join: "Nuevo miembro", member_leave: "Salida de miembro",
  death: "Muerte", death_repeat: "Caída repetida", start: "Inicio", draw: "Sorteo", milestone: "Progreso",
  tournament: "Torneo", award: "Logro o sanción", revive: "Revivir", life: "Vida devuelta", life_lost: "Vida retirada",
  finish_request: "Propuesta de finalización", finish_cancel: "Votación cancelada", finish_rejected: "Finalización rechazada", finish: "Finalización",
};
export type EventFilters = { participant: string; kind: string; query: string };
const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");

export function filterEvents(events: readonly LockeEvent[], filters: EventFilters, textOf: (event: LockeEvent) => string) {
  const query = normalize(filters.query.trim());
  return events.filter((event) => (filters.participant === "all" || (filters.participant === "system" ? event.userId === null : String(event.userId) === filters.participant))
    && (filters.kind === "all" || event.kind === filters.kind)
    && (!query || normalize(textOf(event)).includes(query)));
}
