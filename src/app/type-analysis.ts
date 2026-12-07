// Sin matriz estándar implícita. El llamador debe aportar reglas verificadas de la ROM.
export type TypeChart = Readonly<Record<string, Readonly<Record<string, number>>>>;
export type DefenseMember = { id: string; types: readonly string[] | null };

function validTypes(types: readonly string[] | null): types is readonly string[] {
  return Boolean(types && types.length >= 1 && types.length <= 2 && new Set(types).size === types.length && types.every((type) => type.length > 0));
}

export function effectiveness(chart: TypeChart | null, attack: string, defense: readonly string[] | null): number | null {
  if (!chart || !validTypes(defense)) return null;
  let result = 1;
  for (const type of defense) {
    const factor = chart[attack]?.[type];
    if (typeof factor !== "number" || !Number.isFinite(factor) || factor < 0) return null;
    result *= factor;
  }
  return Number.isFinite(result) ? result : null;
}

export function analyzeDefense(members: readonly DefenseMember[], chart: TypeChart | null) {
  const rows = Object.keys(chart ?? {}).map((attack) => {
    const row = { attack, weak: [] as string[], resistant: [] as string[], immune: [] as string[], neutral: [] as string[], unknown: [] as string[] };
    for (const member of members) {
      const factor = effectiveness(chart, attack, member.types);
      const category = factor === null ? "unknown" : factor === 0 ? "immune" : factor < 1 ? "resistant" : factor > 1 ? "weak" : "neutral";
      row[category].push(member.id);
    }
    return row;
  });
  return {
    total: members.length,
    typed: members.filter((member) => validTypes(member.types)).length,
    analyzed: rows.length ? members.filter((member) => rows.every((row) => !row.unknown.includes(member.id))).length : 0,
    rows,
  };
}
