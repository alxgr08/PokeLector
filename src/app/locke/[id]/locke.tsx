"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { api, applyLive, type Locke, type Me, type Mon, type Team } from "../../api";
import { TrainerCard } from "../../character";
import { LockeStatus } from "../../home";
import { LivePill, useLockeChannel } from "../../live";
import Shell from "../../shell";
import { createRefresh, pollVisible } from "../../refresh";
import { StateMessage, TabList, TabPanel } from "../../ui";
import { mergeEvents, readEventHistory, type Events } from "./data";
import { Forum, type LockeEvent, type Member } from "./forum";
import { Finish } from "./finish";
import { Gyms, Ranking, Tournaments, type Standings } from "./league";
import { Players } from "./players";
import { DELETE_TEXT, Settings } from "./settings";

export type Detail = { locke: Locke; members: Member[]; pending: { id: number; nick: string; kind: "invite" | "request" }[]; role: "owner" | "member" | "visitor"; myRequest: string | null; canDelete: boolean;
  votes: { userId: number; vote: boolean }[] };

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
  return <Shell>{(me) => <LockePage key={`${id}:${me.user.id}`} id={Number(id)} me={me} />}</Shell>;
}

function LockePage({ id, me }: { id: number; me: Me }) {
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const refresh = useMemo(() => createRefresh(), []);
  const load = useCallback((invalidate = false) => refresh(() => api<Detail>(`/api/lockes/${id}`).then(setDetail).catch((e: Error) => {
    setError(e.message);
    throw e;
  }), invalidate), [id, refresh]);
  useEffect(() => { void load().catch(() => undefined); }, [load]);

  async function act(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setError("");
    try {
      await api(`/api/lockes/${id}`, { method: "POST", body: JSON.stringify({ action, ...extra }) });
      if (action === "delete" || action === "leave") { router.push("/"); return; }
    } catch (e) {
      setError((e as Error).message);
    }
    await load(true).catch(() => undefined);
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
function MemberArea({ detail, act, reload, meId }: { detail: Detail; act: (a: string, e?: Record<string, unknown>, c?: string) => Promise<void>; reload: (invalidate?: boolean) => Promise<void>; meId: number }) {
  const { locke, members, pending, role } = detail;
  const owner = role === "owner";
  // Terminado: todo queda en solo lectura.
  const manage = owner && locke.status === "closed";
  const tabsId = useId();
  const [tab, setTab] = useState<Tab>(() => {
    const hash = window.location.hash.slice(1);
    return TABS.some((t) => t.id === hash) ? (hash as Tab) : "foro";
  });
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [events, setEvents] = useState<Events | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [standings, setStandings] = useState<Standings | null>(null);
  const [loadError, setLoadError] = useState("");
  const eventHistory = useRef<Events | null>(null);
  const historyVersion = useRef(0);
  const liveUpdates = useRef(new Map<number, Parameters<typeof applyLive>[1]>());
  const liveEvents = useRef(new Map<number, LockeEvent>());
  const fetchingEvents = useRef(false);
  useEffect(() => { eventHistory.current = events; }, [events]);

  const fetchTeams = useCallback(async () => {
    const data = await api<{ teams: Team[] }>(`/api/lockes/${locke.id}/teams`);
    let next: Team[] | null = data.teams;
    for (const update of liveUpdates.current.values()) next = applyLive(next, update);
    setTeams(next);
  }, [locke.id]);
  const refreshTeams = useMemo(() => createRefresh(), []);
  const loadTeams = useCallback((invalidate = false) => refreshTeams(fetchTeams, invalidate), [fetchTeams, refreshTeams]);
  const fetchEvents = useCallback(async () => {
    const version = historyVersion.current;
    liveEvents.current.clear();
    fetchingEvents.current = true;
    try {
      const { page: data, replace } = await readEventHistory(`/api/lockes/${locke.id}/events`, eventHistory.current);
      if (version !== historyVersion.current) return;
      const last = data.events.at(-1)?.id ?? 0;
      const recent = [...liveEvents.current.values()].filter((event) => event.id > last);
      setEvents((current) => {
        const base = replace ? data.events : mergeEvents(current?.events ?? [], data.events);
        return { ...data, events: mergeEvents(base, recent), total: data.total + recent.length };
      });
    } finally {
      fetchingEvents.current = false;
      liveEvents.current.clear();
    }
  }, [locke.id]);
  const refreshEvents = useMemo(() => createRefresh(), []);
  const loadEvents = useCallback((invalidate = false) => refreshEvents(fetchEvents, invalidate), [fetchEvents, refreshEvents]);
  const refreshStandings = useMemo(() => createRefresh(), []);
  const loadStandings = useCallback((invalidate = false) => refreshStandings(() => api<Standings>(`/api/lockes/${locke.id}/standings`).then(setStandings), invalidate), [locke.id, refreshStandings]);
  const needsTeams = tab === "foro" || tab === "jugadores";
  const needsEvents = tab === "foro" || tab === "configuracion";
  const needsStandings = tab !== "foro" && tab !== "configuracion";
  const loadAll = useCallback((invalidate = false) => Promise.all([
    needsTeams ? loadTeams(invalidate) : undefined,
    needsEvents ? loadEvents(invalidate) : undefined,
    needsStandings ? loadStandings(invalidate) : undefined,
  ]).then(() => { setLoadError(""); }, (error: Error) => {
    setLoadError(error instanceof TypeError ? "No se pudo conectar. Reintenta cuando tengas conexión." : error.message);
    throw error;
  }), [needsTeams, needsEvents, needsStandings, loadTeams, loadEvents, loadStandings]);
  useEffect(() => { void loadAll().catch(() => undefined); }, [loadAll]);

  function resetHistory() {
    historyVersion.current++;
    eventHistory.current = null;
    liveEvents.current.clear();
    setEvents(null);
  }

  function choose(next: Tab) {
    setTab(next);
    history.replaceState(null, "", `#${next}`);
  }

  const mode = useLockeChannel(locke.id, (name, data) => {
    if (name === "event") {
      const event = data as LockeEvent;
      if (fetchingEvents.current) liveEvents.current.set(event.id, event);
      setEvents((list) => list && !list.events.some((e) => e.id === event.id)
        ? { ...list, events: mergeEvents(list.events, [event]), total: list.total + (event.id > (list.events.at(-1)?.id ?? 0) ? 1 : 0) } : list);
      setFresh(event.id);
      if (event.kind !== "game_join" && event.kind !== "game_leave") {
        void reload(true).catch(() => undefined);
        if (needsStandings) void loadStandings(true).catch(() => undefined);
      }
    } else if (name === "team") {
      const update = data as { userId: number; live?: Mon[]; liveAt?: string; liveClosedAt?: string | null };
      if (update.live) {
        const next = { ...update, live: update.live, liveAt: update.liveAt ?? new Date().toISOString() };
        const previous = liveUpdates.current.get(update.userId);
        if (!previous?.liveAt || new Date(next.liveAt) >= new Date(previous.liveAt)) {
          liveUpdates.current.set(update.userId, next);
          setTeams((list) => applyLive(list, next));
        }
      } else if (needsTeams) void loadTeams(true).catch(() => undefined);
    } else if (name === "changed") {
      if ((data as { action?: string }).action === "clear_events") resetHistory();
      void loadAll(true).catch(() => undefined);
      void reload(true).catch(() => undefined);
    }
  }, () => {
    void loadAll(true).catch(() => undefined);
    void reload(true).catch(() => undefined);
  });

  // Sin canal en vivo (desconectado o sin configurar), se consulta cada 15 s mientras la pestaña está visible.
  useEffect(() => {
    if (mode === "live" || mode === "connecting") return;
    return pollVisible(() => Promise.all([loadAll(), reload()]), 15000, false);
  }, [mode, loadAll, reload]);

  async function settingsAct(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    await act(action, extra, confirmText);
    if (action === "clear_events") resetHistory();
    await loadAll(true).catch(() => undefined);
  }

  return (
    <>
      <div className="locke-tabs">
        <TabList<Tab> id={tabsId} label="Secciones del Nuzlocke" value={tab} onChange={choose}
          items={TABS.map((item) => ({ ...item, label: `${item.label}${item.id === "configuracion" && owner && pending.some((p) => p.kind === "request") ? " •" : ""}` }))} />
        <span className="tabs-side">{mode !== "live" && <button className="link" onClick={() => { void loadAll(true).catch(() => undefined); }}>Actualizar</button>}<LivePill mode={mode} /></span>
      </div>

      <Finish detail={detail} meId={meId} act={act} />

      {loadError && <StateMessage state="error" onRetry={() => { void loadAll(true).catch(() => undefined); }}>{loadError}</StateMessage>}
      <TabPanel id={tabsId} value={tab}>
      {tab === "foro" && (
        <Forum lockeId={locke.id} members={members} teams={teams} events={events?.events ?? null} total={events?.total ?? 0} fresh={fresh}
          onOlder={(older, before) => setEvents((list) => list && (list.events.some((event) => event.id === before)
            ? { ...list, events: mergeEvents(older, list.events) } : list))} />
      )}
      {tab === "clasificacion" && <Ranking data={standings} owner={manage} act={settingsAct} />}
      {tab === "jugadores" && <Players meId={meId} members={members} teams={teams} standings={standings} owner={manage} act={settingsAct} />}
      {tab === "gimnasios" && <Gyms data={standings} owner={manage} act={settingsAct} />}
      {tab === "torneos" && <Tournaments data={standings} owner={manage} act={settingsAct} />}
      {tab === "configuracion" && (
        <Settings locke={locke} members={members} pending={pending} owner={owner} canDelete={detail.canDelete} total={events?.total ?? 0} maxEvents={events?.max ?? 5000} act={settingsAct} />
      )}
      </TabPanel>
    </>
  );
}
