"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { api, type Me } from "./api";
import Auth from "./auth";
import { CharacterSetup, tint } from "./character";
import { trainerSrc } from "@/lib/character";
import { pollVisible } from "./refresh";
import { StateMessage } from "./ui";

// Cabecera común y sesión: muestra el formulario de entrada si no hay sesión.
export default function Shell({ children, wide = false }: { children: (me: Me, reload: () => void) => ReactNode; wide?: boolean }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [navOpen, setNavOpen] = useState(false);
  const navId = useId();
  const contentId = useId();
  const menu = useRef<HTMLButtonElement>(null);
  const load = useCallback(() => api<Me>("/api/me").then(setMe).catch(() => setMe(null)), []);
  useEffect(() => { load(); }, [load]);

  // Latido cada minuto mientras la pestaña está visible: así los demás ven quién está en línea.
  const signedIn = Boolean(me);
  useEffect(() => {
    if (!signedIn) return;
    return pollVisible(() => api("/api/players", { method: "POST" }), 60_000);
  }, [signedIn]);

  return (
    <main className={`shell${wide ? " wide" : ""}`}>
      <a className="skip-link" href={`#${contentId}`}>Saltar al contenido</a>
      <header className="top" onKeyDown={(event) => {
        if (event.key === "Escape" && navOpen) {
          setNavOpen(false);
          menu.current?.focus();
        }
      }}>
        <Link className="brand" href="/" aria-label="PokeLector · Inicio"><Image src="/faro.png" alt="" width={34} height={34} unoptimized /><span>Creador de Nuzlocke Pokémon</span></Link>
        {me && (
          <>
          <button className="nav-toggle" type="button" ref={menu} aria-expanded={navOpen} aria-controls={navId}
            onClick={() => setNavOpen((open) => !open)}>{navOpen ? "Cerrar menú" : "Menú"}</button>
          <nav id={navId} className={`top-nav${navOpen ? " open" : ""}`} aria-label="Navegación principal" onClick={() => setNavOpen(false)}>
            <Link className="me-chip" href="/" style={tint(me.user.color)}>
              {trainerSrc(me.user.trainer) && <Image src={trainerSrc(me.user.trainer)!} alt="" width={28} height={28} unoptimized />}
              <span>{me.user.nick}</span>
            </Link>
            <Link href="/exportar">Exportar equipo</Link>
            {me.user.isAdmin && <Link href="/admin">Administración</Link>}
            <button className="link" onClick={() => api("/api/auth/logout", { method: "POST" }).then(() => setMe(null))}>Salir</button>
          </nav>
          </>
        )}
      </header>
      <div className="shell-content" id={contentId} tabIndex={-1}>
      {me === undefined ? <StateMessage state="loading">Cargando…</StateMessage>
        : !me ? <Auth onDone={load} />
        : !me.user.trainer ? <CharacterSetup user={me.user} onDone={load} />
        : children(me, load)}
      </div>
    </main>
  );
}
