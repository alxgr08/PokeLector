"use client";

import { useState } from "react";
import { currentParty, partySource, type Team } from "../../api";
import { TrainerCard, tint } from "../../character";
import { Party } from "../../party";
import { PokemonDetails } from "../../pokemon-details";
import { PokemonTools } from "../../pokemon-tools";
import { selectPokemon, type PokemonSelection } from "../../pokemon";
import { playing, type Member } from "./forum";
import { Cemetery, type Standings } from "./league";

// Tarjeta de cada jugador; al pulsarla se ve su equipo y sus muertes.
export function Players({ meId, members, teams, standings, owner, act }: {
  meId: number; members: Member[]; teams: Team[] | null; standings: Standings | null; owner: boolean;
  act: (action: string, extra?: Record<string, unknown>, confirmText?: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<number | null>(members.some((m) => m.id === meId) ? meId : members[0]?.id ?? null);
  const [pokemon, setPokemon] = useState<PokemonSelection | null>(null);
  const member = members.find((m) => m.id === selected);
  const team = teams?.find((t) => t.id === selected);
  const started = standings?.rules.started ?? false;
  const player = standings?.players.find((p) => p.id === selected);

  return (
    <>
      <ul className="members">
        {members.map((m) => (
          <li key={m.id}>
            <button className={`card-button ${m.id === selected ? "chosen" : ""}`} style={tint(m.color)} onClick={() => setSelected(m.id)}>
              <TrainerCard nick={m.nick} trainer={m.trainer} color={m.color}>
                <small>{playing(teams?.find((t) => t.id === m.id)) ? "● En partida" : "Desconectado"}{started ? ` · ♥ ${standings?.players.find((p) => p.id === m.id)?.lives ?? "?"}` : ""}</small>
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
              <Party party={currentParty(team)} onSelect={(mon) => setPokemon(selectPokemon(team, mon))} />
              <p className="muted small-text">{partySource(team)}</p>
            </>
          ) : <p className="muted">Aún sin equipo: tiene que abrir PokeLector y elegir este Nuzlocke.</p>}

          {started && player && standings && <Cemetery player={player} mode={standings.rules.mode} owner={owner} act={act} />}
        </section>
      )}
      {teams && <PokemonTools team={member ? team : undefined} teams={teams.filter((entry) => members.some((m) => m.id === entry.id))} />}
      {pokemon && <PokemonDetails selection={pokemon} team={members.some((m) => m.id === pokemon.ownerId) ? teams?.find((t) => t.id === pokemon.ownerId) : undefined}
        onClose={() => setPokemon(null)} />}
    </>
  );
}
