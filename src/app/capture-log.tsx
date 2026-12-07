"use client";

import { useId, useState } from "react";
import { CAPTURE_METHOD, CAPTURE_STATUS, captureView, filterCaptureRows, type CaptureFilter, type CaptureLocation, type CapturePlayer, type CaptureRecord } from "./captures";
import { Sprite } from "./party";
import { StateMessage } from "./ui";

export function CaptureLog({ lockeId, players, records, locations }: {
  lockeId: number; players: readonly CapturePlayer[]; records: readonly CaptureRecord[] | null; locations: readonly CaptureLocation[] | null;
}) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(players[0]?.id ?? null);
  const [location, setLocation] = useState("all");
  const [status, setStatus] = useState<CaptureFilter>("all");
  const currentLocation = location.startsWith("area:") && !locations?.some((area) => `area:${area.id}` === location) ? "all" : location;
  const playerId = players.some((player) => player.id === selected) ? selected : players[0]?.id ?? null;
  const view = playerId === null ? null : captureView(records, locations, lockeId, playerId);
  const rows = view ? filterCaptureRows(view.rows, currentLocation, status) : [];
  return (
    <section className="card capture-log" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Registro de capturas por ubicación</h2>
      <p className="muted small-text">Sin registro no confirma que una ruta esté libre. La ausencia de un Pokémon en el equipo no determina un encuentro fallido.</p>
      <div className="capture-filters">
        <label>Participante<select value={playerId ?? ""} disabled={!players.length} onChange={(event) => setSelected(Number(event.target.value))}>
          {!players.length && <option value="">Sin participantes</option>}
          {players.map((player) => <option key={player.id} value={player.id}>{player.nick}</option>)}
        </select></label>
        <label>Ruta o zona<select value={currentLocation} onChange={(event) => setLocation(event.target.value)}>
          <option value="all">Todas las ubicaciones</option><option value="unknown">Ubicación no disponible</option>
          {locations?.map((area) => <option key={area.id} value={`area:${area.id}`}>{area.name}</option>)}
        </select></label>
        <label>Estado<select value={status} onChange={(event) => setStatus(event.target.value as CaptureFilter)}>
          <option value="all">Todos los estados</option><option value="unrecorded">Sin registro</option><option value="unknown">Estado no disponible</option>
          {Object.entries(CAPTURE_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
      {playerId === null ? <StateMessage state="empty">No hay participantes disponibles.</StateMessage>
        : view === null ? <StateMessage state="empty">El historial persistente de capturas todavía no está disponible.</StateMessage>
          : <>
            <p className="muted small-text" role="status">{view.totalLocations === null ? "Catálogo y progreso no disponibles."
              : view.totalLocations === 0 ? "El catálogo recibido no contiene ubicaciones."
                : `Zonas con registro: ${view.registeredLocations} de ${view.totalLocations}.`}
              {view.unverifiedRecords > 0 && ` Registros sin ubicación verificada: ${view.unverifiedRecords}.`}</p>
            <div className="row"><p className="muted small-text">Resultados: {rows.length}. Filtros sobre el historial disponible.</p>
              {(currentLocation !== "all" || status !== "all") && <button className="link" type="button" onClick={() => { setLocation("all"); setStatus("all"); }}>Limpiar filtros</button>}</div>
            {!rows.length ? <StateMessage state="empty">No hay registros que coincidan con los filtros.</StateMessage> : <ul className="capture-list">
              {rows.map((row) => <li key={row.key}>
                <section className="card">
                  <h3>{row.label}</h3>
                  {row.note && <p className="muted small-text">{row.note}</p>}
                  {!row.records.length ? <StateMessage state="empty">Sin registro</StateMessage> : <ul className="capture-list">
                    {row.records.map((record) => <li key={`${record.lockeId}:${record.playerId}:${record.id}`} className="capture-record">
                      {record.pokemon && <Sprite name={record.pokemon.speciesName} kind="icons" size={36} />}
                      <div>
                        <p><b>{record.pokemon?.nickname ?? record.pokemon?.speciesName ?? (record.status === "failed" ? "Sin captura registrada" : "Pokémon no disponible")}</b></p>
                        {record.pokemon && <p className="muted">Especie: {record.pokemon.speciesName ?? "No disponible"}</p>}
                        <p><span className={`pill ${record.status === "dead" || record.status === "failed" ? "off" : record.status === "captured" ? "on" : ""}`}>{record.status === null ? "Estado no disponible" : CAPTURE_STATUS[record.status]}</span></p>
                        <p className="muted">Nivel de encuentro: {record.metLevel ?? "No disponible"} · Origen: {record.method === null ? "No disponible" : CAPTURE_METHOD[record.method]}</p>
                      </div>
                    </li>)}
                  </ul>}
                </section>
              </li>)}
            </ul>}
          </>}
    </section>
  );
}
