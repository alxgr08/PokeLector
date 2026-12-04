"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, type Me } from "./api";
import Auth from "./auth";
import { CharacterSetup, tint } from "./character";
import { trainerSrc } from "@/lib/character";

// Cabecera común y sesión: muestra el formulario de entrada si no hay sesión.
export default function Shell({ children }: { children: (me: Me, reload: () => void) => ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const load = useCallback(() => api<Me>("/api/me").then(setMe).catch(() => setMe(null)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <main className="shell">
      <header className="top">
        <Link className="brand" href="/"><Image src="/faro.png" alt="" width={34} height={34} unoptimized /><span>Creador de Nuzlocke Pokémon</span></Link>
        {me && (
          <nav>
            <Link className="me-chip" href="/" style={tint(me.user.color)}>
              {trainerSrc(me.user.trainer) && <Image src={trainerSrc(me.user.trainer)!} alt="" width={28} height={28} unoptimized />}
              <span>{me.user.nick}</span>
            </Link>
            <Link href="/exportar">Exportar equipo</Link>
            {me.user.isAdmin && <Link href="/admin">Administración</Link>}
            <button className="link" onClick={() => api("/api/auth/logout", { method: "POST" }).then(() => setMe(null))}>Salir</button>
          </nav>
        )}
      </header>
      {me === undefined ? <p className="muted">Cargando…</p>
        : !me ? <Auth onDone={load} />
        : !me.user.trainer ? <CharacterSetup user={me.user} onDone={load} />
        : children(me, load)}
    </main>
  );
}
