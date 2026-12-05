"use client";

import { TrainerCard } from "../../character";
import type { Detail } from "./locke";

// Votación para finalizar y anuncio del ganador, visible en todas las pestañas.
export function Finish({ detail, meId, act }: { detail: Detail; meId: number; act: (a: string, e?: Record<string, unknown>, c?: string) => Promise<void> }) {
  const { locke, members, votes, role } = detail;

  if (locke.status === "finished") {
    const winners = members.filter((m) => locke.winners.includes(m.id));
    return (
      <section className="card finish done">
        <h2>🏆 {winners.length > 1 ? "Ganadores" : "Ganador"} del Nuzlocke</h2>
        <div className="winners">
          {winners.map((w) => <TrainerCard key={w.id} nick={w.nick} trainer={w.trainer} color={w.color} size="sm" full />)}
        </div>
        <p className="muted small-text">{winners.length ? "Gana quien terminó con más puntos en la clasificación y se lleva una versión campeón a elegir." : "El ganador ya no está en el Nuzlocke."}</p>
      </section>
    );
  }
  if (locke.status !== "closed" || !locke.finishRequestedAt) return null;

  const voted = new Set(votes.filter((v) => v.vote).map((v) => v.userId));
  return (
    <section className="card finish">
      <div className="row">
        <h2>Votación para finalizar</h2>
        {role === "owner" && <button className="link" onClick={() => act("finish_cancel")}>Cancelar votación</button>}
      </div>
      <p className="muted">El creador propone terminar el Nuzlocke. Si todos votan que sí, termina y gana quien tenga más puntos. Basta un «no» para seguir jugando.</p>
      <ul className="votes">
        {members.map((m) => <li key={m.id} className={voted.has(m.id) ? "yes" : ""}>{voted.has(m.id) ? "✓" : "…"} {m.nick}</li>)}
      </ul>
      {!voted.has(meId) && (
        <div className="setup-actions start">
          <button className="primary small" onClick={() => act("finish_vote", { yes: true }, "¿Votar que sí? Cuando todos voten, el Nuzlocke termina y ya no cuenta nada más.")}>Sí, finalizar</button>
          <button className="danger" onClick={() => act("finish_vote", { yes: false })}>No, seguir jugando</button>
        </div>
      )}
    </section>
  );
}
