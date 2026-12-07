// Modelo de presentación del prototipo. No define ni consume un contrato HTTP.
export type CaptureStatus = "captured" | "dead" | "failed" | null;
export type CaptureRecord = {
  id: string; lockeId: number; playerId: number; locationId: string | null;
  pokemon: { id: string; nickname: string | null; speciesName: string | null } | null;
  metLevel: number | null; status: CaptureStatus;
  method: "encounter" | "gift" | "egg" | "fossil" | "trade" | null;
};
export type CaptureLocation = { id: string; name: string; note?: string | null };
export type CapturePlayer = { id: number; nick: string };
export type CaptureRow = { key: string; locationId: string | null; label: string; note: string | null; records: readonly CaptureRecord[] };
export type CaptureFilter = "all" | "unrecorded" | "unknown" | "captured" | "dead" | "failed";
export const CAPTURE_STATUS = { captured: "Capturado", dead: "Fallecido", failed: "Encuentro fallido (manual)" } as const;
export const CAPTURE_METHOD = { encounter: "Encuentro", gift: "Regalo", egg: "Huevo", fossil: "Fósil", trade: "Intercambio" } as const;

export function captureView(records: readonly CaptureRecord[] | null, locations: readonly CaptureLocation[] | null, lockeId: number, playerId: number) {
  if (records === null) return null; // No disponible no equivale a historial vacío.
  const scoped = records.filter((record) => record.lockeId === lockeId && record.playerId === playerId);
  const known = new Set(locations?.map((location) => location.id) ?? []);
  const rows: CaptureRow[] = (locations ?? []).map((location) => ({
    key: `${lockeId}:${playerId}:area:${location.id}`, locationId: location.id, label: location.name, note: location.note ?? null,
    records: scoped.filter((record) => record.locationId === location.id),
  }));
  const unverified = scoped.filter((record) => !record.locationId || !known.has(record.locationId));
  rows.push(...unverified.map((record) => ({
    key: `${lockeId}:${playerId}:record:${record.id}`, locationId: null, label: "Ubicación no disponible", note: null, records: [record],
  })));
  return {
    rows,
    totalLocations: locations === null ? null : locations.length,
    registeredLocations: locations === null ? null : locations.filter((location) => scoped.some((record) => record.locationId === location.id)).length,
    unverifiedRecords: unverified.length,
  };
}

export function filterCaptureRows(rows: readonly CaptureRow[], location: string, status: CaptureFilter): CaptureRow[] {
  return rows.flatMap((row) => {
    if (location === "unknown" ? row.locationId !== null : location !== "all" && location !== `area:${row.locationId}`) return [];
    if (status === "all") return [row];
    if (status === "unrecorded") return row.records.length ? [] : [row];
    const records = row.records.filter((record) => status === "unknown" ? record.status === null : record.status === status);
    return records.length ? [{ ...row, records }] : [];
  });
}
