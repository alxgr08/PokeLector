"use client";

import { useState } from "react";
import { SocialProfile, type SocialProfileData } from "../../social-profile";

export function SocialPreview({ profiles }: { profiles: Record<string, SocialProfileData | null> }) {
  const [scenario, setScenario] = useState("draft");
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [shared, setShared] = useState(false);
  const [looking, setLooking] = useState(false);
  const profile: SocialProfileData | null = scenario === "draft" ? {
    bio: bio || null, lookingForGroup: looking,
    discord: shared ? { visibility: "shared", username: username || null, source: "manual", status: "unlinked" } : { visibility: "hidden" },
  } : profiles[scenario] ?? null;
  return <main className="shell social-preview">
    <section className="hero"><h1>Perfil social · vista de desarrollo</h1>
      <p className="banner">Datos ficticios. No guarda cambios ni vincula cuentas Discord. Los cambios temporales se pierden al recargar.</p>
      <label>Escenario<select value={scenario} onChange={(event) => setScenario(event.target.value)}>
        <option value="draft">Borrador manual sin guardar</option><option value="unavailable">Sin fuente de perfil</option>
        <option value="unlinked">No vinculado (prueba)</option><option value="linked">Vinculado (prueba)</option><option value="error">Error de vinculación (prueba)</option>
      </select></label>
    </section>
    {scenario === "draft" && <section className="card social-draft"><h2>Borrador de prueba</h2>
      <label>Biografía corta<textarea maxLength={160} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
      <label>Usuario Discord opcional<input maxLength={80} value={username} onChange={(event) => setUsername(event.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} />Compartir contacto en esta vista previa</label>
      <label className="check"><input type="checkbox" checked={looking} onChange={(event) => setLooking(event.target.checked)} />Buscando grupo</label>
      <p className="muted small-text">No se comprueba la existencia del usuario. La visibilidad real deberá aplicarse desde el servidor.</p>
    </section>}
    <section className="card"><h2>Vista previa</h2><SocialProfile key={scenario} profile={profile} /></section>
  </main>;
}
