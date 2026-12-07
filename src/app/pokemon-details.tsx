"use client";

import type { Team } from "./api";
import { monLabel, Sprite } from "./party";
import { formatPokemonDate as date, pokemonDetails, resolvePokemon, STAT_LABELS, type PokemonSelection } from "./pokemon";
import { Dialog, StateMessage } from "./ui";

export function PokemonDetails({ selection, team, onClose }: { selection: PokemonSelection; team: Team | undefined; onClose: () => void }) {
  const resolved = resolvePokemon(selection, team);
  const mon = pokemonDetails(resolved.mon);
  const { title, species } = monLabel(mon);
  const observation = resolved.observation;
  return (
    <Dialog title={`Ficha de ${title}`} onClose={onClose}>
      {resolved.message && <StateMessage state="empty">{resolved.message}</StateMessage>}
      <div className="pokemon-summary">
        <Sprite name={mon.speciesName} kind="bw" size={88} />
        <div><h3>{species}</h3><p className="muted">{selection.ownerName}</p></div>
      </div>
      <dl className="facts pokemon-facts">
        <div><dt>Alias</dt><dd>{mon.nickname ?? "No disponible"}</dd></div>
        <div><dt>Nivel</dt><dd>{mon.level || "No disponible"}</dd></div>
        <div><dt>Estado</dt><dd>{mon.down === undefined ? "No disponible" : mon.down ? "Debilitado" : "No debilitado"}</dd></div>
        <div><dt>Fuente</dt><dd>{observation.source === "live" ? observation.closedAt ? "Último equipo detectado" : "Equipo en vivo" : "Último guardado"}{!resolved.current && " · instantánea"}</dd></div>
        <div><dt>{observation.source === "live" ? "Actualizado" : "Fecha de guardado"}</dt><dd>{date(observation.observedAt)}</dd></div>
        {observation.source === "save" && <div><dt>Recibido</dt><dd>{date(observation.receivedAt)}</dd></div>}
        {observation.closedAt && <div><dt>Sesión cerrada</dt><dd>{date(observation.closedAt)}</dd></div>}
        <div><dt>Tipos</dt><dd>{mon.types?.join(" / ") ?? "No disponible"}</dd></div>
        <div><dt>Habilidad</dt><dd>{mon.ability ?? "No disponible"}</dd></div>
        <div><dt>Género</dt><dd>{mon.gender ?? "No disponible"}</dd></div>
        <div><dt>Movimientos</dt><dd>{mon.moves?.join(", ") ?? "No disponible"}</dd></div>
      </dl>
      <h3>Estadísticas actuales</h3>
      <dl className="facts pokemon-stats">
        {STAT_LABELS.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{mon.stats[key] ?? "No disponible"}</dd></div>)}
      </dl>
      <p className="muted small-text">Los datos no recibidos figuran como «No disponible». Debilitado no confirma una muerte del Nuzlocke.</p>
    </Dialog>
  );
}
