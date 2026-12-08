"use client";

import { useState } from "react";
import { StateMessage } from "./ui";

// Modelo visual propuesto: debe recibir solo datos cuya exposición autorice el servidor.
// No amplía User/Me ni constituye un contrato HTTP o una barrera de privacidad.
export type SocialProfileData = {
  bio: string | null; lookingForGroup: boolean | null;
  discord: { visibility: "hidden" } | { visibility: "shared"; username: string | null; source: "manual" | "oauth"; status: "linked" | "unlinked" | "error" };
};

export function SocialProfile({ profile }: { profile: SocialProfileData | null }) {
  const [copy, setCopy] = useState<{ username: string; ok: boolean } | null>(null);
  const contact = profile?.discord.visibility === "shared" ? profile.discord : null;
  const username = contact?.status === "error" || (contact?.source === "oauth" && contact.status !== "linked") ? null : contact?.username;
  async function copyUsername(value: string) {
    try { await navigator.clipboard.writeText(value); setCopy({ username: value, ok: true }); }
    catch { setCopy({ username: value, ok: false }); }
  }
  if (!profile) return <StateMessage state="empty">El perfil social y la vinculación con Discord todavía no están disponibles.</StateMessage>;
  return <div className="social-profile">
    <p className="social-bio">{profile.bio ?? "Biografía no disponible."}</p>
    <p>{profile.lookingForGroup === null ? "Estado de búsqueda no disponible." : profile.lookingForGroup ? "Buscando grupo" : "No está buscando grupo"}</p>
    <h3>Discord</h3>
    {!contact ? <p className="muted">Contacto no compartido.</p> : <>
      <p className="muted" role={contact.status === "error" ? "alert" : undefined}>{contact.source === "manual" ? "Usuario escrito manualmente · No verificado" : contact.status === "linked" ? "Cuenta vinculada" : contact.status === "error" ? "No se pudo comprobar la vinculación." : "Cuenta no vinculada"}</p>
      {contact.status === "error" && contact.source === "manual" && <p className="error" role="alert">No se pudo comprobar el contacto.</p>}
      {username ? <div className="row"><span>{username}</span><button type="button" className="link" onClick={() => { void copyUsername(username); }}>Copiar usuario Discord</button></div>
        : <p className="muted">Usuario Discord no disponible.</p>}
      {username && copy?.username === username && <p role={copy.ok ? "status" : "alert"} className={copy.ok ? "ok-text" : "error"}>{copy.ok ? "Usuario copiado." : "No se pudo copiar. Selecciona el texto para copiarlo manualmente."}</p>}
    </>}
  </div>;
}
