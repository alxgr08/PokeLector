"use client";

import Image from "next/image";
import { useState } from "react";
import { api } from "./api";
import { CharacterPicker, initialCharacter } from "./character";

export default function Auth({ onDone }: { onDone: () => void }) {
  // La primera vez en este navegador se abre directamente «Crear cuenta».
  const [mode, setMode] = useState<"login" | "register">(() => (localStorage.getItem("cq_known") ? "login" : "register"));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nick, setNick] = useState("");
  const [character, setCharacter] = useState(initialCharacter);

  async function submit(form: FormData) {
    setBusy(true); setError("");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ nick: form.get("nick"), password: form.get("password"), ...(mode === "register" ? character : {}) }) });
      localStorage.setItem("cq_known", "1");
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`card auth ${mode === "register" ? "wide" : ""}`}>
      <Image className="auth-logo" src="/faro.png" alt="" width={120} height={120} unoptimized priority />
      <h1>Creador de Nuzlocke <span className="accent">Pokémon</span></h1>
      <p className="muted">{mode === "login" ? "Entra con tu nick o crea uno nuevo. Es la misma cuenta que usas en PokeLector." : "Crea tu personaje: elige tu entrenador, tu nick, tu contraseña y tu color."}</p>
      <div className="tabs">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Entrar</button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Crear cuenta</button>
      </div>
      <form action={submit}>
        {mode === "register" && <CharacterPicker nick={nick} value={character} onChange={setCharacter} />}
        <label>Nick<input name="nick" required minLength={3} maxLength={16} pattern="[A-Za-z0-9_]+" autoComplete="username" value={nick} onChange={(e) => setNick(e.target.value)} /></label>
        <label>Contraseña<input name="password" type="password" required minLength={4} maxLength={64} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Entrar" : "Crear cuenta"}</button>
      </form>
    </section>
  );
}
