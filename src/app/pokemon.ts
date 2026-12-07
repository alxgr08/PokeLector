import { currentParty, partyObservation, type Mon, type Team } from "./api";

export const STAT_LABELS = [
  ["hp", "PS"], ["atk", "Ataque"], ["def", "Defensa"],
  ["spa", "Ataque especial"], ["spd", "Defensa especial"], ["spe", "Velocidad"],
] as const;
export type PokemonStats = Record<(typeof STAT_LABELS)[number][0], number | null>;
export type PokemonView = Mon & {
  types: readonly string[] | null; ability: string | null; moves: readonly string[] | null;
  gender: string | null; stats: PokemonStats;
};

// Modelo visual, no contrato nuevo del lector/API. No hay fuente avanzada fiable todavía.
export function pokemonDetails(mon: Mon): PokemonView {
  return {
    ...mon,
    types: null,
    ability: null,
    moves: null,
    gender: null,
    stats: { hp: null, atk: null, def: null, spa: null, spd: null, spe: null },
  };
}

function fingerprint(party: Mon[]): string {
  return JSON.stringify(party.map((mon) => [mon.slot, mon.pid ?? null, mon.nickname, mon.species, mon.speciesName, mon.level, mon.down ?? null]));
}

export function selectPokemon(team: Team, mon: Mon) {
  const party = currentParty(team);
  return {
    ownerId: team.id, ownerName: team.nick,
    pid: mon.pid && party.filter((entry) => entry.pid === mon.pid).length === 1 ? mon.pid : null,
    mon: { ...mon }, observation: partyObservation(team),
    partyFingerprint: fingerprint(party),
    saveName: team.saveName, romName: team.romName, savedAt: team.savedAt,
  };
}
export type PokemonSelection = ReturnType<typeof selectPokemon>;

export function samePokemon(a: PokemonSelection, b: PokemonSelection): boolean {
  if (a.ownerId !== b.ownerId || a.saveName !== b.saveName || a.romName !== b.romName) return false;
  if (a.pid && b.pid) return a.pid === b.pid;
  return !a.pid && !b.pid && a.partyFingerprint === b.partyFingerprint && a.mon.slot === b.mon.slot;
}

export function formatPokemonDate(value: string | null): string {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString("es") : "No disponible";
}

export function statComparison(a: number | null | undefined, b: number | null | undefined) {
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return null;
  const scale = Math.max(a, b, 1);
  return { difference: b - a, aPercent: a / scale * 100, bPercent: b / scale * 100 };
}

export function resolvePokemon(selection: PokemonSelection, team: Team | undefined) {
  const snapshot = (message: string, available = false) => ({
    mon: selection.mon, observation: selection.observation, current: false, available, message,
  });
  if (!team || team.id !== selection.ownerId) return snapshot("El equipo seleccionado ya no está disponible. Se muestra la instantánea inicial.");
  const rollback = team.savedAt && selection.savedAt && Date.parse(team.savedAt) < Date.parse(selection.savedAt);
  if (team.saveName !== selection.saveName || team.romName !== selection.romName || rollback) {
    return snapshot("El guardado o la ROM cambió. Vuelve a seleccionar el Pokémon; estos son los datos de la selección inicial.");
  }
  const party = currentParty(team);
  if (!selection.pid) {
    return fingerprint(party) === selection.partyFingerprint
      ? snapshot("Esta ficha muestra una instantánea. No se puede seguir automáticamente a este individuo sin una identificación segura.", true)
      : snapshot("El equipo cambió y no se puede identificar este Pokémon con seguridad. Vuelve a seleccionarlo; se muestra la instantánea inicial.");
  }
  const matches = party.filter((mon) => mon.pid === selection.pid);
  if (!matches.length) return snapshot("Este Pokémon dejó de estar visible en el equipo. Se muestra la instantánea de la selección inicial.");
  if (matches.length !== 1) return snapshot("No se puede identificar este Pokémon con seguridad. Vuelve a seleccionarlo; se muestra la instantánea inicial.");
  return { mon: matches[0], observation: partyObservation(team), current: true, available: true, message: null };
}
