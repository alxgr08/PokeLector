"use client";

import Image from "next/image";
import { useState } from "react";
import { api } from "./api";

export default function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(form: FormData) {
    setBusy(true); setError("");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ nick: form.get("nick"), password: form.get("password") }) });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth">
      <Image className="auth-logo" src="/faro.png" alt="" width={120} height={120} unoptimized priority />
      <h1>Creador de Nuzlocke <span className="accent">Pokémon</span></h1>
      <p className="muted">Entra con tu nick o crea uno nuevo. Es la misma cuenta que usas en PokeLector.</p>
      <div className="tabs">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Entrar</button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Crear cuenta</button>
      </div>
      <form action={submit}>
        <label>Nick<input name="nick" required minLength={3} maxLength={16} pattern="[A-Za-z0-9_]+" autoComplete="username" /></label>
        <label>Contraseña<input name="password" type="password" required minLength={4} maxLength={64} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Entrar" : "Crear cuenta"}</button>
      </form>
    </section>
  );
}
