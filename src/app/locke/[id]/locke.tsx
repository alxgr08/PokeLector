"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, applyLive, type Locke, type Me, type Mon, type Team } from "../../api";
import { TrainerCard } from "../../character";
import { LockeStatus } from "../../home";
import { LivePill, useLockeChannel } from "../../live";
import Shell from "../../shell";
import { Forum, type LockeEvent, type Member } from "./forum";
import { Finish } from "./finish";
import { Gyms, Ranking, Tournaments, type Standings } from "./league";
import { Players } from "./players";
import { DELETE_TEXT, Settings } from "./settings";

export type Detail = { locke: Locke; members: Member[]; pending: { id: number; nick: string; kind: "invite" | "request" }[]; role: "owner" | "member" | "visitor"; myRequest: string | null; canDelete: boolean;
  votes: { userId: number; vote: boolean }[] };
type Events = { events: LockeEvent[]; total: number; max: number };

const TABS = [
  { id: "foro", label: "Foro" },
  { id: "clasificacion", label: "Clasificación" },
  { id: "jugadores", label: "Jugadores" },
  { id: "gimnasios", label: "Gimnasios" },
  { id: "torneos", label: "Torneos" },
  { id: "configuracion", label: "Configuración" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function LockeView() {
  const { id } = useParams<{ id: string }>();
  return <Shell>{(me) => <LockePage id={Number(id)} me={me} />}</Shell>;
}

function LockePage({ id, me }: { id: number; me: Me }) {
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<Detail>(`/api/lockes/${id}`).then(setDetail).catch((e: Error) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  async function act(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setError("");
    try {
      await api(`/api/lockes/${id}`, { method: "POST", body: JSON.stringify({ action, ...extra }) });
      if (action === "delete" || action === "leave") { router.push("/"); return; }
    } catch (e) {
      setError((e as Error).message);
    }
    load();
  }

  if (!detail) return error ? <p className="error">{error} <Link href="/">Volver</Link></p> : <p className="muted">Cargando…</p>;
  const { locke, members, role } = detail;

  return (
    <>
      <section className="hero">
        <p className="muted"><Link href="/">← Mis Nuzlockes</Link></p>
        <div className="row"><h1>{locke.name}</h1><LockeStatus locke={locke} /></div>
        <p className="muted">
          Creado por {locke.owner}.{" "}
          {locke.status === "open" ? "Todavía no ha empezado: las muertes cuentan desde que el creador lo inicie."
            : locke.status === "finished" ? `Finalizado el ${new Date(locke.finishedAt!).toLocaleString("es")}.`
            : `En curso desde ${new Date(locke.startedAt!).toLocaleString("es")}.`}
        </p>
      </section>

      {error && <p className="error banner">{error}</p>}

      {role === "visitor" ? (
        <section className="card">
          <h2>Jugadores ({members.length}/{locke.maxPlayers})</h2>
          <ul className="members">
            {members.map((m) => <li key={m.id}><TrainerCard nick={m.nick} trainer={m.trainer} color={m.color} /></li>)}
          </ul>
          <div className="setup-actions start">
            {detail.myRequest === "request"
              ? <button className="link" onClick={() => act("decline")}>Solicitud enviada · cancelar</button>
              : detail.myRequest === "invite"
                ? <button className="primary small" onClick={() => act("accept")}>Aceptar invitación</button>
                : <button className="primary small" onClick={() => act("request")}>Pedir unirme</button>}
            {detail.canDelete && <button className="danger" onClick={() => act("delete", {}, DELETE_TEXT)}>Borrar Nuzlocke</button>}
          </div>
        </section>
      ) : <MemberArea detail={detail} act={act} reload={load} meId={me.user.id} />}
    </>
  );
}

// Pestañas para los miembros. Un solo canal en vivo alimenta el foro, los equipos y los contadores.
function MemberArea({ detail, act, reload, meId }: { detail: Detail; act: (a: string, e?: Record<string, unknown>, c?: string) => Promise<void>; reload: () => void; meId: number }) {
  const { locke, members, pending, role } = detail;
  const owner = role === "owner";
  // Terminado: todo queda en solo lectura.
  const manage = owner && locke.status === "closed";
  const [tab, setTab] = useState<Tab>(() => {
    const hash = window.location.hash.slice(1);
    return TABS.some((t) => t.id === hash) ? (hash as Tab) : "foro";
  });
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [events, setEvents] = useState<Events | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [standings, setStandings] = useState<Standings | null>(null);

  const loadTeams = useCallback(() => api<{ teams: Team[] }>(`/api/lockes/${locke.id}/teams`).then((d) => setTeams(d.teams)).catch(() => undefined), [locke.id]);
  const loadEvents = useCallback(() => api<Events>(`/api/lockes/${locke.id}/events`).then(setEvents).catch(() => undefined), [locke.id]);
  const loadStandings = useCallback(() => api<Standings>(`/api/lockes/${locke.id}/standings`).then(setStandings).catch(() => undefined), [locke.id]);
  const loadAll = useCallback(() => { loadTeams(); loadEvents(); loadStandings(); }, [loadTeams, loadEvents, loadStandings]);
  useEffect(() => { loadAll(); }, [loadAll]);

  function choose(next: Tab) {
    setTab(next);
    history.replaceState(null, "", `#${next}`);
  }

  const mode = useLockeChannel(locke.id, (name, data) => {
    if (name === "event") {
      const event = data as LockeEvent;
      setEvents((list) => list && !list.events.some((e) => e.id === event.id)
        ? { ...list, events: [...list.events, event], total: list.total + 1 } : list);
      setFresh(event.id);
      if (event.kind !== "game_join" && event.kind !== "game_leave") { reload(); loadStandings(); }
    } else if (name === "team") {
      const update = data as { userId: number; live?: Mon[]; liveAt?: string; liveClosedAt?: string | null };
      if (update.live) setTeams((list) => applyLive(list, { ...update, live: update.live! }));
      else loadTeams();
    } else if (name === "changed") {
      loadAll(); reload();
    }
  }, () => { loadAll(); reload(); });

  // Sin canal en vivo (desconectado o sin configurar), se consulta cada 15 s mientras la pestaña está visible.
  useEffect(() => {
    if (mode === "live" || mode === "connecting") return;
    const timer = setInterval(() => { if (document.visibilityState === "visible") { loadAll(); reload(); } }, 15000);
    return () => clearInterval(timer);
  }, [mode, loadAll, reload]);

  async function settingsAct(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    await act(action, extra, confirmText);
    if (action === "clear_events") loadEvents();
    loadStandings();
  }

  return (
    <>
      <div className="locke-tabs">
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : ""} onClick={() => choose(t.id)}>
              {t.label}{t.id === "configuracion" && role === "owner" && pending.some((p) => p.kind === "request") ? " •" : ""}
            </button>
          ))}
        </nav>
        <span className="tabs-side">{mode !== "live" && <button className="link" onClick={loadAll}>Actualizar</button>}<LivePill mode={mode} /></span>
      </div>

      <Finish detail={detail} meId={meId} act={act} />

      {tab === "foro" && (
        <Forum lockeId={locke.id} members={members} teams={teams} events={events?.events ?? null} total={events?.total ?? 0} fresh={fresh}
          onOlder={(older) => setEvents((list) => list && { ...list, events: [...older, ...list.events] })} />
      )}
      {tab === "clasificacion" && <Ranking data={standings} owner={manage} act={settingsAct} />}
      {tab === "jugadores" && <Players meId={meId} members={members} teams={teams} standings={standings} owner={manage} act={settingsAct} />}
      {tab === "gimnasios" && <Gyms data={standings} owner={manage} act={settingsAct} />}
      {tab === "torneos" && <Tournaments data={standings} owner={manage} act={settingsAct} />}
      {tab === "configuracion" && (
        <Settings locke={locke} members={members} pending={pending} owner={owner} canDelete={detail.canDelete} total={events?.total ?? 0} maxEvents={events?.max ?? 5000} act={settingsAct} />
      )}
    </>
  );
}
