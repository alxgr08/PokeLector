import type { Locke } from "./api";

export type OpenGroup = Locke & { requested: boolean };
export const GROUP_PAGE_SIZE = 6;

// Solo recibe la lista de grupos abiertos autorizada por /api/lockes.
// La paginación es visual; no representa un contrato de paginación del servidor.
export function groupPage(groups: readonly OpenGroup[], capacity: string, mode: string, page: number) {
  const filtered = groups.filter((group) => group.status === "open"
    && (capacity === "all" || group.maxPlayers === Number(capacity))
    && (mode === "all" || group.mode === mode));
  const pages = Math.max(1, Math.ceil(filtered.length / GROUP_PAGE_SIZE));
  const current = Math.max(1, Math.min(Number.isFinite(page) ? Math.floor(page) : 1, pages));
  return { groups: filtered.slice((current - 1) * GROUP_PAGE_SIZE, current * GROUP_PAGE_SIZE), total: filtered.length, pages, current };
}
