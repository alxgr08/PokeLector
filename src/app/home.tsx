"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ago, api, type Locke, type Me } from "./api";
import { CharacterSetup, TrainerCard, tint } from "./character";
import { eventText } from "./locke/[id]/forum";
import { People } from "./people";
import Shell from "./shell";
import { createRefresh } from "./refresh";

type Lists = { mine: Locke[]; invitations: Locke[]; open: (Locke & { requested: boolean })[] };

export default function Home() {
  return <Shell wide>{(me, reload) => <Profile key={me.user.id} me={me} reload={reload} />}</Shell>;
}

export function LockeStatus({ locke }: { locke: Locke }) {
  if (locke.status === "finished") return <span className="pill done">🏆 Finalizado</span>;
  return locke.status === "closed"
    ? <span className="pill on">En curso</span>
    : <span className="pill">Abierto · {locke.members}/{locke.maxPlayers}</span>;
}

function Profile({ me, reload }: { me: Me; reload: () => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const owned = lists?.mine.filter((l) => l.owner === me.user.nick).length ?? 0;
  const limitReached = !me.user.isAdmin && owned >= 2;
  const refresh = useMemo(() => createRefresh(), []);
  const load = useCallback((invalidate = false) => refresh(() => api<Lists>("/api/lockes").then(setLists).catch((e: Error) => setError(e.message)), invalidate), [refresh]);
  useEffect(() => { load(); }, [load]);

  async function act(id: number, action: string) {
    setError("");
    await api(`/api/lockes/${id}`, { method: "POST", body: JSON.stringify({ action }) }).catch((e: Error) => setError(e.message));
    void load(true);
  }

  async function resetDeaths() {
    if (!confirm("¿Borrar tus muertes registradas? Las de un Nuzlocke ya empezado se conservan.")) return;
    setError("");
    try {
      const { removed } = await api<{ removed: number }>("/api/me", { method: "DELETE" });
      if (removed === 0) setError("Todas tus muertes pertenecen a un Nuzlocke en curso: esas no se borran.");
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function create(form: FormData) {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      const { id } = await api<{ id: number }>("/api/lockes", {
        method: "POST",
        body: JSON.stringify({ name: form.get("name"), maxPlayers: Number(form.get("max")), lives: Number(form.get("lives")), mode: form.get("mode") }),
      });
      router.push(`/locke/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  }

  return (
    <div className="home-grid">
      <People me={me.user.nick} lockes={lists?.mine ?? []} onInvited={() => { void load(true); }} />
      <div className="home-main">
      <section className="hero profile" style={tint(me.user.color)}>
        <div className="profile-head">
          <TrainerCard nick={me.user.nick} trainer={me.user.trainer} color={me.user.color} size="sm" full />
          <div>
            <h1>Bienvenido, <span className="tinted">{me.user.nick}</span></h1>
            {!editing && <button className="link" onClick={() => setEditing(true)}>Editar personaje</button>}
          </div>
        </div>
        {editing && <CharacterSetup user={me.user} champions={me.champion} onDone={() => { setEditing(false); reload(); }} onCancel={() => setEditing(false)} />}
        <div className="stats">
          <div className="stat">
            <b>{me.deaths}</b><span>muertes registradas</span>
            {me.user.isAdmin && me.deaths > 0 && <button className="link small-text" onClick={resetDeaths}>Reiniciar mis muertes</button>}
          </div>
          <div className={`stat ${me.device.linked ? "ok" : "warn"}`}>
            <b>{me.device.linked ? "Vinculado" : "Sin vincular"}</b>
            <span>{me.device.linked ? `PokeLector · ${ago(me.device.lastSeen)}` : "Entra en PokeLector con esta cuenta"}</span>
          </div>
          <div className="stat"><b>{lists?.mine.length ?? "…"}</b><span>Nuzlockes</span></div>
        </div>
      </section>

      {error && <p className="error banner">{error}</p>}

      <section className="card">
        <h2>Tu actividad</h2>
        {!me.activity?.length ? <p className="muted">Aún no hay movimientos. Aquí verás tus entradas a partidas, muertes, medallas y torneos.</p> : (
          <ul className="activity">
            {me.activity.map((e) => (
              <li key={e.id}>
                <span>{eventText(e)}</span>
                <small className="muted"><Link href={`/locke/${e.lockeId}`}>{e.lockeName}</Link> · {ago(e.at)}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lists && lists.invitations.length > 0 && (
        <section className="card">
          <h2>Invitaciones</h2>
          <ul className="lockes">
            {lists.invitations.map((l) => (
              <li key={l.id}>
                <div><b>{l.name}</b><small className="muted">de {l.owner} · {l.members}/{l.maxPlayers} jugadores</small></div>
                <span className="actions">
                  <button className="primary small" onClick={() => act(l.id, "accept")}>Unirme</button>
                  <button className="link" onClick={() => act(l.id, "decline")}>Rechazar</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Mis Nuzlockes</h2>
        {!lists ? <p className="muted">Cargando…</p> : lists.mine.length === 0 ? (
          <p className="muted">Todavía no perteneces a ningún Nuzlocke. Crea uno o pide unirte a uno abierto.</p>
        ) : (
          <ul className="lockes">
            {lists.mine.map((l) => (
              <li key={l.id}>
                <Link href={`/locke/${l.id}`}><b>{l.name}</b><small className="muted">creado por {l.owner}</small></Link>
                <LockeStatus locke={l} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="row">
          <h2>Crear un Nuzlocke</h2>
          {!me.user.isAdmin && <span className="muted small-text">{owned} de 2 creados</span>}
        </div>
        {limitReached ? (
          <p className="muted">Ya creaste 2 Nuzlockes, el máximo por jugador. Borra uno para crear otro.</p>
        ) : (
        <form action={create} className="inline">
          <label>Nombre<input name="name" required minLength={3} maxLength={40} placeholder="Nuzlocke del sábado" /></label>
          <label>Jugadores
            <select name="max" defaultValue="4">
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Vidas<input name="lives" type="number" required min={1} max={99} defaultValue={15} /></label>
          <label>Modo
            <select name="mode" defaultValue="serio">
              <option value="serio">Serio</option>
              <option value="flexible">Flexible</option>
            </select>
          </label>
          <button className="primary" disabled={creating}>{creating ? "Creando…" : "Crear"}</button>
        </form>
        )}
        <p className="muted small-text">El nombre debe ser único. <b>Serio</b>: el Pokémon que muere se acaba y la vida se pierde. <b>Flexible</b>: el creador puede revivir un Pokémon o devolver una vida.</p>
      </section>

      {lists && lists.open.length > 0 && (
        <section className="card">
          <h2>Nuzlockes abiertos</h2>
          <ul className="lockes">
            {lists.open.map((l) => (
              <li key={l.id}>
                <div><b>{l.name}</b><small className="muted">de {l.owner} · {l.members}/{l.maxPlayers} jugadores</small></div>
                {l.requested
                  ? <button className="link" onClick={() => act(l.id, "decline")}>Solicitud enviada · cancelar</button>
                  : <button className="primary small" disabled={l.members >= l.maxPlayers} onClick={() => act(l.id, "request")}>Pedir unirme</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </div>
  );
}
