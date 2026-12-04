"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ago, type Death, type User } from "./api";

type Me = { user: User; device: { linked: boolean; lastSeen: string | null } };
const REALTIME_SSE = "https://main.realtime.ably.net/sse";

export default function Home() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const load = useCallback(() => api<Me>("/api/me").then(setMe).catch(() => setMe(null)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <main className="shell">
      <header className="top">
        <span className="brand">Cuadraloque</span>
        {me && (
          <nav>
            {me.user.isAdmin && <Link href="/admin">Administración</Link>}
            <button className="link" onClick={() => api("/api/auth/logout", { method: "POST" }).then(() => setMe(null))}>Salir</button>
          </nav>
        )}
      </header>
      {me === undefined ? <p className="muted">Cargando…</p> : me ? <Dashboard me={me} /> : <Auth onDone={load} />}
    </main>
  );
}

function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(form: FormData) {
    setBusy(true); setError("");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ nick: form.get("nick"), password: form.get("password") }) });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth">
      <h1>Bienvenido a Cuadraloque</h1>
      <p className="muted">Entra con tu nick o crea uno nuevo. Usa el mismo nick y la misma contraseña en PokeLector.</p>
      <div className="tabs">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Entrar</button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Crear cuenta</button>
      </div>
      <form action={submit}>
        <label>Nick<input name="nick" required minLength={3} maxLength={16} pattern="[A-Za-z0-9_]+" autoComplete="username" /></label>
        <label>Contraseña<input name="password" type="password" required minLength={4} maxLength={64} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Entrar" : "Crear cuenta"}</button>
      </form>
    </section>
  );
}

function Dashboard({ me }: { me: Me }) {
  const [deaths, setDeaths] = useState<Death[]>([]);
  const [mine, setMine] = useState(0);
  const [mode, setMode] = useState<"connecting" | "live" | "manual" | "offline">("connecting");
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const liveRef = useRef(false);

  const load = useCallback(() =>
    api<{ deaths: Death[]; mine: number }>("/api/deaths")
      .then((data) => { setDeaths(data.deaths); setMine(data.mine); })
      .catch(() => setMode("offline")), []);

  // Muerte recibida desde Ably: se añade sin consultar la base de datos.
  const receive = useCallback((death: Death) => {
    setDeaths((list) => (list.some((d) => d.id === death.id) ? list : [death, ...list].slice(0, 50)));
    if (death.player === me.user.nick) setMine((n) => n + 1);
    setFresh(new Set([death.id]));
  }, [me.user.nick]);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let dropped = false;

    async function connect() {
      source?.close();
      if (closed) return;
      try {
        const realtime = await api<{ enabled: boolean; channel?: string; token?: string; expires?: number }>("/api/realtime");
        if (!realtime.enabled || !realtime.token) { liveRef.current = false; setMode("manual"); return; }
        const url = `${REALTIME_SSE}?v=1.2&channels=${encodeURIComponent(realtime.channel!)}&accessToken=${encodeURIComponent(realtime.token)}`;
        source = new EventSource(url);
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
        const renew = Math.max(60000, (realtime.expires ?? Date.now() + 3600000) - Date.now() - 120000);
        timer = setTimeout(connect, renew);
      } catch {
        setMode("offline");
        timer = setTimeout(connect, 30000);
      }
    }

    load().then(connect);
    const wake = () => { if (document.visibilityState === "visible" && !liveRef.current) load(); };
    document.addEventListener("visibilitychange", wake);
    return () => { closed = true; clearTimeout(timer); source?.close(); document.removeEventListener("visibilitychange", wake); };
  }, [load, receive]);

  const pill = {
    connecting: ["", "Conectando…"],
    live: ["on", "● En vivo"],
    manual: ["off", "Se actualiza al abrir"],
    offline: ["off", "Sin conexión"],
  }[mode];

  return (
    <>
      <section className="hero">
        <h1>Bienvenido a Cuadraloque, <span className="accent">{me.user.nick}</span></h1>
        <div className="stats">
          <div className="stat"><b>{mine}</b><span>muertes tuyas</span></div>
          <div className={`stat ${me.device.linked ? "ok" : "warn"}`}>
            <b>{me.device.linked ? "Vinculado" : "Sin vincular"}</b>
            <span>{me.device.linked ? `PokeLector · ${ago(me.device.lastSeen)}` : "PokeLector aún no se conectó"}</span>
          </div>
        </div>
        {!me.device.linked && (
          <p className="muted hint">
            Abre PokeLector → <b>Monitor de muertes</b> → <b>Cuenta web</b>. Escribe la dirección de esta página, tu nick y tu contraseña, y pulsa <b>Vincular</b>.
          </p>
        )}
      </section>
      <section className="card">
        <div className="row">
          <h2>Muertes recientes</h2>
          <span>
            {mode !== "live" && <button className="link" onClick={load}>Actualizar</button>}
            <span className={`pill ${pill[0]}`}>{pill[1]}</span>
          </span>
        </div>
        {deaths.length === 0 ? (
          <p className="muted">Todavía no hay muertes registradas.</p>
        ) : (
          <ul className="feed">
            {deaths.map((d) => (
              <li key={d.id} className={fresh.has(d.id) ? "fresh" : ""}>
                <span className="player">{d.player}</span>
                <span className="mon">
                  <b>{d.nickname}</b> se ha debilitado
                  <small>especie #{d.species} · Nv {d.level} · slot {d.slot}</small>
                </span>
                <time dateTime={d.diedAt}>{new Date(d.diedAt).toLocaleString("es")}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
