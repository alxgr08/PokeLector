"use client";

import { useState } from "react";
import { api, type Locke } from "../../api";
import { TrainerCard } from "../../character";
import { eventText, type LockeEvent, type Member } from "./forum";

export const DELETE_TEXT = "¿Borrar este Nuzlocke? Se pierden sus equipos, el foro, la clasificación y el historial de muertes. No se puede deshacer.";

type Pending = { id: number; nick: string; kind: "invite" | "request" };
type Act = (action: string, extra?: Record<string, unknown>, confirmText?: string) => Promise<void>;

// Descarga el historial completo como texto.
async function exportHistory(locke: Locke): Promise<boolean> {
  const { events } = await api<{ events: LockeEvent[] }>(`/api/lockes/${locke.id}/events?all=1`);
  if (events.length === 0) return false;
  const lines = events.map((e) => `${new Date(e.at).toLocaleString("es")} · ${eventText(e)}`);
  const text = `Historial de «${locke.name}» · exportado el ${new Date().toLocaleString("es")}\n\n${lines.join("\n")}\n`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  link.download = `historial-${locke.name.replace(/[^\p{L}\p{N}]+/gu, "-")}-${new Date().toISOString().slice(0, 10)}.txt`;
  link.click();
  URL.revokeObjectURL(link.href);
  return true;
}

export function Settings({ locke, members, pending, owner, canDelete, total, act, maxEvents }: {
  locke: Locke; members: Member[]; pending: Pending[]; owner: boolean; canDelete: boolean; total: number; act: Act; maxEvents: number;
}) {
  const open = locke.status === "open";
  const [busy, setBusy] = useState(false);

  async function exportOnly() {
    setBusy(true);
    try { if (!(await exportHistory(locke))) alert("El historial está vacío."); } finally { setBusy(false); }
  }

  async function exportAndClear() {
    if (!confirm("Se descargará una copia del historial y después se borrará del foro. ¿Continuar?")) return;
    setBusy(true);
    try {
      await exportHistory(locke);
      await act("clear_events");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="card">
        <h2>Nuzlocke</h2>
        <dl className="facts">
          <div><dt>Nombre</dt><dd>{locke.name}</dd></div>
          <div><dt>Creador</dt><dd>{locke.owner}</dd></div>
          <div><dt>Vidas por jugador</dt><dd>{locke.lives}</dd></div>
          <div><dt>Modo</dt><dd>{locke.mode === "serio" ? "Serio: la muerte es definitiva" : "Flexible: el creador puede revivir y devolver vidas"}</dd></div>
          <div><dt>Estado</dt><dd>{open ? "Abierto, sin empezar" : `En curso desde ${new Date(locke.startedAt!).toLocaleString("es")}`}</dd></div>
        </dl>
        <p className="muted small-text">El nombre no se puede cambiar: PokeLector y la ROM de cada jugador están ligados a él. Para usar otro nombre, crea un Nuzlocke nuevo.</p>
        {owner && (
          <form className="inline" action={(form) => act("edit", open
            ? { maxPlayers: Number(form.get("max")), lives: Number(form.get("lives")), mode: form.get("mode") }
            : { maxPlayers: Number(form.get("max")) })}>
            <label>Máximo de jugadores
              <select name="max" defaultValue={locke.maxPlayers}>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            {open && (
              <>
                <label>Vidas<input name="lives" type="number" min={1} max={99} defaultValue={locke.lives} /></label>
                <label>Modo
                  <select name="mode" defaultValue={locke.mode}>
                    <option value="serio">Serio</option>
                    <option value="flexible">Flexible</option>
                  </select>
                </label>
              </>
            )}
            <button className="primary">Guardar</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>Jugadores ({members.length}/{locke.maxPlayers})</h2>
        <ul className="lockes">
          {members.map((m) => (
            <li key={m.id}>
              <div className="member-row">
                <TrainerCard nick="" trainer={m.trainer} color={m.color} size="xs" />
                <div><span><b>{m.nick}</b>{m.nick === locke.owner && <span className="pill">creador</span>}</span><small className="muted">{m.romName ? `ROM: ${m.romName}` : "Sin ROM todavía"}</small></div>
              </div>
              {owner && m.nick !== locke.owner && <button className="danger" onClick={() => act("kick", { userId: m.id }, `¿Quitar a ${m.nick} del Nuzlocke?`)}>Quitar</button>}
            </li>
          ))}
        </ul>
        {owner && (
          <>
            <form className="inline" action={(form) => act("invite", { nick: form.get("nick") })}>
              <label>Invitar por nick<input name="nick" required minLength={3} maxLength={16} /></label>
              <button className="primary" disabled={members.length >= locke.maxPlayers}>Invitar</button>
            </form>
            {pending.length > 0 && (
              <ul className="lockes">
                {pending.map((p) => (
                  <li key={p.id}>
                    <div><b>{p.nick}</b><small className="muted">{p.kind === "request" ? "quiere unirse" : "invitación enviada"}</small></div>
                    <span className="actions">
                      {p.kind === "request" && <button className="primary small" onClick={() => act("accept", { userId: p.id })}>Aceptar</button>}
                      <button className="link" onClick={() => act("decline", { userId: p.id })}>{p.kind === "request" ? "Rechazar" : "Cancelar"}</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {!owner && <button className="link leave" onClick={() => act("leave", {}, "¿Salir de este Nuzlocke?")}>Salir del Nuzlocke</button>}
      </section>

      <section className="card">
        <h2>Historial del foro</h2>
        <p className="muted small-text">
          {total} de {maxEvents} eventos. Al llegar al tope se borran solos los más antiguos.
          Recomendado: exportarlo y vaciarlo al terminar el Nuzlocke o cuando pase de unos 1000 eventos.
        </p>
        <div className="setup-actions start">
          <button className="primary small" disabled={busy || total === 0} onClick={exportOnly}>Exportar historial</button>
          {owner && <button className="danger" disabled={busy || total === 0} onClick={exportAndClear}>Exportar y vaciar</button>}
        </div>
      </section>

      {canDelete && (
        <section className="card">
          <h2>{owner ? "Zona del creador" : "Administración"}</h2>
          <div className="danger-zone">
            {owner && locke.status === "closed" && !locke.finishRequestedAt && (
              <button className="primary" onClick={() => act("finish_request", {}, "¿Proponer el final del Nuzlocke? Todos los jugadores tienen que votar que sí. Al terminar gana quien tenga más puntos en la clasificación.")}>Finalizar Nuzlocke</button>
            )}
            {owner && open ? <button className="primary" onClick={() => act("close", {}, `¿Empezar el Nuzlocke? Se sortean los puestos J1–J4 al azar, cada jugador empieza con ${locke.lives} vidas (modo ${locke.mode}) y desde ahora cuentan muertes y medallas. Vidas y modo ya no se podrán cambiar.`)}>Empezar Nuzlocke</button> : locke.status !== "closed" && <span />}
            <button className="danger" onClick={() => act("delete", {}, DELETE_TEXT)}>Borrar Nuzlocke</button>
          </div>
        </section>
      )}
    </>
  );
}
