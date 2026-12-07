"use client";

import Image from "next/image";
import { useState } from "react";
import { spriteSlug, type Mon } from "./api";

// Sprite 2D de la especie; si no existe, una silueta neutra.
export function Sprite({ name, kind, size }: { name: string | null; kind: "bw" | "icons"; size: number }) {
  const slug = spriteSlug(name);
  const [failed, setFailed] = useState<string | null>(null);
  const width = kind === "icons" ? Math.round(size * 4 / 3) : size;
  if (!slug || failed === slug) return <span className={`sprite missing ${kind}`} style={{ width, height: size }} aria-hidden />;
  return (
    <Image className={`sprite ${kind}`} src={`/pokemon/${kind}/${slug}.png`} alt={name ?? ""} width={width} height={size}
      unoptimized onError={() => setFailed(slug)} />
  );
}

export function monLabel(m: Mon) {
  const species = m.speciesName ?? `#${m.species}`;
  return { title: m.nickname && m.nickname.toLowerCase() !== species.toLowerCase() ? m.nickname : species, species };
}

export function Party({ party, onSelect }: { party: Mon[]; onSelect?: (mon: Mon) => void }) {
  if (party.length === 0) return <p className="muted">Sin Pokémon en el equipo.</p>;
  return (
    <ul className="party">
      {party.map((m) => {
        const { title, species } = monLabel(m);
        const content = <>
          <Sprite name={m.speciesName} kind="bw" size={72} />
          <b>{title}</b>
          <small>{title !== species ? `${species} · ` : ""}Nv {m.level}</small>
          {m.down && <span className="tag">Debilitado</span>}
        </>;
        const key = m.pid && party.filter((entry) => entry.pid === m.pid).length === 1 ? `pid:${m.pid}` : `slot:${m.slot}`;
        return (
          <li key={key} className={m.down ? "down" : ""}>
            {onSelect ? <button className="party-mon" type="button" aria-haspopup="dialog" aria-label={`Ver ficha de ${title}, posición ${m.slot}`}
              onClick={(event) => { event.currentTarget.focus({ preventScroll: true }); onSelect(m); }}>{content}</button> : content}
          </li>
        );
      })}
    </ul>
  );
}
