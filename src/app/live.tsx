"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "./api";

const REALTIME_SSE = "https://main.realtime.ably.net/sse";
export type LiveMode = "connecting" | "live" | "manual" | "offline";

// Escucha el canal del Nuzlocke por SSE (muertes y equipos). Renueva el token y se reconecta solo.
export function useLockeChannel(lockeId: number, onMessage: (name: string, data: unknown) => void, onReconnect: () => void): LiveMode {
  const [mode, setMode] = useState<LiveMode>("connecting");
  const handlers = useRef({ onMessage, onReconnect });
  useEffect(() => { handlers.current = { onMessage, onReconnect }; });

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let dropped = false;
    let live = false;

    async function connect() {
      source?.close();
      if (closed) return;
      try {
        const rt = await api<{ enabled: boolean; channel?: string; token?: string; expires?: number }>(`/api/realtime?locke=${lockeId}`);
        if (!rt.enabled || !rt.token) { setMode("manual"); return; }
        source = new EventSource(`${REALTIME_SSE}?v=1.2&channels=${encodeURIComponent(rt.channel!)}&accessToken=${encodeURIComponent(rt.token)}`);
        source.onopen = () => { live = true; setMode("live"); if (dropped) { dropped = false; handlers.current.onReconnect(); } };
        source.onmessage = (event) => {
          try {
            const envelope = JSON.parse(event.data);
            const data = typeof envelope.data === "string" ? JSON.parse(envelope.data) : envelope.data;
            if (envelope.name) handlers.current.onMessage(envelope.name, data);
          } catch { /* mensaje ajeno */ }
        };
        source.onerror = () => {
          live = false; dropped = true; setMode("offline"); source?.close();
          timer = setTimeout(connect, 10000);
        };
        timer = setTimeout(connect, Math.max(60000, (rt.expires ?? Date.now() + 3600000) - Date.now() - 120000));
      } catch {
        setMode("offline");
        timer = setTimeout(connect, 30000);
      }
    }

    connect();
    const wake = () => { if (document.visibilityState === "visible" && !live) handlers.current.onReconnect(); };
    document.addEventListener("visibilitychange", wake);
    return () => { closed = true; clearTimeout(timer); source?.close(); document.removeEventListener("visibilitychange", wake); };
  }, [lockeId]);

  return mode;
}

export function LivePill({ mode }: { mode: LiveMode }) {
  const [kind, label] = { connecting: ["", "Conectando…"], live: ["on", "● En vivo"], manual: ["off", "Se actualiza al abrir"], offline: ["off", "Sin conexión"] }[mode];
  return <span className={`pill ${kind}`}>{label}</span>;
}
