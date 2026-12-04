"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { COLORS, TRAINERS, colorHex, isTrainer, trainerSrc, type ColorKey } from "@/lib/character";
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

// Tarjeta del jugador: su entrenador sobre el color que eligió.
export function TrainerCard({ nick, trainer, color, size = "md", children }: {
  nick: string; trainer: string | null; color: string | null; size?: "xs" | "sm" | "md" | "lg"; children?: ReactNode;
}) {
  const src = trainerSrc(trainer);
  return (
    <div className={`trainer-card ${size}`} style={tint(color)}>
      <div className="trainer-art">
        {src ? <Image src={src} alt="" fill sizes="240px" unoptimized /> : <span className="trainer-empty">?</span>}
      </div>
      <div className="trainer-label"><b>{nick}</b>{children}</div>
    </div>
  );
}

// Entrenadores (hombre o mujer) y paleta de colores, con vista previa de la tarjeta.
export function CharacterPicker({ nick, value, onChange }: { nick: string; value: Character; onChange: (value: Character) => void }) {
  const [gender, setGender] = useState<keyof typeof TRAINERS>(value.trainer.startsWith("m") ? "mujer" : "hombre");
  return (
    <div className="picker">
      <TrainerCard nick={nick || "Tu nick"} trainer={value.trainer} color={value.color} size="lg" />
      <div className="picker-options">
        <div className="tabs">
          {(["hombre", "mujer"] as const).map((g) => (
            <button key={g} type="button" className={gender === g ? "active" : ""}
              onClick={() => { setGender(g); onChange({ ...value, trainer: TRAINERS[g][0] }); }}>
              {g === "hombre" ? "Hombre" : "Mujer"}
            </button>
          ))}
        </div>
        <div className="trainer-grid" role="radiogroup" aria-label="Entrenador">
          {TRAINERS[gender].map((t) => (
            <button key={t} type="button" role="radio" aria-checked={value.trainer === t} aria-label={`Entrenador ${t}`}
              className={value.trainer === t ? "chosen" : ""} style={tint(value.color)} onClick={() => onChange({ ...value, trainer: t })}>
              <Image src={trainerSrc(t)!} alt="" fill sizes="80px" unoptimized />
            </button>
          ))}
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
export function CharacterSetup({ user, onDone, onCancel }: { user: User; onDone: () => void; onCancel?: () => void }) {
  const [value, setValue] = useState(() => initialCharacter(user));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true); setError("");
    try {
      await api("/api/me", { method: "PATCH", body: JSON.stringify(value) });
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
      <CharacterPicker nick={user.nick} value={value} onChange={setValue} />
      {error && <p className="error">{error}</p>}
      <div className="setup-actions">
        {onCancel && <button className="link" type="button" onClick={onCancel}>Cancelar</button>}
        <button className="primary" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar personaje"}</button>
      </div>
    </section>
  );
}
