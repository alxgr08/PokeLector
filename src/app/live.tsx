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
    let controller: AbortController | null = null;
    let generation = 0;
    let connecting = false;
    let closed = false;
    let live = false;

    function schedule(delay: number) {
      clearTimeout(timer);
      if (closed || (!source && document.visibilityState !== "visible")) return;
      timer = setTimeout(connect, delay);
    }

    async function connect() {
      if (closed) return;
      clearTimeout(timer);
      controller?.abort();
      controller = new AbortController();
      source?.close();
      source = null;
      live = false;
      connecting = true;
      const attempt = ++generation;
      try {
        const rt = await api<{ enabled: boolean; channel?: string; token?: string; expires?: number }>(`/api/realtime?locke=${lockeId}`, { signal: controller.signal });
        if (closed || attempt !== generation) return;
        if (!rt.enabled || !rt.token) { setMode("manual"); return; }
        const current = new EventSource(`${REALTIME_SSE}?v=1.2&channels=${encodeURIComponent(rt.channel!)}&accessToken=${encodeURIComponent(rt.token)}`);
        source = current;
        const active = () => !closed && attempt === generation && source === current;
        current.onopen = () => {
          if (!active()) return;
          live = true;
          setMode("live");
          // Reconciliar también tras renovación y primera conexión: SSE no garantiza replay.
          handlers.current.onReconnect();
        };
        current.onmessage = (event) => {
          if (!active()) return;
          try {
            const envelope = JSON.parse(event.data);
            const data = typeof envelope.data === "string" ? JSON.parse(envelope.data) : envelope.data;
            if (envelope.name) handlers.current.onMessage(envelope.name, data);
          } catch { /* mensaje ajeno */ }
        };
        current.onerror = () => {
          if (!active()) return;
          live = false;
          setMode("offline");
          current.close();
          source = null;
          schedule(10000);
        };
        schedule(Math.max(60000, (rt.expires ?? Date.now() + 3600000) - Date.now() - 120000));
      } catch {
        if (closed || attempt !== generation) return;
        setMode("offline");
        schedule(30000);
      } finally {
        if (attempt === generation) connecting = false;
      }
    }

    connect();
    const wake = () => {
      if (document.visibilityState !== "visible") {
        if (!source) clearTimeout(timer);
        return;
      }
      handlers.current.onReconnect();
      if (!live && !connecting) void connect();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      closed = true;
      generation++;
      clearTimeout(timer);
      controller?.abort();
      source?.close();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [lockeId]);

  return mode;
}

export function LivePill({ mode }: { mode: LiveMode }) {
  const [kind, label] = { connecting: ["", "Conectando…"], live: ["on", "● En vivo"], manual: ["off", "Se actualiza al abrir"], offline: ["off", "Sin conexión"] }[mode];
  return <span className={`pill ${kind}`}>{label}</span>;
}
