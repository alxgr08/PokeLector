import type { CaptureLocation, CapturePlayer, CaptureRecord } from "../../src/app/captures";

// Datos artificiales del prototipo. No son IDs ni ubicaciones de Boundless Black 2.
export const capturePlayers: CapturePlayer[] = [{ id: 1, nick: "Participante ficticio A" }, { id: 2, nick: "Participante ficticio B" }];
export const captureLocations: CaptureLocation[] = [
  { id: "demo-a", name: "Zona ficticia A" },
  { id: "demo-b", name: "Zona ficticia B", note: "Zona compartida de prueba. No establece reglas de encuentros." },
  { id: "demo-c", name: "Zona ficticia C" }, { id: "demo-d", name: "Zona ficticia D" },
];
export const captureRecords: CaptureRecord[] = [
  { id: "record-a", lockeId: 7, playerId: 1, locationId: "demo-a", pokemon: { id: "sample-a", nickname: "Muestra de captura A", speciesName: null }, metLevel: 5, status: "captured", method: "encounter" },
  { id: "record-b", lockeId: 7, playerId: 1, locationId: "demo-b", pokemon: { id: "sample-b", nickname: "Muestra fallecida", speciesName: null }, metLevel: 8, status: "dead", method: "gift" },
  { id: "record-c", lockeId: 7, playerId: 1, locationId: "demo-c", pokemon: null, metLevel: null, status: "failed", method: null },
  { id: "record-unknown", lockeId: 7, playerId: 1, locationId: null, pokemon: null, metLevel: null, status: null, method: null },
  { id: "record-trade", lockeId: 7, playerId: 1, locationId: "demo-b", pokemon: { id: "sample-trade", nickname: "Muestra de intercambio", speciesName: null }, metLevel: null, status: "captured", method: "trade" },
  { id: "record-a", lockeId: 7, playerId: 2, locationId: "demo-a", pokemon: { id: "sample-egg", nickname: "Muestra de huevo", speciesName: null }, metLevel: null, status: "captured", method: "egg" },
  { id: "record-fossil", lockeId: 7, playerId: 2, locationId: "demo-c", pokemon: { id: "sample-fossil", nickname: "Muestra de fósil", speciesName: null }, metLevel: 5, status: "captured", method: "fossil" },
  { id: "record-a", lockeId: 8, playerId: 1, locationId: "demo-a", pokemon: null, metLevel: null, status: "failed", method: null },
];
