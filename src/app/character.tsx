"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { COLORS, TRAINERS, championsFor, colorHex, genderOf, isChampion, isTrainer, trainerName, trainerSrc, type ColorKey, type Gender } from "@/lib/character";
import { api, type User } from "./api";

export type Character = { trainer: string; color: ColorKey };

const COLOR_NAMES: Record<ColorKey, string> = {
  rojo: "Rojo", naranja: "Naranja", amarillo: "Amarillo", verde: "Verde", celeste: "Celeste",
  azul: "Azul", morado: "Morado", rosa: "Rosa", cafe: "Café", gris: "Gris",
};

// Variable CSS con el color del jugador: la usan su tarjeta y su perfil.
export function tint(color: string | null | undefined): CSSProperties {
  return { "--tint": colorHex(color) } as CSSProperties;
}

// Tarjeta del jugador: su entrenador sobre el color que eligió. Por defecto se ve de medio cuerpo; full muestra el cuerpo entero.
export function TrainerCard({ nick, trainer, color, size = "md", full = false, children }: {
  nick: string; trainer: string | null; color: string | null; size?: "xs" | "sm" | "md" | "lg"; full?: boolean; children?: ReactNode;
}) {
  const src = trainerSrc(trainer);
  return (
    <div className={`trainer-card ${size}${full ? " full" : ""}`} style={tint(color)}>
      <div className="trainer-art">
        {src ? <Image src={src} alt="" fill sizes="240px" unoptimized /> : <span className="trainer-empty">?</span>}
      </div>
      <div className="trainer-label"><b>{nick}</b>{children}</div>
    </div>
  );
}

type Tab = Gender | "campeon";
export type Champions = { owned: string[]; available: number };
const NONE: Champions = { owned: [], available: 0 };

// Protagonistas (hombre o mujer), versiones campeón si están desbloqueadas y paleta de colores.
export function CharacterPicker({ nick, value, onChange, champions = NONE }: {
  nick: string; value: Character; onChange: (value: Character) => void; champions?: Champions;
}) {
  const canClaim = champions.available > 0;
  const [tab, setTab] = useState<Tab>(isChampion(value.trainer) ? "campeon" : genderOf(value.trainer));
  const options = tab === "campeon" ? [...championsFor("hombre"), ...championsFor("mujer")] : TRAINERS[tab];
  return (
    <div className="picker">
      <TrainerCard nick={nick || "Tu nick"} trainer={value.trainer} color={value.color} size="lg">
        <small>{trainerName(value.trainer)}</small>
      </TrainerCard>
      <div className="picker-options">
        <div className="tabs">
          {(["hombre", "mujer"] as const).map((g) => (
            <button key={g} type="button" className={tab === g ? "active" : ""} onClick={() => setTab(g)}>{g === "hombre" ? "Hombre" : "Mujer"}</button>
          ))}
          <button type="button" className={tab === "campeon" ? "active" : ""} onClick={() => setTab("campeon")}>
            {canClaim || champions.owned.length ? "★ Campeón" : "🔒 Campeón"}
          </button>
        </div>
        {tab === "campeon" && (
          <p className="muted small-text picker-note">
            {canClaim
              ? `★ Ganaste un Nuzlocke: elige ${champions.available === 1 ? "una versión campeón" : `${champions.available} versiones campeón`}. Será tuya para siempre.`
              : champions.owned.length
                ? "Puedes usar tus versiones campeón. Gana otro Nuzlocke para conseguir una más."
                : "🔒 Gana un Nuzlocke para elegir una de estas versiones campeón. Cada Nuzlocke ganado da una."}
          </p>
        )}
        <div className="trainer-grid" role="radiogroup" aria-label="Entrenador">
          {options.map((t) => {
            const locked = isChampion(t) && !champions.owned.includes(t) && !canClaim;
            return (
              <button key={t} type="button" role="radio" aria-checked={value.trainer === t} aria-disabled={locked}
                aria-label={locked ? `${trainerName(t)} (bloqueado)` : trainerName(t)} title={locked ? `${trainerName(t)} · gana un Nuzlocke para conseguirlo` : trainerName(t)}
                className={`${value.trainer === t ? "chosen" : ""}${locked ? " locked" : ""}`} style={tint(value.color)}
                onClick={() => { if (!locked) onChange({ ...value, trainer: t }); }}>
                <Image src={trainerSrc(t)!} alt="" fill sizes="90px" unoptimized />
                {locked && <span className="lock" aria-hidden>🔒</span>}
              </button>
            );
          })}
        </div>
        <div className="palette" role="radiogroup" aria-label="Color">
          {(Object.keys(COLORS) as ColorKey[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={value.color === c} title={COLOR_NAMES[c]} aria-label={COLOR_NAMES[c]}
              className={value.color === c ? "chosen" : ""} style={{ background: COLORS[c] }} onClick={() => onChange({ ...value, color: c })} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function initialCharacter(user?: Pick<User, "trainer" | "color">): Character {
  return {
    trainer: isTrainer(user?.trainer) ? user.trainer : TRAINERS.hombre[0],
    color: user?.color && Object.hasOwn(COLORS, user.color) ? (user.color as ColorKey) : "azul",
  };
}

// Crear o cambiar el personaje de una cuenta que ya existe.
export function CharacterSetup({ user, champions = NONE, onDone, onCancel }: { user: User; champions?: Champions; onDone: () => void; onCancel?: () => void }) {
  const [value, setValue] = useState(() => initialCharacter(user));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const claim = isChampion(value.trainer) && !champions.owned.includes(value.trainer);
    if (claim && !confirm(`¿Quedarte con ${trainerName(value.trainer)}? Gastas tu premio de Nuzlocke ganado: es una sola versión campeón por Nuzlocke y no se puede cambiar por otra.`)) return;
    setBusy(true); setError("");
    try {
      await api("/api/me", { method: "PATCH", body: JSON.stringify({ ...value, claim }) });
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="card character-setup">
      <h2>{user.trainer ? "Editar personaje" : "Crea tu personaje"}</h2>
      {!user.trainer && <p className="muted">Elige tu entrenador y tu color. Así te verán los demás jugadores en cada Nuzlocke.</p>}
      <CharacterPicker nick={user.nick} value={value} onChange={setValue} champions={champions} />
      {error && <p className="error">{error}</p>}
      <div className="setup-actions">
        {onCancel && <button className="link" type="button" onClick={onCancel}>Cancelar</button>}
        <button className="primary" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar personaje"}</button>
      </div>
    </section>
  );
}
