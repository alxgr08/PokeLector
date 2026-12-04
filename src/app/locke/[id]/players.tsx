"use client";

import { useEffect, useState } from "react";
import { api, currentParty, monName, partySource, type Death, type Team } from "../../api";
import { TrainerCard, tint } from "../../character";
import { Party, Sprite } from "../../party";
import { playing, type Member } from "./forum";

// Tarjeta de cada jugador; al pulsarla se ve su equipo y sus muertes.
export function Players({ lockeId, members, teams, closed, deathsVersion }: {
  lockeId: number; members: Member[]; teams: Team[] | null; closed: boolean; deathsVersion: number;
}) {
  const [selected, setSelected] = useState<number | null>(members[0]?.id ?? null);
  const [deaths, setDeaths] = useState<Death[] | null>(null);
  useEffect(() => {
    if (closed) api<{ deaths: Death[] }>(`/api/lockes/${lockeId}/deaths`).then((d) => setDeaths(d.deaths)).catch(() => setDeaths([]));
  }, [lockeId, closed, deathsVersion]);

  const member = members.find((m) => m.id === selected);
  const team = teams?.find((t) => t.id === selected);
  const own = deaths?.filter((d) => d.player === member?.nick) ?? [];

  return (
    <>
      <ul className="members">
        {members.map((m) => (
          <li key={m.id}>
            <button className={`card-button ${m.id === selected ? "chosen" : ""}`} style={tint(m.color)} onClick={() => setSelected(m.id)}>
              <TrainerCard nick={m.nick} trainer={m.trainer} color={m.color}>
                <small>{playing(teams?.find((t) => t.id === m.id)) ? "● En partida" : "Desconectado"}{closed ? ` · ${m.deaths} muertes` : ""}</small>
              </TrainerCard>
            </button>
          </li>
        ))}
      </ul>

      {member && (
        <section className="card player-detail" style={tint(member.color)}>
          <div className="row">
            <h2><span className="tinted">{member.nick}</span></h2>
            <small className="muted">{member.romName ? `ROM: ${member.romName}` : "Sin ROM todavía"}</small>
          </div>
          {!teams ? <p className="muted">Cargando…</p> : team && (team.live || team.party) ? (
            <>
              <Party party={currentParty(team)} />
              <p className="muted small-text">{partySource(team)}</p>
            </>
          ) : <p className="muted">Aún sin equipo: tiene que abrir PokeLector y elegir este Nuzlocke.</p>}

          {closed && (
            <>
              <h3 className="detail-title">Muertes ({own.length})</h3>
              {!deaths ? <p className="muted">Cargando…</p> : own.length === 0 ? <p className="muted">Ningún Pokémon caído. ¡Bien!</p> : (
                <ul className="feed">
                  {own.map((d) => (
                    <li key={d.id}>
                      <Sprite name={d.speciesName} kind="icons" size={36} />
                      <span className="mon"><b>{monName(d)}</b><small>Nv {d.level} · slot {d.slot}</small></span>
                      <time dateTime={d.diedAt}>{new Date(d.diedAt).toLocaleString("es")}</time>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
