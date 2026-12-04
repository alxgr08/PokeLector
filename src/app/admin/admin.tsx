"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ago, monName, type Death } from "../api";

type Player = { id: number; nick: string; isAdmin: boolean; createdAt: string; deaths: number; lastSeen: string | null };

export default function Admin() {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [deaths, setDeaths] = useState<Death[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() =>
    Promise.all([api<{ users: Player[] }>("/api/admin"), api<{ deaths: Death[] }>("/api/deaths")])
      .then(([a, d]) => { setPlayers(a.users); setDeaths(d.deaths); })
      .catch((e: Error) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function removePlayer(player: Player) {
    if (!confirm(`¿Borrar a ${player.nick} y todas sus muertes?`)) return;
    await api(`/api/admin/users/${player.id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  }

  async function remove(id: number) {
    if (!confirm("¿Borrar esta muerte?")) return;
    await api(`/api/admin/deaths/${id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  }

  return (
    <main className="shell">
      <header className="top"><Link className="brand" href="/"><Image src="/faro.png" alt="" width={34} height={34} unoptimized /><span>Creador de Nuzlocke Pokémon</span></Link><span className="muted">Administración</span></header>
      {error && <p className="error">{error}</p>}
      {players && (
        <section className="card">
          <h2>Jugadores</h2>
          <table>
            <thead><tr><th>Nick</th><th>Muertes</th><th>PokeLector</th><th>Alta</th><th></th></tr></thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id}>
                  <td>{p.nick}{p.isAdmin && <span className="pill on">admin</span>}</td>
                  <td>{p.deaths}</td>
                  <td>{p.lastSeen ? ago(p.lastSeen) : "sin vincular"}</td>
                  <td>{new Date(p.createdAt).toLocaleDateString("es")}</td>
                  <td>{!p.isAdmin && <button className="danger" onClick={() => removePlayer(p)}>Borrar</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {players && (
        <section className="card">
          <h2>Muertes</h2>
          <table>
            <thead><tr><th>Jugador</th><th>Pokémon</th><th>Hora</th><th></th></tr></thead>
            <tbody>
              {deaths.map((d) => (
                <tr key={d.id}>
                  <td>{d.player}</td>
                  <td>{monName(d)} <small className="muted">Nv {d.level}</small></td>
                  <td>{new Date(d.diedAt).toLocaleString("es")}</td>
                  <td><button className="danger" onClick={() => remove(d.id)}>Borrar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
