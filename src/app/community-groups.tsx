"use client";

import { useRef, useState } from "react";
import { groupPage, type OpenGroup } from "./community";
import { StateMessage } from "./ui";

export function CommunityGroups({ groups, error, onRetry, onAction }: {
  groups: readonly OpenGroup[] | null; error: string; onRetry: () => void;
  onAction: (id: number, action: "request" | "decline") => Promise<void>;
}) {
  const [capacity, setCapacity] = useState("all");
  const [mode, setMode] = useState("all");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const pending = useRef(false);
  const view = groupPage(groups ?? [], capacity, mode, page);

  async function act(group: OpenGroup) {
    if (pending.current) return;
    pending.current = true;
    setBusy(group.id);
    try { await onAction(group.id, group.requested ? "decline" : "request"); }
    finally { pending.current = false; setBusy(null); }
  }

  return <section className="card community-groups" aria-labelledby="community-title">
    <h2 id="community-title">Comunidad · Nuzlockes abiertos</h2>
    <p className="muted small-text">Busca compañeros para Boundless Black 2. El creador revisa las solicitudes de ingreso.</p>
    <div className="community-filters">
      <label>Capacidad del grupo<select value={capacity} onChange={(event) => { setCapacity(event.target.value); setPage(1); }}>
        <option value="all">Cualquier tamaño</option>
        {[1, 2, 3, 4].map((size) => <option key={size} value={size}>{size} {size === 1 ? "jugador" : "jugadores"}</option>)}
      </select></label>
      <label>Modo de juego<select value={mode} onChange={(event) => { setMode(event.target.value); setPage(1); }}>
        <option value="all">Todos los modos</option><option value="serio">Serio</option><option value="flexible">Flexible</option>
      </select></label>
    </div>
    {groups === null ? <StateMessage state={error ? "error" : "loading"} onRetry={error ? onRetry : undefined}>{error || "Cargando grupos…"}</StateMessage>
      : <>
        <div className="row"><p className="muted small-text" role="status">{view.total} grupos · Página {view.current} de {view.pages}</p>
          {(capacity !== "all" || mode !== "all") && <button type="button" className="link" onClick={() => { setCapacity("all"); setMode("all"); setPage(1); }}>Limpiar filtros</button>}</div>
        {!view.total ? <StateMessage state="empty">{groups.length ? "No hay grupos que coincidan con los filtros." : "No hay Nuzlockes abiertos disponibles. Puedes crear uno o buscar jugadores para invitar."}</StateMessage>
          : <ul className="lockes">
            {view.groups.map((group) => <li key={group.id}>
              <div><b>{group.name}</b>
                <small className="muted">Creado por {group.owner} · {group.members}/{group.maxPlayers} jugadores</small>
                <small className="muted">{Math.max(0, group.maxPlayers - group.members)} plazas disponibles · {group.mode === "serio" ? "Serio" : "Flexible"} · {group.lives} vidas</small>
              </div>
              <button type="button" className={group.requested ? "link" : "primary small"}
                disabled={busy !== null || (!group.requested && group.members >= group.maxPlayers)}
                aria-label={`${group.requested ? "Cancelar solicitud para" : "Pedir unirme a"} ${group.name}`}
                onClick={() => { void act(group); }}>
                {busy === group.id ? "Procesando…" : group.requested ? "Solicitud enviada · cancelar" : group.members >= group.maxPlayers ? "Grupo completo" : "Pedir unirme"}
              </button>
            </li>)}
          </ul>}
        {view.pages > 1 && <nav className="row community-pagination" aria-label="Páginas de grupos">
          <button type="button" className="link" disabled={view.current === 1} onClick={() => setPage(view.current - 1)}>Anterior</button>
          <button type="button" className="link" disabled={view.current === view.pages} onClick={() => setPage(view.current + 1)}>Siguiente</button>
        </nav>}
      </>}
    <p className="muted small-text">El foro de eventos de cada Nuzlocke es para sus miembros. El foro general todavía no está disponible.</p>
  </section>;
}
