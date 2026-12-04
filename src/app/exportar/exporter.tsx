"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ago, api, type Locke } from "../api";
import Shell from "../shell";

type Mon = { slot: number; nickname: string | null; species: number; speciesName: string | null; level: number };
type Team = {
  id: number; nick: string; saveName: string | null; savedAt: string | null; uploadedAt: string | null;
  format: string | null; legal: boolean | null; showdown: string | null; issues: string[] | null; party: Mon[] | null;
};

export default function Exporter() {
  return <Shell>{() => <Teams />}</Shell>;
}

function Teams() {
  const [lockes, setLockes] = useState<Locke[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<{ id: number; teams: Team[] } | null>(null);
  const teams = loaded && loaded.id === selected ? loaded.teams : null;
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ mine: Locke[] }>("/api/lockes").then(({ mine }) => {
      setLockes(mine);
      setSelected((mine.find((l) => l.status === "closed") ?? mine[0])?.id ?? null);
    }).catch((e: Error) => setError(e.message));
  }, []);

  const load = useCallback((id: number) =>
    api<{ teams: Team[] }>(`/api/lockes/${id}/teams`).then((d) => setLoaded({ id, teams: d.teams })).catch((e: Error) => setError(e.message)), []);
  useEffect(() => { if (selected) load(selected); }, [selected, load]);

  return (
    <>
      <section className="hero">
        <h1>Exportar equipo</h1>
        <p className="muted">
          PokeLector envía el equipo de tu último guardado cada vez que guardas la partida. Elige el Nuzlocke y copia el equipo para Pokémon Showdown.
        </p>
      </section>
      {error && <p className="error banner">{error}</p>}
      {!lockes ? <p className="muted">Cargando…</p> : lockes.length === 0 ? (
        <section className="card"><p className="muted">Primero crea un Nuzlocke o únete a uno desde <Link href="/">tu perfil</Link>.</p></section>
      ) : (
        <>
          <section className="card">
            <form className="inline" onSubmit={(e) => e.preventDefault()}>
              <label>Nuzlocke
                <select value={selected ?? ""} onChange={(e) => setSelected(Number(e.target.value))}>
                  {lockes.map((l) => <option key={l.id} value={l.id}>{l.name}{l.status === "closed" ? " · en curso" : ""}</option>)}
                </select>
              </label>
              {selected && <button type="button" className="link" onClick={() => load(selected)}>Actualizar</button>}
            </form>
          </section>
          {!teams ? <p className="muted">Cargando equipos…</p> : teams.map((t) => <TeamCard key={t.id} team={t} />)}
        </>
      )}
    </>
  );
}

function TeamCard({ team }: { team: Team }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(team.showdown ?? "").then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });

  return (
    <section className="card team">
      <div className="row">
        <h2>{team.nick}</h2>
        {team.uploadedAt && (team.legal
          ? <span className="pill on">Válido en {team.format}</span>
          : <span className="pill off">Revisar antes de usar</span>)}
      </div>
      {!team.uploadedAt ? (
        <p className="muted">Todavía no hay equipo: abre PokeLector y guarda la partida dentro del juego.</p>
      ) : (
        <>
          <p className="muted small-text">
            Guardado {ago(team.savedAt)}{team.saveName ? ` · ${team.saveName}` : ""} · recibido {ago(team.uploadedAt)}
          </p>
          <ul className="party">
            {(team.party ?? []).map((m) => (
              <li key={m.slot}>
                <b>{m.nickname && m.nickname !== m.speciesName ? m.nickname : m.speciesName ?? `#${m.species}`}</b>
                <small>{m.nickname && m.nickname !== m.speciesName ? `${m.speciesName ?? `#${m.species}`} · ` : ""}Nv {m.level}</small>
              </li>
            ))}
          </ul>
          {(team.issues ?? []).length > 0 && (
            <ul className="issues">{team.issues!.map((x) => <li key={x}>{x}</li>)}</ul>
          )}
          {team.showdown ? (
            <>
              <textarea readOnly value={team.showdown} rows={Math.min(24, team.showdown.split("\n").length + 1)} onFocus={(e) => e.target.select()} />
              <button className="primary" onClick={copy}>{copied ? "¡Copiado!" : "Copiar para Showdown"}</button>
            </>
          ) : <p className="muted">No se pudo generar el texto de Showdown para este equipo.</p>}
        </>
      )}
    </section>
  );
}
