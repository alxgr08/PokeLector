"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, applyLive, currentParty, monName, partySource, type Death, type Locke, type Me, type Mon, type Team } from "../../api";
import { LivePill, useLockeChannel } from "../../live";
import { Party, Sprite } from "../../party";
import { LockeStatus } from "../../home";
import Shell from "../../shell";
import { TrainerCard, tint } from "../../character";

type Member = { id: number; nick: string; trainer: string | null; color: string | null; deaths: number; romName: string | null };
type Detail = { locke: Locke; members: Member[]; pending: { id: number; nick: string; kind: "invite" | "request" }[]; role: "owner" | "member" | "visitor"; myRequest: string | null };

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
          {open ? "Todavía no ha empezado: las muertes cuentan desde que el creador lo inicie." : `En curso desde ${new Date(locke.startedAt!).toLocaleString("es")}.`}
        </p>
      </section>

      {error && <p className="error banner">{error}</p>}

      <section className="card">
        <h2>Jugadores ({members.length}/{locke.maxPlayers})</h2>
        <ul className="members">
          {members.map((m) => (
            <li key={m.id}>
              <TrainerCard nick={m.nick} trainer={m.trainer} color={m.color}>
                {m.nick === locke.owner && <span className="pill">creador</span>}
                <small>{m.romName ? `ROM: ${m.romName}` : "Sin ROM todavía"}</small>
                {!open && <small>{m.deaths} muertes</small>}
              </TrainerCard>
              {owner && m.nick !== locke.owner && <button className="link" onClick={() => act("kick", { userId: m.id }, `¿Quitar a ${m.nick} del Nuzlocke?`)}>Quitar</button>}
            </li>
          ))}
        </ul>
        {role === "member" && <button className="link" onClick={() => act("leave", {}, "¿Salir de este Nuzlocke?")}>Salir del Nuzlocke</button>}
        {role === "visitor" && (detail.myRequest === "request"
          ? <button className="link" onClick={() => act("decline")}>Solicitud enviada · cancelar</button>
          : detail.myRequest === "invite"
            ? <button className="primary small" onClick={() => act("accept")}>Aceptar invitación</button>
            : <button className="primary small" onClick={() => act("request")}>Pedir unirme</button>)}
      </section>

      {owner && (
        <section className="card">
          <h2>Editar Nuzlocke</h2>
          <form className="inline" action={(form) => act("edit", { name: form.get("name"), maxPlayers: Number(form.get("max")) })}>
            <label>Nombre<input name="name" required minLength={3} maxLength={40} defaultValue={locke.name} /></label>
            <label>Jugadores
              <select name="max" defaultValue={locke.maxPlayers}>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button className="primary">Guardar</button>
          </form>
        </section>
      )}

      {owner && (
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
            {open ? <button className="primary" onClick={() => act("close", {}, "¿Empezar el Nuzlocke? Desde ahora se cuentan las muertes de todos.")}>
              Empezar Nuzlocke
            </button> : <span />}
            <button className="danger" onClick={() => act("delete", {}, "¿Borrar este Nuzlocke? Se pierden sus equipos y el historial de muertes compartido.")}>Borrar Nuzlocke</button>
          </div>
        </section>
      )}

      {role !== "visitor" && <Live lockeId={locke.id} closed={!open} me={me} onDeath={load} />}
    </>
  );
}

// Equipos y muertes del Nuzlocke en tiempo real: carga una vez y luego solo escucha el canal, sin consultar la base de datos.
function Live({ lockeId, closed, me, onDeath }: { lockeId: number; closed: boolean; me: Me; onDeath: () => void }) {
  const [deaths, setDeaths] = useState<Death[]>([]);
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);

  const load = useCallback(() => Promise.all([
    api<{ teams: Team[] }>(`/api/lockes/${lockeId}/teams`).then((d) => setTeams(d.teams)),
    closed ? api<{ deaths: Death[] }>(`/api/lockes/${lockeId}/deaths`).then((d) => setDeaths(d.deaths)) : null,
  ]).catch(() => undefined), [lockeId, closed]);
  useEffect(() => { load(); }, [load]);

  const mode = useLockeChannel(lockeId, (name, data) => {
    if (name === "death") {
      const death = data as Death;
      setDeaths((list) => (list.some((d) => d.id === death.id) ? list : [death, ...list].slice(0, 100)));
      setFresh(death.id);
      onDeath();
    } else if (name === "team") {
      const update = data as { userId: number; live?: Mon[]; liveAt?: string; liveClosedAt?: string | null };
      if (update.live) setTeams((list) => applyLive(list, { ...update, live: update.live! }));
      else load();
    }
  }, load);

  return (
    <>
      <section className="card">
        <div className="row">
          <h2>Equipos</h2>
          <span>{mode !== "live" && <button className="link" onClick={load}>Actualizar</button>}<LivePill mode={mode} /></span>
        </div>
        {!teams ? <p className="muted">Cargando…</p> : teams.map((t) => (
          <div key={t.id} className="member-team" style={tint(t.color)}>
            <h3><span className="tinted">{t.nick}</span>{t.romName && <small className="muted"> · {t.romName}</small>}</h3>
            {t.live || t.party ? (
              <>
                <Party party={currentParty(t)} />
                <p className="muted small-text">{partySource(t)}</p>
              </>
            ) : <p className="muted">Aún sin equipo: abre PokeLector y elige este Nuzlocke.</p>}
          </div>
        ))}
      </section>
      {closed && (
        <section className="card">
          <h2>Muertes del Nuzlocke</h2>
          {deaths.length === 0 ? <p className="muted">Nadie ha perdido un Pokémon todavía.</p> : (
            <ul className="feed">
              {deaths.map((d) => (
                <li key={d.id} className={d.id === fresh ? "fresh" : ""}>
                  <Sprite name={d.speciesName} kind="icons" size={36} />
                  <span className="mon">
                    <span><b className={`player ${d.player === me.user.nick ? "me" : ""}`}>{d.player}</b> · <b>{monName(d)}</b> se ha debilitado</span>
                    <small>Nv {d.level} · slot {d.slot}</small>
                  </span>
                  <time dateTime={d.diedAt}>{new Date(d.diedAt).toLocaleString("es")}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
