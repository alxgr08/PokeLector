"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { trainerSrc } from "@/lib/character";
import { milestoneLabel, roman } from "@/lib/quadra";
import { api, currentParty, type Team } from "../../api";
import { TrainerCard, tint } from "../../character";
import { Sprite } from "../../party";

export type LockeEvent = {
  id: number; kind: string; at: string; userId: number | null; nick: string | null; trainer: string | null; color: string | null;
  data: {
    nickname?: string | null; speciesName?: string | null; species?: number; level?: number; kicked?: boolean;
    lives?: number; mode?: string; seats?: { seat: number; nick: string }[]; milestone?: string; clean?: boolean; auto?: boolean;
    tournament?: number; winner?: string; name?: string; points?: number; penalty?: boolean; note?: string | null; winners?: string[];
  };
};
export type Member = { id: number; nick: string; trainer: string | null; color: string | null; deaths: number; romName: string | null };

function monName(d: LockeEvent["data"]) {
  const species = d.speciesName ?? `#${d.species}`;
  return d.nickname && d.nickname.toLowerCase() !== species.toLowerCase() ? `${d.nickname} (${species})` : species;
}

// Texto de cada evento, también para el archivo exportado.
export function eventText(e: LockeEvent): string {
  const who = e.nick ?? "Un jugador";
  switch (e.kind) {
    case "game_join": return `${who} entró a la partida`;
    case "game_leave": return `${who} salió de la partida`;
    case "death": return `${monName(e.data)} de ${who} ha muerto · Nv ${e.data.level}`;
    case "member_join": return `${who} se unió al Nuzlocke`;
    case "member_leave": return e.data.kicked ? `${who} fue quitado del Nuzlocke` : `${who} salió del Nuzlocke`;
    case "death_repeat": return `${monName(e.data)} de ${who} volvió a caer: ya estaba muerto, no gasta vida`;
    case "start": return e.data.lives ? `¡Empezó el Nuzlocke! ${e.data.lives} vidas por jugador · modo ${e.data.mode}` : "¡Empezó el Nuzlocke! Desde ahora cuentan las muertes";
    case "draw": return `Sorteo de puestos: ${(e.data.seats ?? []).map((s) => `J${s.seat} ${s.nick}`).join(" · ")}`;
    case "milestone": return `${who} venció: ${milestoneLabel(e.data.milestone ?? "")}${e.data.clean ? " sin muertes" : ""}${e.data.auto ? " (detectado en la partida)" : ""}`;
    case "tournament": return `${e.data.winner ?? who} ganó el ${e.data.tournament === 9 ? "Gran torneo IX" : `torneo ${roman(e.data.tournament ?? 0)}`}`;
    case "award": return e.data.penalty ? `${who} recibió una sanción: ${e.data.name} (${e.data.points})${e.data.note ? ` · ${e.data.note}` : ""}` : `${who} consiguió el logro «${e.data.name}» (+${e.data.points})`;
    case "revive": return `El creador revivió a ${monName(e.data)} de ${who}: recupera una vida`;
    case "life": return `El creador devolvió una vida a ${who}`;
    case "life_lost": return `El creador quitó una vida a ${who} (${e.data.points ?? -1} punto)`;
    case "finish_request": return `${who} propone finalizar el Nuzlocke: todos tienen que votar`;
    case "finish_cancel": return `${who} canceló la votación para finalizar`;
    case "finish_rejected": return `${who} votó que no: el Nuzlocke sigue`;
    case "finish": return `🏆 ¡Nuzlocke finalizado! ${(e.data.winners ?? []).join(" y ")} ${(e.data.winners?.length ?? 0) > 1 ? "ganan" : "gana"} con ${e.data.points} puntos`;
    default: return who;
  }
}

// En partida: PokeLector envió equipo y no ha avisado de que se cerró.
export function playing(t: Team | undefined): boolean {
  return Boolean(t?.liveAt && !t.liveClosedAt && Date.now() - new Date(t.liveAt).getTime() < 3 * 3600 * 1000);
}

const time = (iso: string) => new Date(iso).toLocaleString("es", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Forum({ lockeId, members, teams, events, total, onOlder, fresh }: {
  lockeId: number; members: Member[]; teams: Team[] | null; events: LockeEvent[] | null; total: number;
  onOlder: (older: LockeEvent[], before: number) => void; fresh: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const pinned = useRef(true);
  const lastId = events?.at(-1)?.id;

  // Baja al último mensaje si el usuario ya estaba abajo, como en un chat.
  useLayoutEffect(() => {
    const el = box.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [lastId]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onScroll = () => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  async function older() {
    if (!events?.length || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    const el = box.current;
    const height = el?.scrollHeight ?? 0;
    const top = el?.scrollTop ?? 0;
    const before = events[0].id;
    try {
      const page = await api<{ events: LockeEvent[] }>(`/api/lockes/${lockeId}/events?before=${before}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      onOlder(page.events, before);
      requestAnimationFrame(() => { if (el?.isConnected) el.scrollTop = top + el.scrollHeight - height; });
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    } finally {
      request.current = null;
      setLoading(false);
    }
  }

  return (
    <>
      <ul className="roster">
        {members.map((m) => {
          const team = teams?.find((t) => t.id === m.id);
          const on = playing(team);
          return (
            <li key={m.id}>
              <TrainerCard nick={m.nick} trainer={m.trainer} color={m.color} size="sm" />
              <span className={`pill ${on ? "on" : ""}`}>{on ? "● En partida" : "Desconectado"}</span>
              <small className="muted">{m.deaths} muertes · {team ? currentParty(team).length : 0} en equipo</small>
            </li>
          );
        })}
      </ul>

      <section className="card forum">
        <div className="row"><h2>Foro del Nuzlocke</h2><small className="muted">{total} eventos</small></div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="chat" ref={box}>
          {events && events.length < total && (
            <button className="link older" onClick={older} disabled={loading}>{loading ? "Cargando…" : "Ver eventos anteriores"}</button>
          )}
          {!events ? <p className="muted">Cargando…</p> : events.length === 0 ? (
            <p className="muted empty">Aún no ha pasado nada. Cuando alguien abra PokeLector y entre al juego aparecerá aquí.</p>
          ) : events.map((e) => {
            const src = trainerSrc(e.trainer);
            return (
              <div key={e.id} className={`msg ${e.kind} ${e.id === fresh ? "fresh" : ""}`} style={tint(e.color)}>
                <span className="msg-avatar">{src && <Image src={src} alt="" fill sizes="36px" unoptimized />}</span>
                <span className="msg-body">
                  <span>{e.kind === "death" ? <><b className="tinted">{e.nick}</b> · {eventText(e).replace(` de ${e.nick}`, "")}</> : eventText(e)}</span>
                  <time dateTime={e.at}>{time(e.at)}</time>
                </span>
                {e.kind === "death" && <Sprite name={e.data.speciesName ?? null} kind="icons" size={32} />}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
