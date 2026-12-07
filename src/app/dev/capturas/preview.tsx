"use client";

import { useState } from "react";
import { CaptureLog } from "../../capture-log";
import type { CaptureLocation, CapturePlayer, CaptureRecord } from "../../captures";

export function CapturePreview({ players, records, locations }: { players: CapturePlayer[]; records: CaptureRecord[]; locations: CaptureLocation[] }) {
  const [scenario, setScenario] = useState("data");
  return <main className="shell">
    <section className="hero">
      <h1>Capturas · vista de desarrollo</h1>
      <p className="banner">Datos ficticios de prueba, sin catálogo ROM real. Esta vista no guarda cambios ni registra capturas.</p>
      <label>Escenario de prueba<select value={scenario} onChange={(event) => setScenario(event.target.value)}>
        <option value="data">Historial de prueba</option><option value="empty">Historial vacío</option>
        <option value="unavailable">Sin fuente de historial</option><option value="catalog">Sin catálogo de ubicaciones</option>
      </select></label>
    </section>
    <CaptureLog lockeId={7} players={players} records={scenario === "unavailable" ? null : scenario === "empty" ? [] : records} locations={scenario === "catalog" ? null : locations} />
  </main>;
}
