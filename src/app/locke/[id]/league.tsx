"use client";

import { useState } from "react";
import { DEATH_POINTS, GYMS, LEAGUE, PENALTIES, TOURNAMENTS, milestoneLabel, placePoints, roman, semifinals, tournamentMilestone } from "@/lib/quadra";
import { monName } from "../../api";
import { TrainerCard, tint } from "../../character";
import { Sprite } from "../../party";
import { ScrollRegion } from "../../ui";

export type Player = {
  id: number; nick: string; trainer: string | null; color: string | null; seat: number | null;
  medals: number; deaths: number; lives: number; maxLives: number; livesBonus: number; livesRemoved: number;
  progression: number; pvp: number; achievementPoints: number; penaltyPoints: number; total: number;
  status: "activo" | "eliminado" | "descalificado"; position: number | null; tournamentsWon: number;
  progress: { milestone: string; clean: boolean; source: string; at: string }[];
  achievements: { code: string; auto: boolean; id: number | null }[];
  penalties: { id: number; code: string; name: string; points: number; note: string | null; at: string }[];
  cemetery: { id: number; nickname: string; speciesName: string | null; species: number; level: number; at: string; revoked: boolean; repeat: boolean }[];
};
export type Standings = {
  rules: { lives: number; mode: "serio" | "flexible"; started: boolean; finished: boolean; winners: number[] };
  players: Player[];
  matches: { tournament: number; match: string; winner_id: number; loser_id: number }[];
  places: { tournament: number; user_id: number; place: number }[];
  achievementsList: { code: string; name: string; requirement: string; points: number; auto: boolean }[];
};
type Act = (action: string, extra?: Record<string, unknown>, confirmText?: string) => Promise<void>;

const STATUS = { activo: "Activo", eliminado: "Eliminado", descalificado: "Descalificado" };
const date = (iso: string) => new Date(iso).toLocaleString("es", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Lives({ player }: { player: Player }) {
  const pct = player.maxLives ? (player.lives / player.maxLives) * 100 : 0;
  return (
    <span className="lives" title={`${player.lives} de ${player.maxLives} vidas`}>
      <span className="lives-bar"><span style={{ width: `${pct}%` }} className={pct <= 25 ? "low" : ""} /></span>
      <b>♥ {player.lives}</b><small>/{player.maxLives}</small>
    </span>
  );
}

function NotStarted() {
  return <section className="card"><p className="muted">Todo esto se activa cuando el creador empiece el Nuzlocke: ahí se sortean los puestos J1–J4 y empiezan a contar vidas y puntos.</p></section>;
}

// Clasificación general, como la hoja del Excel.
export function Ranking({ data, owner, act }: { data: Standings | null; owner: boolean; act: Act }) {
  if (!data) return <p className="muted">Cargando…</p>;
  if (!data.rules.started) return <NotStarted />;
  const list = data.achievementsList;
  return (
    <>
      <section className="card">
        <div className="row"><h2>Clasificación</h2><span className="pill">{data.rules.finished ? "Final · " : ""}{data.rules.lives} vidas · modo {data.rules.mode}</span></div>
        <ScrollRegion label="Tabla de clasificación">
          <table className="standings">
            <thead>
              <tr><th>#</th><th>Jugador</th><th>Vidas</th><th title="Medallas">Med.</th><th title="Muertes">✝</th><th>Progresión</th><th>PvP</th><th>Logros</th><th>Sanc. y muertes</th><th>Total</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {data.players.map((p) => (
                <tr key={p.id} style={tint(p.color)} className={p.status !== "activo" ? "out" : ""}>
                  <td className="pos">{p.position ?? "—"}</td>
                  <td><span className="who"><TrainerCard nick="" trainer={p.trainer} color={p.color} size="xs" /><b className="tinted">{data.rules.winners.includes(p.id) && "🏆 "}{p.nick}</b>{p.seat && <small className="muted">J{p.seat}</small>}</span></td>
                  <td><Lives player={p} /></td>
                  <td>{p.medals}/8</td>
                  <td>{p.deaths}</td>
                  <td>{p.progression}</td>
                  <td>{p.pvp}</td>
                  <td>{p.achievementPoints}</td>
                  <td className={p.penaltyPoints < 0 ? "neg" : ""}>{p.penaltyPoints}</td>
                  <td className="total">{p.total}</td>
                  <td><span className={`pill ${p.status === "activo" ? "on" : "off"}`}>{STATUS[p.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
        <p className="muted small-text">Total = progresión + PvP + logros + sanciones (cada muerte resta 1). Si un jugador se queda sin vidas queda eliminado.</p>
      </section>

      <section className="card">
        <h2>Logros</h2>
        <ScrollRegion label="Tabla de logros por jugador">
          <table className="standings grid-table">
            <thead><tr><th>Logro</th>{data.players.map((p) => <th key={p.id} style={tint(p.color)}><span className="tinted">{p.nick}</span></th>)}</tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.code}>
                  <td><b>{a.name}</b> <small className="muted">+{a.points}</small><br /><small className="muted">{a.requirement}{a.auto ? " · automático" : ""}</small></td>
                  {data.players.map((p) => {
                    const got = p.achievements.find((x) => x.code === a.code);
                    return (
                      <td key={p.id} className="check">
                        {got ? (owner && !got.auto && got.id
                          ? <button className="tick on" title="Quitar" onClick={() => act("remove_award", { awardId: got.id }, `¿Quitar «${a.name}» a ${p.nick}?`)}>✓</button>
                          : <span className="tick on">✓</span>)
                          : owner && !a.auto ? <button className="tick" title="Conceder" onClick={() => act("award", { userId: p.id, code: a.code }, `¿Conceder «${a.name}» a ${p.nick}?`)}>+</button>
                          : <span className="tick">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </section>

      <Sanctions data={data} owner={owner} act={act} />
    </>
  );
}

function Sanctions({ data, owner, act }: { data: Standings; owner: boolean; act: Act }) {
  const all = data.players.flatMap((p) => p.penalties.map((x) => ({ ...x, player: p })))
    .sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section className="card">
      <h2>Sanciones</h2>
      {all.length === 0 ? <p className="muted">Nadie ha sido sancionado.</p> : (
        <ul className="feed compact">
          {all.map((s) => (
            <li key={s.id} style={tint(s.player.color)}>
              <b className="tinted">{s.player.nick}</b>
              <span className="mon"><b>{s.name} · {s.points}</b>{s.note && <small>{s.note}</small>}</span>
              <span className="actions"><time dateTime={s.at}>{date(s.at)}</time>{owner && <button className="link" onClick={() => act("remove_award", { awardId: s.id }, "¿Quitar esta sanción?")}>Quitar</button>}</span>
            </li>
          ))}
        </ul>
      )}
      {owner && (
        <form className="inline" action={(f) => act("award", { userId: Number(f.get("user")), code: f.get("code"), note: f.get("note") })}>
          <label>Jugador<select name="user">{data.players.map((p) => <option key={p.id} value={p.id}>{p.nick}</option>)}</select></label>
          <label>Sanción<select name="code">{PENALTIES.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.points})</option>)}</select></label>
          <label>Detalle<input name="note" maxLength={200} placeholder="Opcional" /></label>
          <button className="danger">Sancionar</button>
        </form>
      )}
    </section>
  );
}

// Gimnasios, Alto Mando y campeón de cada jugador. Las medallas llegan solas desde el guardado; el creador puede corregir.
export function Gyms({ data, owner, act }: { data: Standings | null; owner: boolean; act: Act }) {
  const [editing, setEditing] = useState(false);
  if (!data) return <p className="muted">Cargando…</p>;
  if (!data.rules.started) return <NotStarted />;
  const rows = [...GYMS.map((g, i) => ({ id: g.id, title: `Gimnasio ${i + 1}`, detail: `${g.leader} · ${g.type} · ${g.badge}` })),
    ...LEAGUE.map((l) => ({ id: l.id, title: l.label.split(" · ")[0], detail: l.label.split(" · ")[1] ?? "Alto Mando y campeón sin muertes" }))];

  function toggle(p: Player, id: string) {
    const done = p.progress.find((x) => x.milestone === id);
    if (!done) {
      const clean = confirm(`${p.nick} venció «${milestoneLabel(id)}».\n¿Fue sin muertes? (Aceptar = sí, Cancelar = no)`);
      return act("milestone", { userId: p.id, milestone: id, clean });
    }
    if (id.startsWith("gym") && !done.clean && confirm(`¿Marcarlo como «sin muertes» (+1)?\nCancelar para ver más opciones.`)) {
      return act("milestone", { userId: p.id, milestone: id, clean: true });
    }
    if (confirm(`¿Quitar «${milestoneLabel(id)}» a ${p.nick}?`)) return act("milestone", { userId: p.id, milestone: id, done: false });
  }

  return (
    <section className="card">
      <div className="row">
        <h2>Gimnasios y Liga</h2>
        {owner && <button className={editing ? "primary small" : "link"} onClick={() => setEditing(!editing)}>{editing ? "Listo" : "Corregir a mano"}</button>}
      </div>
      <p className="muted small-text">Las medallas se detectan solas cuando el jugador guarda la partida con PokeLector abierto. El Alto Mando y el campeón los marca el creador.
        Gimnasio +3 (+1 sin muertes) · Alto Mando +2 · Campeón +5 · Liga sin muertes +3.</p>
      <ScrollRegion label="Gimnasios y Liga por jugador">
        <table className="standings grid-table">
          <thead><tr><th>Hito</th>{data.players.map((p) => <th key={p.id} style={tint(p.color)}><span className="tinted">{p.nick}</span><br /><small className="muted">{p.medals}/8</small></th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.title}</b><br /><small className="muted">{r.detail}</small></td>
                {data.players.map((p) => {
                  const done = p.progress.find((x) => x.milestone === r.id);
                  const label = done ? (done.clean && r.id.startsWith("gym") ? "✓✦" : "✓") : "";
                  const title = done ? `${done.source === "auto" ? "Detectado por PokeLector" : "Marcado a mano"} · ${date(done.at)}${done.clean ? " · sin muertes" : ""}` : "Pendiente";
                  return (
                    <td key={p.id} className="check">
                      {owner && editing
                        ? <button className={`tick ${done ? "on" : ""}`} title={title} onClick={() => toggle(p, r.id)}>{label || "+"}</button>
                        : <span className={`tick ${done ? "on" : ""}`} title={title}>{label || "·"}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <p className="muted small-text">✓ vencido · ✦ sin muertes. Pasa el ratón por encima para ver si fue automático o a mano.</p>
    </section>
  );
}

// Los 9 torneos con las llaves del sorteo: semifinales, final y tercer puesto.
export function Tournaments({ data, owner, act }: { data: Standings | null; owner: boolean; act: Act }) {
  if (!data) return <p className="muted">Cargando…</p>;
  if (!data.rules.started) return <NotStarted />;
  const bySeat = new Map(data.players.filter((p) => p.seat).map((p) => [p.seat!, p]));
  const byId = new Map(data.players.map((p) => [p.id, p]));
  const full = bySeat.size >= 4;

  return (
    <>
      <section className="card">
        <h2>Sorteo</h2>
        <ul className="seats">
          {[...bySeat.entries()].sort((a, b) => a[0] - b[0]).map(([seat, p]) => (
            <li key={seat} style={tint(p.color)}><b className="seat">J{seat}</b><TrainerCard nick={p.nick} trainer={p.trainer} color={p.color} size="sm" /></li>
          ))}
        </ul>
        <p className="muted small-text">
          Puestos sorteados al azar al empezar. Cada torneo se juega tras su medalla (el IX tras vencer al campeón) con equipos de 6, sin repetir jugador hasta la final.
          Puntos: 1.º +4 · 2.º +2 · 3.º 0 · 4.º −1. Gran torneo IX: +8 · +4 · +1 · −2.
          {!full && " Con menos de 4 jugadores no hay llaves: el creador anota los puestos finales."}
        </p>
      </section>
      <div className="brackets">
        {Array.from({ length: TOURNAMENTS }, (_, i) => i + 1).map((t) => (
          <Bracket key={t} t={t} data={data} bySeat={bySeat} byId={byId} full={full} owner={owner} act={act} />
        ))}
      </div>
    </>
  );
}

function Bracket({ t, data, bySeat, byId, full, owner, act }: {
  t: number; data: Standings; bySeat: Map<number, Player>; byId: Map<number, Player>; full: boolean; owner: boolean; act: Act;
}) {
  const result = (m: string) => data.matches.find((x) => x.tournament === t && x.match === m);
  const places = data.places.filter((p) => p.tournament === t).sort((a, b) => a.place - b.place);
  const unlocked = data.players.some((p) => p.progress.some((x) => x.milestone === tournamentMilestone(t)));
  const [a, b] = semifinals(t);
  const sf1 = result("sf1"), sf2 = result("sf2");
  const games: { id: string; label: string; pair: (Player | undefined)[] }[] = [
    { id: "sf1", label: "Semifinal 1", pair: [bySeat.get(a[0]), bySeat.get(a[1])] },
    { id: "sf2", label: "Semifinal 2", pair: [bySeat.get(b[0]), bySeat.get(b[1])] },
    { id: "final", label: "Final", pair: [sf1 && byId.get(sf1.winner_id), sf2 && byId.get(sf2.winner_id)] },
    { id: "third", label: "3.er puesto", pair: [sf1 && byId.get(sf1.loser_id), sf2 && byId.get(sf2.loser_id)] },
  ];

  return (
    <section className={`card bracket ${places.length ? "done" : unlocked ? "" : "locked"}`}>
      <div className="row">
        <h3>{t === 9 ? "Gran torneo IX" : `Torneo ${roman(t)}`}</h3>
        <small className="muted">{t === 9 ? "tras el campeón" : `tras la medalla ${t}`}</small>
      </div>
      {full && (
        <div className="games">
          {games.map((g) => {
            const r = result(g.id);
            return (
              <div key={g.id} className="game">
                <small className="muted">{g.label}</small>
                <div className="pair">
                  {g.pair.map((p, i) => p ? (
                    <button key={i} disabled={!owner} style={tint(p.color)}
                      className={`fighter ${r?.winner_id === p.id ? "win" : r ? "lose" : ""}`}
                      onClick={() => act("match", { tournament: t, match: g.id, winnerId: p.id })}>
                      {g.id.startsWith("sf") && <small>J{p.seat}</small>}<b className="tinted">{p.nick}</b>
                    </button>
                  ) : <span key={i} className="fighter empty">—</span>)}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {places.length > 0 && (
        <ol className="podium">
          {places.map((p) => {
            const pl = byId.get(p.user_id);
            const pts = placePoints(t, p.place);
            return <li key={p.user_id} style={tint(pl?.color)}><b className="tinted">{pl?.nick}</b> <small className="muted">{pts > 0 ? `+${pts}` : pts}</small></li>;
          })}
        </ol>
      )}
      {owner && !full && <PlacesForm t={t} data={data} act={act} />}
      {owner && (places.length > 0 || data.matches.some((m) => m.tournament === t)) && (
        <button className="link small-text" onClick={() => act("reset_tournament", { tournament: t }, `¿Borrar los resultados del torneo ${roman(t)}?`)}>Borrar resultados</button>
      )}
      {owner && full && places.length === 0 && <p className="muted small-text">Pulsa al ganador de cada combate.</p>}
    </section>
  );
}

function PlacesForm({ t, data, act }: { t: number; data: Standings; act: Act }) {
  const active = data.players.filter((p) => p.status === "activo");
  if (active.length < 2) return <p className="muted small-text">Con un solo jugador activo no se puntúa.</p>;
  return (
    <form className="places-form" action={(f) => act("places", { tournament: t, order: active.map((_, i) => Number(f.get(`p${i}`))) })}>
      {active.map((_, i) => (
        <label key={i}>{i + 1}.º<select name={`p${i}`} defaultValue={active[i].id}>{active.map((p) => <option key={p.id} value={p.id}>{p.nick}</option>)}</select></label>
      ))}
      <button className="primary small">Guardar puestos</button>
    </form>
  );
}

// Cementerio del jugador: en modo flexible el creador puede revivir a un Pokémon.
export function Cemetery({ player, mode, owner, act }: { player: Player; mode: "serio" | "flexible"; owner: boolean; act: Act }) {
  const flexible = mode === "flexible";
  return (
    <>
      <div className="row detail-title">
        <h3>Cementerio ({player.deaths})</h3>
        <span className="actions">
          <Lives player={player} />
          {owner && flexible && <button className="primary small" onClick={() => act("restore_life", { userId: player.id }, `¿Devolver una vida a ${player.nick}?`)}>+1 vida</button>}
          {owner && player.lives > 0 && <button className="small" onClick={() => act("remove_life", { userId: player.id }, `¿Quitar una vida a ${player.nick}? Resta ${-DEATH_POINTS} punto, como una muerte.`)}>−1 vida</button>}
        </span>
      </div>
      {player.livesBonus > 0 && <p className="muted small-text">El creador le ha devuelto {player.livesBonus} vida{player.livesBonus === 1 ? "" : "s"} (no suman puntos).</p>}
      {player.livesRemoved > 0 && <p className="muted small-text">El creador le ha quitado {player.livesRemoved} vida{player.livesRemoved === 1 ? "" : "s"} ({player.livesRemoved * DEATH_POINTS} puntos).</p>}
      {player.cemetery.length === 0 ? <p className="muted">Ningún Pokémon caído. ¡Bien!</p> : (
        <ul className="feed">
          {[...player.cemetery].reverse().map((d) => (
            <li key={d.id} className={d.revoked || d.repeat ? "revived" : ""}>
              <Sprite name={d.speciesName} kind="icons" size={36} />
              <span className="mon">
                <b>{monName(d)}</b>
                <small>Nv {d.level}{d.revoked ? " · revivido por el creador" : d.repeat ? " · ya estaba muerto, no cuenta" : " · −1 vida, −1 punto"}</small>
              </span>
              <span className="actions">
                <time dateTime={d.at}>{date(d.at)}</time>
                {owner && flexible && !d.revoked && !d.repeat && (
                  <button className="link" onClick={() => act("revive", { deathId: d.id }, `¿Revivir a ${monName(d)}? ${player.nick} recupera la vida y el punto.`)}>Revivir</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!flexible && <p className="muted small-text">Modo serio: el Pokémon que muere se acaba y la vida no se recupera.</p>}
    </>
  );
}
