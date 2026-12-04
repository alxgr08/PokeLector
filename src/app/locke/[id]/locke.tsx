"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, monName, type Death, type Locke, type Me } from "../../api";
import { LockeStatus } from "../../home";
import Shell from "../../shell";

type Member = { id: number; nick: string; deaths: number };
type Detail = { locke: Locke; members: Member[]; pending: { id: number; nick: string; kind: "invite" | "request" }[]; role: "owner" | "member" | "visitor"; myRequest: string | null };
const REALTIME_SSE = "https://main.realtime.ably.net/sse";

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
  const { locke, members, pending, role } = detail;
  const open = locke.status === "open";
  const owner = role === "owner";

  return (
    <>
      <section className="hero">
        <p className="muted"><Link href="/">← Mis Nuzlockes</Link></p>
        <div className="row"><h1>{locke.name}</h1><LockeStatus locke={locke} /></div>
        <p className="muted">
          Creado por {locke.owner}.{" "}
          {open ? "Mientras esté abierto, los jugadores pueden entrar y salir." : `En curso desde ${new Date(locke.startedAt!).toLocaleString("es")}.`}
        </p>
      </section>

      {error && <p className="error banner">{error}</p>}

      <section className="card">
        <h2>Jugadores ({members.length}/{locke.maxPlayers})</h2>
        <ul className="lockes">
          {members.map((m) => (
            <li key={m.id}>
              <div><b>{m.nick}</b>{m.nick === locke.owner && <span className="pill">creador</span>}</div>
              <span className="actions">
                {!open && <span className="muted">{m.deaths} muertes</span>}
                {open && owner && m.nick !== locke.owner && <button className="link" onClick={() => act("kick", { userId: m.id })}>Quitar</button>}
              </span>
            </li>
          ))}
        </ul>
        {open && role === "member" && <button className="link" onClick={() => act("leave", {}, "¿Salir de este Nuzlocke?")}>Salir del Nuzlocke</button>}
        {role === "visitor" && (detail.myRequest === "request"
          ? <button className="link" onClick={() => act("decline")}>Solicitud enviada · cancelar</button>
          : detail.myRequest === "invite"
            ? <button className="primary small" onClick={() => act("accept")}>Aceptar invitación</button>
            : <button className="primary small" onClick={() => act("request")}>Pedir unirme</button>)}
      </section>

      {open && owner && (
        <section className="card">
          <h2>Invitar y solicitudes</h2>
          <form className="inline" action={(form) => act("invite", { nick: form.get("nick") })}>
            <label>Nick del jugador<input name="nick" required minLength={3} maxLength={16} /></label>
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
          <div className="danger-zone">
            <button className="primary" onClick={() => act("close", {}, "Al cerrar el Nuzlocke empieza la partida: ya nadie podrá entrar ni salir. ¿Cerrar?")}>
              Cerrar Nuzlocke y empezar
            </button>
            <button className="danger" onClick={() => act("delete", {}, "¿Borrar este Nuzlocke?")}>Borrar Nuzlocke</button>
          </div>
        </section>
      )}

      {!open && role !== "visitor" && <Feed lockeId={locke.id} me={me} onDeath={load} />}
    </>
  );
}

// Muertes del locke en tiempo real: carga una vez y luego solo escucha a Ably, sin consultar la base de datos.
function Feed({ lockeId, me, onDeath }: { lockeId: number; me: Me; onDeath: () => void }) {
  const [deaths, setDeaths] = useState<Death[]>([]);
  const [mode, setMode] = useState<"connecting" | "live" | "manual" | "offline">("connecting");
  const [fresh, setFresh] = useState<number | null>(null);
  const liveRef = useRef(false);

  const load = useCallback(() =>
    api<{ deaths: Death[] }>(`/api/lockes/${lockeId}/deaths`).then((d) => setDeaths(d.deaths)).catch(() => setMode("offline")), [lockeId]);

  const receive = useCallback((death: Death) => {
    setDeaths((list) => (list.some((d) => d.id === death.id) ? list : [death, ...list].slice(0, 100)));
    setFresh(death.id);
    onDeath();
  }, [onDeath]);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let dropped = false;

    async function connect() {
      source?.close();
      if (closed) return;
      try {
        const rt = await api<{ enabled: boolean; channel?: string; token?: string; expires?: number }>(`/api/realtime?locke=${lockeId}`);
        if (!rt.enabled || !rt.token) { liveRef.current = false; setMode("manual"); return; }
        source = new EventSource(`${REALTIME_SSE}?v=1.2&channels=${encodeURIComponent(rt.channel!)}&accessToken=${encodeURIComponent(rt.token)}`);
        source.onopen = () => { liveRef.current = true; setMode("live"); if (dropped) { dropped = false; load(); } };
        source.onmessage = (event) => {
          try {
            const envelope = JSON.parse(event.data);
            const data = typeof envelope.data === "string" ? JSON.parse(envelope.data) : envelope.data;
            if (envelope.name === "death" && data) receive(data as Death);
          } catch { /* mensaje ajeno */ }
        };
        source.onerror = () => {
          liveRef.current = false; dropped = true; setMode("offline"); source?.close();
          timer = setTimeout(connect, 10000);
        };
        timer = setTimeout(connect, Math.max(60000, (rt.expires ?? Date.now() + 3600000) - Date.now() - 120000));
      } catch {
        setMode("offline");
        timer = setTimeout(connect, 30000);
      }
    }

    load().then(connect);
    const wake = () => { if (document.visibilityState === "visible" && !liveRef.current) load(); };
    document.addEventListener("visibilitychange", wake);
    return () => { closed = true; clearTimeout(timer); source?.close(); document.removeEventListener("visibilitychange", wake); };
  }, [load, receive, lockeId]);

  const pill = { connecting: ["", "Conectando…"], live: ["on", "● En vivo"], manual: ["off", "Se actualiza al abrir"], offline: ["off", "Sin conexión"] }[mode];

  return (
    <section className="card">
      <div className="row">
        <h2>Muertes del Nuzlocke</h2>
        <span>
          {mode !== "live" && <button className="link" onClick={load}>Actualizar</button>}
          <span className={`pill ${pill[0]}`}>{pill[1]}</span>
        </span>
      </div>
      {deaths.length === 0 ? <p className="muted">Nadie ha perdido un Pokémon todavía.</p> : (
        <ul className="feed">
          {deaths.map((d) => (
            <li key={d.id} className={d.id === fresh ? "fresh" : ""}>
              <span className={`player ${d.player === me.user.nick ? "me" : ""}`}>{d.player}</span>
              <span className="mon">
                <b>{monName(d)}</b> se ha debilitado
                <small>Nv {d.level} · slot {d.slot}</small>
              </span>
              <time dateTime={d.diedAt}>{new Date(d.diedAt).toLocaleString("es")}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
