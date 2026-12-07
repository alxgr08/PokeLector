"use client";

import { useId, useMemo, useState } from "react";
import { currentParty, type Team } from "./api";
import { monLabel, Sprite } from "./party";
import { formatPokemonDate, pokemonDetails, resolvePokemon, samePokemon, selectPokemon, statComparison, STAT_LABELS, type PokemonSelection } from "./pokemon";
import { analyzeDefense, type DefenseMember, type TypeChart } from "./type-analysis";
import { ScrollRegion, StateMessage } from "./ui";

const missing = "No disponible";

export function PokemonTools({ team, teams }: { team: Team | undefined; teams: Team[] }) {
  const members = (team ? currentParty(team) : []).map((mon, index) => ({
    id: `${mon.species}:${mon.pid ?? mon.slot}:${index}`, label: monLabel(mon).title, types: pokemonDetails(mon).types,
  }));
  return (
    <section className="card pokemon-tools">
      <details>
        <summary>Análisis de tipos</summary>
        <TypeAnalysis members={members} chart={null} />
      </details>
      <details>
        <summary>Comparar Pokémon</summary>
        <PokemonComparator teams={teams} />
      </details>
    </section>
  );
}

// Interfaz visual interna. chart=null en producción hasta disponer de reglas ROM verificadas.
export function TypeAnalysis({ members, chart }: { members: readonly (DefenseMember & { label: string })[]; chart: TypeChart | null }) {
  const signature = JSON.stringify(members.map(({ id, types }) => ({ id, types })));
  const coverage = useMemo(() => analyzeDefense(JSON.parse(signature) as DefenseMember[], chart), [signature, chart]);
  const [attack, setAttack] = useState<string | null>(null);
  const selected = coverage.rows.find((row) => row.attack === attack) ?? coverage.rows[0];
  const categories = [["weak", "Débiles"], ["resistant", "Resistentes"], ["immune", "Inmunes"], ["neutral", "Neutros"], ["unknown", "Sin datos"]] as const;
  return <>
    <StateMessage state="empty">{coverage.total
      ? `${coverage.analyzed < coverage.total ? "Cobertura incompleta: " : "Cobertura: "}${coverage.typed} de ${coverage.total} Pokémon tienen tipos disponibles. Analizados: ${coverage.analyzed}.`
      : "No hay Pokémon en este equipo para analizar."}</StateMessage>
    {!coverage.rows.length && <p className="muted small-text">Las debilidades, resistencias e inmunidades necesitan tipos y reglas verificados para tu ROM. Los datos desconocidos no se cuentan como neutros.</p>}
    {coverage.rows.length > 0 && <>
      <p className="muted small-text">Solo tipado: no incluye habilidades ni inmunidades especiales y no predice daño.</p>
      <ScrollRegion label="Cobertura defensiva por tipo atacante">
        <table><thead><tr><th scope="col">Tipo atacante</th>{categories.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead>
          <tbody>{coverage.rows.map((row) => <tr key={row.attack}><th scope="row"><button className="link" type="button" aria-pressed={row.attack === selected?.attack} onClick={() => setAttack(row.attack)}>{row.attack}</button></th>{categories.map(([key]) => <td key={key}>{row[key].length}</td>)}</tr>)}</tbody>
        </table>
      </ScrollRegion>
      {selected && <div role="status">
        <h3>Defensa ante {selected.attack}</h3>
        {selected.weak.length > 1 && <p>Debilidad compartida por {selected.weak.length} Pokémon.</p>}
        <dl className="facts">{categories.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{selected[key].map((id) => members.find((member) => member.id === id)?.label ?? id).join(", ") || "Ninguno"}</dd></div>)}</dl>
      </div>}
    </>}
  </>;
}

function PokemonComparator({ teams }: { teams: Team[] }) {
  const id = useId();
  const [a, setA] = useState<PokemonSelection | null>(null);
  const [b, setB] = useState<PokemonSelection | null>(null);
  const options = teams.flatMap((team) => currentParty(team).map((mon, index) => ({
    key: `${team.id}:${mon.pid && currentParty(team).filter((entry) => entry.pid === mon.pid).length === 1 ? mon.pid : `snapshot:${index}`}`,
    selection: selectPokemon(team, mon),
    label: `${team.nick} · ${monLabel(mon).title} · Nv ${mon.level} · posición ${mon.slot}`,
  })));
  const resolve = (selection: PokemonSelection | null) => {
    if (!selection) return null;
    const value = resolvePokemon(selection, teams.find((team) => team.id === selection.ownerId));
    return { ...value, details: pokemonDetails(value.mon), selection };
  };
  const left = resolve(a), right = resolve(b);
  const comparable = Boolean(left?.available && right?.available && a && b && !samePokemon(a, b));
  const selectors = [
    { label: "Pokémon A", value: a, other: b, set: setA },
    { label: "Pokémon B", value: b, other: a, set: setB },
  ];
  return (
    <>
      <p className="muted small-text">Elige dos Pokémon de los equipos disponibles de este Nuzlocke. Los valores corresponden al nivel observado; no se normalizan ni determinan cuál es mejor.</p>
      {options.length < 2 && <StateMessage state="empty">Se necesitan al menos dos Pokémon disponibles para comparar.</StateMessage>}
      <div className="comparison-grid">
        {selectors.map((selector, index) => {
          const resolved = index === 0 ? left : right;
          const option = selector.value && resolved?.available ? options.find((entry) => samePokemon(entry.selection, selector.value!)) : undefined;
          return (
            <div key={selector.label} className="comparison-choice">
              <label htmlFor={`${id}-${index}`}>{selector.label}</label>
              <select id={`${id}-${index}`} value={option?.key ?? (selector.value ? "unavailable" : "")}
                onChange={(event) => {
                  const next = options.find((entry) => entry.key === event.target.value)?.selection ?? null;
                  if (next && selector.other && samePokemon(next, selector.other)) return;
                  selector.set(next);
                }}>
                <option value="">Seleccionar Pokémon</option>
                {selector.value && !option && <option value="unavailable" disabled>Selección no identificable · volver a elegir</option>}
                {options.map((entry) => <option key={entry.key} value={entry.key} disabled={Boolean(selector.other && samePokemon(entry.selection, selector.other))}>{entry.label}</option>)}
              </select>
              {resolved && <>
                <div className="pokemon-summary"><Sprite name={resolved.mon.speciesName} kind="bw" size={64} /><div><b>{monLabel(resolved.mon).title}</b><p className="muted small-text">{resolved.selection.ownerName}</p></div></div>
                <p className="muted small-text">{resolved.observation.source === "live" ? "Equipo detectado en vivo" : "Último guardado"} · {formatPokemonDate(resolved.observation.observedAt)}</p>
                {resolved.message && <StateMessage state="empty">{resolved.message}</StateMessage>}
              </>}
            </div>
          );
        })}
      </div>
      {left && right && <>
        {!comparable && <StateMessage state="empty">La comparación no está actualizada. Vuelve a elegir los Pokémon cuya identidad ya no pueda confirmarse.</StateMessage>}
        <ScrollRegion label="Comparación de Pokémon A y B">
          <table className="comparison-table">
            <caption>Diferencias B − A, al nivel de cada Pokémon</caption>
            <thead><tr><th scope="col">Dato</th><th scope="col">Pokémon A</th><th scope="col">Pokémon B</th><th scope="col">Diferencia</th></tr></thead>
            <tbody>
              <tr><th scope="row">Nivel</th><td>{left.mon.level || missing}</td><td>{right.mon.level || missing}</td><td>{comparable ? statComparison(left.mon.level || null, right.mon.level || null)?.difference ?? missing : missing}</td></tr>
              <tr><th scope="row">Tipos</th><td>{left.details.types?.join(" / ") ?? missing}</td><td>{right.details.types?.join(" / ") ?? missing}</td><td>—</td></tr>
              <tr><th scope="row">Habilidad</th><td>{left.details.ability ?? missing}</td><td>{right.details.ability ?? missing}</td><td>—</td></tr>
              <tr><th scope="row">Movimientos</th><td>{left.details.moves?.join(", ") ?? missing}</td><td>{right.details.moves?.join(", ") ?? missing}</td><td>—</td></tr>
              {STAT_LABELS.map(([key, label]) => {
                const result = comparable ? statComparison(left.details.stats[key], right.details.stats[key]) : null;
                return <tr key={key}><th scope="row">{label}</th><td>{left.details.stats[key] ?? missing}{result && <span className="comparison-bar" aria-hidden><span style={{ width: `${result.aPercent}%` }} /></span>}</td><td>{right.details.stats[key] ?? missing}{result && <span className="comparison-bar" aria-hidden><span style={{ width: `${result.bPercent}%` }} /></span>}</td><td>{result ? result.difference > 0 ? `+${result.difference}` : result.difference : missing}</td></tr>;
              })}
            </tbody>
          </table>
        </ScrollRegion>
      </>}
    </>
  );
}
