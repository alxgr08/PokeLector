"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ago, type Locke } from "./api";
import { TrainerCard, tint } from "./character";

type Player = { id: number; nick: string; trainer: string | null; color: string | null; seenAt: string | null; online: boolean; inGame: boolean };

// Menú lateral: todos los jugadores registrados, primero los que están en línea, para invitarlos.
export function People({ me, lockes, onInvited }: { me: string; lockes: Locke[]; onInvited: () => void }) {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [filter, setFilter] = useState("");
  const [target, setTarget] = useState<number | "">("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Solo los Nuzlockes que creaste, sin empezar y con hueco.
  const invitable = lockes.filter((l) => l.owner === me && l.status === "open" && l.members < l.maxPlayers);
  const chosen = invitable.find((l) => l.id === target) ?? invitable[0];

  const load = useCallback(() => api<{ players: Player[] }>("/api/players").then((d) => setPlayers(d.players)).catch(() => undefined), []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, 30_000);
    return () => clearInterval(timer);
  }, [load]);

  async function invite(nick: string) {
    if (!chosen) return;
    setMessage(null);
    try {
      await api(`/api/lockes/${chosen.id}`, { method: "POST", body: JSON.stringify({ action: "invite", nick }) });
      setMessage({ ok: true, text: `Invitación enviada a ${nick} para «${chosen.name}».` });
      onInvited();
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    }
  }

  const others = players?.filter((p) => p.nick !== me && p.nick.toLowerCase().includes(filter.trim().toLowerCase())) ?? [];
  const online = players?.filter((p) => p.online).length ?? 0;

  return (
    <aside className="card people">
      <div className="row"><h2>Jugadores</h2><span className="pill on">{online} en línea</span></div>

      {invitable.length > 0 ? (
        <>
          {invitable.length > 1 && (
            <label className="people-target">Invitar a
              <select value={chosen?.id} onChange={(e) => setTarget(Number(e.target.value))}>
                {invitable.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.members}/{l.maxPlayers})</option>)}
              </select>
            </label>
          )}
          <form className="people-invite" action={(f) => { const nick = String(f.get("nick") ?? "").trim(); if (nick) invite(nick); }}>
            <input name="nick" placeholder="Invitar por nick" minLength={3} maxLength={16} required aria-label="Nick a invitar" />
            <button className="primary small">Invitar</button>
          </form>
          <p className="muted small-text">{invitable.length === 1 ? `Las invitaciones van a «${chosen?.name}».` : "Elige a qué Nuzlocke invitar."}</p>
        </>
      ) : <p className="muted small-text">Crea un Nuzlocke para poder invitar jugadores desde aquí.</p>}
      {message && <p className={message.ok ? "ok-text small-text" : "error small-text"}>{message.text}</p>}

      <input className="people-filter" placeholder="Buscar jugador" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Buscar jugador" />
      {!players ? <p className="muted">Cargando…</p> : others.length === 0 ? <p className="muted small-text">No hay más jugadores{filter ? " con ese nick" : " todavía"}.</p> : (
        <ul className="people-list">
          {others.map((p) => (
            <li key={p.id} style={tint(p.color)}>
              <span className="people-avatar">
                <TrainerCard nick="" trainer={p.trainer} color={p.color} size="xs" />
                <i className={`dot ${p.online ? "on" : ""}`} />
              </span>
              <span className="people-name">
                <b className="tinted">{p.nick}</b>
                <small className="muted">{p.inGame ? "● Jugando con PokeLector" : p.online ? "En línea" : p.seenAt ? `Visto ${ago(p.seenAt)}` : "Sin conexión"}</small>
              </span>
              {chosen && <button className="link" title={`Invitar a «${chosen.name}»`} onClick={() => invite(p.nick)}>Invitar</button>}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
