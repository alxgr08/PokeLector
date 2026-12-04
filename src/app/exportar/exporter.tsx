"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ago, api, applyLive, currentParty, partySource, type Locke, type Mon, type Team } from "../api";
import { LivePill, useLockeChannel } from "../live";
import { Party } from "../party";
import Shell from "../shell";

export default function Exporter() {
  return <Shell>{() => <Teams />}</Shell>;
}

function Teams() {
  const [lockes, setLockes] = useState<Locke[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ mine: Locke[] }>("/api/lockes").then(({ mine }) => {
      setLockes(mine);
      setSelected((mine.find((l) => l.status === "closed") ?? mine[0])?.id ?? null);
    }).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <section className="hero">
        <h1>Exportar equipo</h1>
        <p className="muted">
          Tu equipo se ve en vivo mientras juegas. El texto para Pokémon Showdown sale de tu último guardado: guarda la partida y aparecerá aquí.
        </p>
      </section>
      {error && <p className="error banner">{error}</p>}
      {!lockes ? <p className="muted">Cargando…</p> : lockes.length === 0 ? (
        <section className="card"><p className="muted">Primero crea un Nuzlocke o únete a uno desde <Link href="/">tu perfil</Link>.</p></section>
      ) : (
        <>
          <section className="card">
            <label>Nuzlocke
              <select value={selected ?? ""} onChange={(e) => setSelected(Number(e.target.value))}>
                {lockes.map((l) => <option key={l.id} value={l.id}>{l.name}{l.status === "closed" ? " · en curso" : ""}</option>)}
              </select>
            </label>
          </section>
          {selected && <LockeTeams key={selected} lockeId={selected} />}
        </>
      )}
    </>
  );
}

function LockeTeams({ lockeId }: { lockeId: number }) {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const load = useCallback(() => api<{ teams: Team[] }>(`/api/lockes/${lockeId}/teams`).then((d) => setTeams(d.teams)).catch(() => undefined), [lockeId]);
  useEffect(() => { load(); }, [load]);
  const mode = useLockeChannel(lockeId, (name, data) => {
    if (name !== "team") return;
    const update = data as { userId: number; live?: Mon[]; liveAt?: string; liveClosedAt?: string | null };
    if (update.live) setTeams((list) => applyLive(list, { ...update, live: update.live! }));
    else load();
  }, load);

  if (!teams) return <p className="muted">Cargando equipos…</p>;
  return (
    <>
      <div className="row"><span /><LivePill mode={mode} /></div>
      {teams.map((t) => <TeamCard key={t.id} team={t} />)}
    </>
  );
}

function TeamCard({ team }: { team: Team }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(team.showdown ?? "").then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  const party = currentParty(team);

  return (
    <section className="card team">
      <div className="row">
        <h2>{team.nick}{team.romName && <small className="muted"> · {team.romName}</small>}</h2>
        {team.uploadedAt && (team.legal
          ? <span className="pill on">Válido en {team.format}</span>
          : <span className="pill off">Revisar antes de usar</span>)}
      </div>
      {party.length === 0 && !team.uploadedAt ? (
        <p className="muted">Todavía no hay equipo: abre PokeLector, elige este Nuzlocke y juega.</p>
      ) : (
        <>
          <Party party={party} />
          {partySource(team) && <p className="muted small-text">{partySource(team)}</p>}
          {team.uploadedAt ? (
            <>
              <p className="muted small-text">
                Texto de Showdown del guardado de {ago(team.savedAt)}{team.saveName ? ` · ${team.saveName}` : ""}
              </p>
              {(team.issues ?? []).length > 0 && <ul className="issues">{team.issues!.map((x) => <li key={x}>{x}</li>)}</ul>}
              {team.showdown ? (
                <>
                  <textarea readOnly value={team.showdown} rows={Math.min(24, team.showdown.split("\n").length + 1)} onFocus={(e) => e.target.select()} />
                  <button className="primary" onClick={copy}>{copied ? "¡Copiado!" : "Copiar para Showdown"}</button>
                </>
              ) : <p className="muted">No se pudo generar el texto de Showdown para este equipo.</p>}
            </>
          ) : <p className="muted small-text">Guarda la partida dentro del juego para generar el texto de Showdown.</p>}
        </>
      )}
    </section>
  );
}
