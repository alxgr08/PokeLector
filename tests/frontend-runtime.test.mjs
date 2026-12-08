import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
// Ejecutar los módulos TS reales con las dependencias del proyecto; sin framework nuevo.
function load(path, mocks = {}, globals = {}, extra = "") {
  const filename = fileURLToPath(new URL(`../${path}`, import.meta.url));
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8") + extra, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const output = { exports: {} };
  vm.runInNewContext(outputText, {
    module: output, exports: output.exports,
    require: (name) => name in mocks ? mocks[name] : require(name),
    setTimeout, clearTimeout, AbortController, console, ...globals,
  }, { filename });
  return output.exports;
}

const deferred = () => Promise.withResolvers();
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const event = (id) => ({ id, kind: "game_join", at: "2026-12-06T12:00:00Z", userId: 1, nick: "Prueba", trainer: null, color: null, data: {} });
const range = (start, end) => Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => event(start + index));
const ids = (rows) => Array.from(rows, (row) => row.id);
const page = (events, total = events.length) => ({ events, total, max: 5000 });

function browser() {
  let next = 0;
  const timers = new Map();
  const listeners = new Set();
  const document = {
    visibilityState: "visible",
    addEventListener: (_, listener) => listeners.add(listener),
    removeEventListener: (_, listener) => listeners.delete(listener),
  };
  return {
    document, timers, listeners,
    setTimeout: (fn, delay) => { const id = ++next; timers.set(id, { fn, delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
    async fire() {
      const [id, timer] = [...timers].sort((a, b) => a[1].delay - b[1].delay)[0];
      timers.delete(id);
      await timer.fn();
      await flush();
    },
    async visibility(value) {
      document.visibilityState = value;
      for (const listener of listeners) listener();
      await flush();
    },
  };
}

test("cargas simultáneas comparten petición e invalidaciones se agrupan sin solapamiento", async () => {
  const { createRefresh } = load("src/app/refresh.ts");
  const refresh = createRefresh();
  const wait = deferred();
  let calls = 0;
  const task = async () => { if (++calls === 1) await wait.promise; };
  const first = refresh(task);
  assert.equal(refresh(task), first);
  await flush();
  for (let i = 0; i < 5; i++) assert.equal(refresh(task, true), first);
  assert.equal(calls, 1);
  wait.resolve();
  await first;
  assert.equal(calls, 2);
});

test("un fallo libera la carga y permite reintentar", async () => {
  const { createRefresh } = load("src/app/refresh.ts");
  const refresh = createRefresh();
  await assert.rejects(refresh(async () => { throw Error("sin red"); }), /sin red/);
  await refresh(async () => {});
});

test("una invalidación recibida durante un fallo también se atiende", async () => {
  const { createRefresh } = load("src/app/refresh.ts");
  const refresh = createRefresh();
  const wait = deferred();
  let calls = 0;
  const task = async () => { if (++calls === 1) await wait.promise; };
  const first = refresh(task);
  await flush();
  refresh(task, true);
  wait.reject(Error("sin red"));
  await first;
  assert.equal(calls, 2);
});

test("polling visible: sin solapamiento, pausa oculta, retorno y cleanup", async () => {
  const env = browser();
  const { pollVisible } = load("src/app/refresh.ts", {}, env);
  const wait = deferred();
  let calls = 0;
  const stop = pollVisible(async () => { calls++; await wait.promise; }, 15000);
  await env.visibility("hidden");
  await env.visibility("visible");
  assert.equal(calls, 1);
  assert.equal(env.timers.size, 0);
  wait.resolve();
  await flush();
  assert.equal(env.timers.size, 1);
  await env.visibility("hidden");
  assert.equal(env.timers.size, 0);
  await env.visibility("visible");
  assert.equal(calls, 2);
  stop();
  await env.visibility("visible");
  assert.equal(calls, 2);
  assert.equal(env.timers.size, 0);
  assert.equal(env.listeners.size, 0);
});

test("polling aplica backoff acotado y recupera el intervalo tras éxito", async () => {
  const env = browser();
  const { pollVisible } = load("src/app/refresh.ts", {}, env);
  let calls = 0;
  const stop = pollVisible(async () => { if (++calls <= 3) throw Error("sin red"); }, 30000);
  await flush();
  assert.equal([...env.timers.values()][0].delay, 60000);
  await env.fire();
  assert.equal([...env.timers.values()][0].delay, 120000);
  await env.fire();
  assert.equal([...env.timers.values()][0].delay, 120000);
  await env.fire();
  assert.equal([...env.timers.values()][0].delay, 30000);
  stop();
});

test("cleanup durante polling pendiente impide programar nuevos turnos", async () => {
  const env = browser();
  const { pollVisible } = load("src/app/refresh.ts", {}, env);
  const wait = deferred();
  const stop = pollVisible(() => wait.promise, 60000);
  stop();
  wait.resolve();
  await flush();
  assert.equal(env.timers.size, 0);
});

function channel(api) {
  const env = browser();
  const effects = [];
  const modes = [];
  const sources = [];
  let reconciles = 0;
  let messages = 0;
  class EventSource {
    constructor() { this.closed = false; sources.push(this); }
    close() { this.closed = true; }
  }
  const react = {
    useEffect: (effect) => effects.push(effect),
    useRef: (current) => ({ current }),
    useState: (initial) => [initial, (value) => modes.push(value)],
  };
  const { useLockeChannel: runHook } = load("src/app/live.tsx", { react, "./api": { api } }, { ...env, EventSource });
  runHook(7, () => messages++, () => reconciles++);
  const cleanups = effects.map((effect) => effect());
  return { ...env, sources, modes, counts: () => ({ reconciles, messages }), stop: () => cleanups.forEach((cleanup) => cleanup?.()) };
}

const token = () => ({ enabled: true, channel: "locke:7", token: "test-only", expires: Date.now() + 3600000 });

test("SSE sustituye renovación por reintento y descarta callbacks de fuentes cerradas", async () => {
  const env = channel(async () => token());
  await flush();
  const source = env.sources[0];
  source.onopen();
  assert.equal(env.counts().reconciles, 1);
  assert.equal(env.timers.size, 1);
  source.onerror();
  assert.equal(source.closed, true);
  assert.equal(env.timers.size, 1);
  assert.equal([...env.timers.values()][0].delay, 10000);
  source.onmessage({ data: JSON.stringify({ name: "event", data: {} }) });
  source.onerror();
  assert.equal(env.counts().messages, 0);
  assert.equal(env.timers.size, 1);
  await env.fire();
  assert.equal(env.sources.length, 2);
  assert.equal(env.sources.filter((item) => !item.closed).length, 1);
  env.sources[1].onopen();
  assert.equal(env.counts().reconciles, 2);
  env.stop();
  assert.equal(env.timers.size, 0);
  assert.equal(env.sources.filter((item) => !item.closed).length, 0);
});

test("SSE ignora token tardío tras desmontaje incluso si el transporte no aborta", async () => {
  const wait = deferred();
  let signal;
  const env = channel((_, init) => { signal = init.signal; return wait.promise; });
  env.stop();
  assert.equal(signal.aborted, true);
  wait.resolve(token());
  await flush();
  assert.equal(env.sources.length, 0);
  assert.equal(env.timers.size, 0);
  assert.equal(env.modes.length, 0);
});

test("SSE reconcilia tras renovación y retorno visible con conexión activa", async () => {
  const env = channel(async () => token());
  await flush();
  env.sources[0].onopen();
  await env.fire();
  assert.equal(env.sources[0].closed, true);
  env.sources[1].onopen();
  await env.visibility("hidden");
  await env.visibility("visible");
  assert.equal(env.counts().reconciles, 3);
  assert.equal(env.sources.length, 2);
  env.stop();
});

test("SSE sin Ably entra en modo manual sin crear fuentes ni timers de renovación", async () => {
  const env = channel(async () => ({ enabled: false }));
  await flush();
  assert.equal(env.modes.at(-1), "manual");
  assert.equal(env.sources.length, 0);
  assert.equal(env.timers.size, 0);
  env.stop();
});

test("SSE desconectado pausa reintentos ocultos y conecta al volver", async () => {
  const env = channel(async () => token());
  await flush();
  env.sources[0].onopen();
  env.sources[0].onerror();
  await env.visibility("hidden");
  assert.equal(env.timers.size, 0);
  await env.visibility("visible");
  assert.equal(env.sources.length, 2);
  assert.equal(env.timers.size, 1);
  env.stop();
});

function history(remote) {
  const requests = [];
  const api = async (path) => {
    requests.push(path);
    const before = Number(new URL(path, "https://local.test").searchParams.get("before")) || Infinity;
    return page(remote.filter((item) => item.id < before).slice(-50), remote.length);
  };
  return { ...load("src/app/locke/[id]/data.ts", { "../../api": { api } }), requests };
}

test("refrescar conserva páginas anteriores y deduplica IDs", async () => {
  const data = history(range(1, 120));
  const result = await data.readEventHistory("/events", page(range(1, 100)));
  assert.deepEqual(ids(result.page.events), ids(range(1, 120)));
  assert.equal(result.replace, false);
  assert.equal(data.requests.length, 1);
});

test("reconciliar más de 50 eventos perdidos pagina hasta enlazar con lo conocido", async () => {
  const data = history(range(1, 240));
  const result = await data.readEventHistory("/events", page(range(1, 100)));
  assert.deepEqual(ids(result.page.events), ids(range(1, 240)));
  assert.equal(data.requests.length, 3);
  assert(data.requests.every((path) => !path.includes("all=1")));
});

test("limpieza y retención no resucitan eventos borrados", async () => {
  for (const remote of [[], range(101, 110), range(101, 300)]) {
    const data = history(remote);
    const result = await data.readEventHistory("/events", page(range(1, 200)));
    assert.deepEqual(ids(result.page.events), ids(remote));
    assert.equal(result.replace, true);
  }
});

test("una página sin avance no provoca bucle de reconciliación", async () => {
  let calls = 0;
  const data = load("src/app/locke/[id]/data.ts", { "../../api": { api: async () => { calls++; return page(range(201, 250), 250); } } });
  await data.readEventHistory("/events", page(range(1, 100)));
  assert.equal(calls, 2);
});

test("equipo live no retrocede ante un payload antiguo y mantiene la procedencia save/live", () => {
  const { applyLive, currentParty } = load("src/app/api.ts");
  const saved = [{ slot: 1, level: 10 }];
  const live = [{ slot: 1, level: 11 }];
  const original = [{ id: 1, party: saved, savedAt: "2026-12-06T12:00:00Z", live, liveAt: "2026-12-06T13:00:00Z" }, { id: 2 }];
  const replay = applyLive(original, { userId: 1, live: [], liveAt: "2026-12-06T11:00:00Z" });
  assert.equal(replay[0], original[0]);
  assert.equal(replay[1], original[1]);
  assert.equal(currentParty(replay[0]), live);
  const closed = applyLive(original, { userId: 1, live: [], liveAt: "2026-12-06T14:00:00Z", liveClosedAt: "2026-12-06T14:00:00Z" });
  assert.equal(closed[0].liveClosedAt, "2026-12-06T14:00:00Z");
  assert.equal(currentParty({ ...original[0], savedAt: "2026-12-06T15:00:00Z" }), saved);
});

// Driver de hooks para comprobar la orquestación real sin DOM ni librerías de test.
function memberView(api) {
  const hooks = [];
  let cursor = 0;
  let pendingEffects = [];
  let receive;
  let reconnect;
  const memo = (factory, deps) => {
    const index = cursor++;
    const old = hooks[index];
    if (!old || deps.some((value, key) => value !== old.deps[key])) hooks[index] = { value: factory(), deps };
    return hooks[index].value;
  };
  const react = {
    useMemo: memo,
    useId: () => memo(() => `test-tabs-${hooks.length}`, []),
    useCallback: (callback, deps) => memo(() => callback, deps),
    useRef: (current) => memo(() => ({ current }), []),
    useState(initial) {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = { value: typeof initial === "function" ? initial() : initial };
      return [hooks[index].value, (next) => { hooks[index].value = typeof next === "function" ? next(hooks[index].value) : next; }];
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const old = hooks[index];
      if (!old || !deps || deps.some((value, key) => value !== old.deps[key])) {
        hooks[index] = { deps, cleanup: old?.cleanup };
        pendingEffects.push(() => { hooks[index].cleanup?.(); hooks[index].cleanup = effect(); });
      }
    },
  };
  const Forum = () => null;
  const Players = () => null;
  const TabList = () => null;
  const helper = load("src/app/locke/[id]/data.ts", { "../../api": { api } });
  const mocks = {
    react, "next/link": { default: () => null }, "next/navigation": {},
    "../../api": { ...load("src/app/api.ts"), api },
    "../../character": {}, "../../home": {}, "../../shell": {},
    "../../refresh": load("src/app/refresh.ts"),
    "../../ui": { TabList, TabPanel: () => null, StateMessage: () => null },
    "../../live": { useLockeChannel: (_, message, refresh) => { receive = message; reconnect = refresh; return "live"; }, LivePill: () => null },
    "./data": helper, "./forum": { Forum }, "./players": { Players }, "./finish": {}, "./league": {}, "./settings": {},
  };
  const { MemberArea } = load("src/app/locke/[id]/locke.tsx", mocks, {
    window: { location: { hash: "#foro" } }, history: { replaceState() {} },
  }, "\nexport { MemberArea };\n");
  const props = { detail: { locke: { id: 7, status: "closed" }, members: [], pending: [], role: "owner" }, meId: 1, act: async () => {}, reload: async () => {} };
  function walk(node, predicate) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap((child) => walk(child, predicate));
    return [...(predicate(node) ? [node] : []), ...walk(node.props?.children, predicate)];
  }
  let root;
  return {
    render() {
      cursor = 0;
      root = MemberArea(props);
      const effects = pendingEffects;
      pendingEffects = [];
      effects.forEach((effect) => effect());
    },
    forum: () => walk(root, (node) => node.type === Forum)[0].props,
    players: () => walk(root, (node) => node.type === Players)[0].props,
    choose: (index) => {
      const tabs = walk(root, (node) => node.type === TabList)[0].props;
      tabs.onChange(tabs.items[index].id);
    },
    message: (...args) => receive(...args),
    reconnect: () => reconnect(),
  };
}

test("pestañas consultan sus recursos; un HTTP tardío no pisa live recibido antes de cargar", async () => {
  const requests = [];
  const initialTeams = deferred();
  const snapshot = [{ id: 1, live: [{ level: 10 }], liveAt: "2026-12-06T12:00:00Z" }];
  let teamCalls = 0;
  const view = memberView(async (path) => {
    requests.push(path);
    if (path.endsWith("/teams")) return ++teamCalls === 1 ? initialTeams.promise : { teams: snapshot };
    if (path.endsWith("/events")) return page([]);
    return {};
  });
  view.render();
  await flush();
  assert.deepEqual(requests, ["/api/lockes/7/teams", "/api/lockes/7/events"]);
  view.message("team", { userId: 1, live: [{ level: 11 }], liveAt: "2026-12-06T13:00:00Z" });
  initialTeams.resolve({ teams: snapshot });
  await flush();
  view.render();
  assert.equal(view.forum().teams[0].live[0].level, 11);
  requests.length = 0;
  view.choose(2);
  view.render();
  await flush();
  view.render();
  assert.deepEqual(requests, ["/api/lockes/7/teams", "/api/lockes/7/standings"]);
  assert.equal(view.players().teams[0].live[0].level, 11);
});

test("SSE durante GET inicial se conserva sin duplicados y clear_events descarta la respuesta antigua", async () => {
  const initialEvents = deferred();
  const staleEvents = deferred();
  let calls = 0;
  const view = memberView(async (path) => {
    if (path.endsWith("/teams")) return { teams: [] };
    calls++;
    if (calls === 1) return initialEvents.promise;
    if (calls === 2) return staleEvents.promise;
    return page([]);
  });
  view.render();
  await flush();
  view.message("event", event(101));
  initialEvents.resolve(page(range(51, 100), 100));
  await flush();
  view.render();
  assert.equal(view.forum().events.at(-1).id, 101);
  assert.equal(view.forum().total, 101);
  view.message("event", event(101));
  view.message("event", event(20));
  view.render();
  assert.equal(view.forum().events.filter((row) => row.id === 101).length, 1);
  assert.equal(view.forum().total, 101);
  view.reconnect();
  await flush();
  view.message("changed", { action: "clear_events" });
  staleEvents.resolve(page(range(51, 100), 100));
  await flush();
  view.render();
  assert.equal(view.forum().events.length, 0);
  assert.equal(view.forum().total, 0);
});

const pokemonApi = load("src/app/api.ts");
const pokemon = load("src/app/pokemon.ts", { "./api": pokemonApi });
const sampleMon = (pid = "00000001", slot = 1) => ({ slot, pid, nickname: "Alias repetido", species: 1, speciesName: "Especie de prueba", level: 10, down: false });
const sampleTeam = (party) => ({ id: 1, nick: "Jugador de prueba", romName: "ROM de prueba", saveName: "Guardado de prueba", savedAt: "2026-12-06T11:00:00Z", uploadedAt: "2026-12-06T12:00:00Z", party, live: null, liveAt: null, liveClosedAt: null });

test("ficha sigue un PID del jugador al evolucionar, reordenarse y cambiar nivel/estado", () => {
  const first = sampleMon();
  const second = sampleMon("00000002", 2);
  const team = sampleTeam([first, second]);
  const selection = pokemon.selectPokemon(team, second);
  const evolved = { ...second, slot: 1, species: 2, speciesName: "Evolución de prueba", level: 11, down: true };
  const result = pokemon.resolvePokemon(selection, { ...team, live: [evolved, { ...first, slot: 2 }], liveAt: "2026-12-06T13:00:00Z" });
  assert.equal(result.current, true);
  assert.equal(result.mon.pid, second.pid);
  assert.equal(result.mon.speciesName, evolved.speciesName);
  assert.equal(result.mon.level, 11);
  assert.equal(result.mon.down, true);
  assert.equal(result.observation.source, "live");
});

test("ficha no cruza jugadores, PID ambiguos ni sustituye individuos que abandonan el equipo", () => {
  const mon = sampleMon();
  const team = sampleTeam([mon]);
  const selection = pokemon.selectPokemon(team, mon);
  for (const next of [undefined, { ...team, id: 2 }, { ...team, party: [sampleMon("00000002")] }, { ...team, party: [mon, { ...mon, slot: 2 }] }]) {
    const result = pokemon.resolvePokemon(selection, next);
    assert.equal(result.available, false);
    assert.equal(result.current, false);
    assert.equal(result.mon.pid, mon.pid);
    assert(result.message);
  }
});

test("ficha sin PID mantiene instantánea fechada y no identifica por alias/posición al cambiar el equipo", () => {
  const mon = sampleMon(null);
  const team = sampleTeam([mon]);
  const selection = pokemon.selectPokemon(team, mon);
  const same = pokemon.resolvePokemon(selection, { ...team, uploadedAt: "2026-12-06T15:00:00Z" });
  assert.equal(same.current, false);
  assert.equal(same.available, true);
  assert.equal(same.observation.receivedAt, selection.observation.receivedAt);
  const changed = pokemon.resolvePokemon(selection, { ...team, party: [{ ...mon, level: 11 }] });
  assert.equal(changed.available, false);
  assert.equal(changed.mon.level, 10);
});

test("un PID duplicado al seleccionar produce instantánea, no identidad inventada", () => {
  const mon = sampleMon();
  const team = sampleTeam([mon, { ...mon, slot: 2 }]);
  const selection = pokemon.selectPokemon(team, mon);
  assert.equal(selection.pid, null);
  assert.equal(pokemon.resolvePokemon(selection, team).current, false);
});

test("ficha invalida seguimiento ante cambio de guardado/ROM o vuelta a un guardado anterior", () => {
  const mon = sampleMon();
  const team = sampleTeam([mon]);
  const selection = pokemon.selectPokemon(team, mon);
  for (const change of [{ saveName: "Otro guardado" }, { romName: "Otra ROM" }, { savedAt: "2026-12-06T10:00:00Z" }]) {
    assert.equal(pokemon.resolvePokemon(selection, { ...team, ...change }).available, false);
  }
});

test("procedencia distingue guardado/subida, cierre live y datos sin fecha de guardado", () => {
  const team = sampleTeam([sampleMon()]);
  assert.equal(pokemonApi.partyObservation(team).observedAt, team.savedAt);
  const missingDate = pokemonApi.partyObservation({ ...team, savedAt: null });
  assert.equal(missingDate.observedAt, null);
  assert.equal(missingDate.receivedAt, team.uploadedAt);
  const live = { ...team, live: team.party, liveAt: "2026-12-06T13:00:00Z", liveClosedAt: "2026-12-06T14:00:00Z" };
  assert.equal(pokemonApi.partyObservation(live).closedAt, live.liveClosedAt);
  assert.equal(pokemonApi.partyObservation(live).source, "live");
});

test("datos avanzados ausentes no se sustituyen por ceros, datos base o campos sin contrato", () => {
  const details = pokemon.pokemonDetails({ ...sampleMon(), stats: { hp: 99 }, ability: "Dato sin contrato" });
  assert.equal(Object.keys(details.stats).length, 6);
  assert(Object.values(details.stats).every((value) => value === null));
  for (const key of ["types", "ability", "moves", "gender"]) assert.equal(details[key], null);
});

// Matriz artificial aislada: sus etiquetas y factores NO son reglas de Boundless Black 2.
const types = load("src/app/type-analysis.ts");
const toyChart = { attack: { weakA: 2, weakB: 2, halfA: 0.5, halfB: 0.5, immune: 0, neutral: 1 } };

test("efectividad inyectada: monotipo, doble tipo, x0, x0.25 y x4", () => {
  for (const [defense, expected] of [[['weakA'], 2], [['halfA'], 0.5], [['neutral'], 1], [['weakA', 'weakB'], 4], [['halfA', 'halfB'], 0.25], [['immune', 'weakA'], 0]]) {
    assert.equal(types.effectiveness(toyChart, "attack", defense), expected);
  }
});

test("sin matriz/celdas/tipos verificados devuelve desconocido y nunca neutral implícito", () => {
  assert.equal(types.effectiveness(null, "attack", ["neutral"]), null);
  assert.equal(types.effectiveness(toyChart, "missing", ["neutral"]), null);
  for (const defense of [null, [], ['missing'], ['immune', 'missing'], ['weakA', 'weakA'], ['weakA', 'weakB', 'neutral']]) {
    assert.equal(types.effectiveness(toyChart, "attack", defense), null);
  }
  assert.equal(types.effectiveness({ attack: { bad: NaN } }, "attack", ["bad"]), null);
});

test("cobertura separa inmunidad/resistencia/debilidad/neutros y desconocidos", () => {
  const members = [{ id: "a", types: ["weakA"] }, { id: "b", types: ["weakA", "weakB"] }, { id: "c", types: ["halfA"] }, { id: "d", types: ["immune"] }, { id: "e", types: ["neutral"] }, { id: "f", types: null }];
  const coverage = types.analyzeDefense(members, toyChart);
  assert.equal(coverage.total, 6);
  assert.equal(coverage.typed, 5);
  assert.equal(coverage.analyzed, 5);
  assert.deepEqual(Array.from(coverage.rows[0].weak), ["a", "b"]);
  assert.deepEqual(Array.from(coverage.rows[0].unknown), ["f"]);
  assert.deepEqual(Array.from(coverage.rows[0].neutral), ["e"]);
  assert.equal(coverage.rows[0].immune.length, 1);
  assert.equal(coverage.rows[0].resistant.length, 1);
  assert.equal(types.analyzeDefense(members, null).analyzed, 0);
  assert.equal(types.analyzeDefense([], toyChart).total, 0);
});

test("comparador reconoce dos selecciones distintas y no usa alias/PID global como identidad", () => {
  const a = sampleMon();
  const b = sampleMon("00000002", 2);
  const team = sampleTeam([a, b]);
  const selected = pokemon.selectPokemon(team, a);
  assert.equal(pokemon.samePokemon(selected, pokemon.selectPokemon(team, b)), false);
  assert.equal(pokemon.samePokemon(selected, pokemon.selectPokemon({ ...team, id: 2 }, a)), false);
  const reordered = { ...team, party: [b, { ...a, slot: 2, level: 20 }] };
  assert.equal(pokemon.samePokemon(selected, pokemon.selectPokemon(reordered, reordered.party[1])), true);
  const snapshotTeam = sampleTeam([sampleMon(null), sampleMon(null, 2)]);
  assert.equal(pokemon.samePokemon(pokemon.selectPokemon(snapshotTeam, snapshotTeam.party[0]), pokemon.selectPokemon(snapshotTeam, snapshotTeam.party[1])), false);
});

test("comparador mantiene desconocidos y calcula diferencias/barras solo con cifras reales", () => {
  for (const [a, b] of [[null, 0], [10, undefined], [NaN, 10], [Infinity, 10], [-1, 10]]) assert.equal(pokemon.statComparison(a, b), null);
  const known = pokemon.statComparison(25, 50);
  assert.equal(known.difference, 25);
  assert.equal(known.aPercent, 50);
  assert.equal(known.bPercent, 100);
  assert.equal(pokemon.statComparison(0, 0).difference, 0);
});

test("vista de análisis usa solo la matriz inyectada y presenta desconocidos por separado", () => {
  const { TypeAnalysis } = load("src/app/pokemon-tools.tsx", {
    "./api": pokemonApi, "./party": {}, "./pokemon": pokemon, "./type-analysis": types, "./ui": load("src/app/ui.tsx"),
  });
  const members = [{ id: "a", label: "Neutro conocido", types: ["neutral"] }, { id: "b", label: "Dato sin tipo", types: null }];
  const render = (chart) => require("react-dom/server").renderToStaticMarkup(require("react").createElement(TypeAnalysis, { members, chart }));
  const known = render(toyChart);
  assert(known.includes('<dt>Neutros</dt><dd>Neutro conocido</dd>'));
  assert(known.includes('<dt>Sin datos</dt><dd>Dato sin tipo</dd>'));
  assert(known.includes('Solo tipado'));
  const missing = render(null);
  assert(!missing.includes('<table'));
  assert(missing.includes('Cobertura incompleta'));
});

const captures = load("src/app/captures.ts");
const captureFixtures = load("tests/fixtures/captures.ts");
const { captureRecords, captureLocations, capturePlayers } = captureFixtures;

test("capturas diferencia fuente ausente de historial vacío y no llama pendientes a rutas sin registro", () => {
  assert.equal(captures.captureView(null, captureLocations, 7, 1), null);
  const empty = captures.captureView([], captureLocations, 7, 1);
  assert.equal(empty.rows.length, 4);
  assert.equal(empty.registeredLocations, 0);
  assert.equal(captures.filterCaptureRows(empty.rows, "all", "unrecorded").length, 4);
  assert.equal(captures.filterCaptureRows(empty.rows, "all", "failed").length, 0);
});

test("capturas mantiene rutas fallecidas/fallidas ocupadas en el historial y no las convierte en sin registro", () => {
  const view = captures.captureView(captureRecords, captureLocations, 7, 1);
  assert.equal(view.registeredLocations, 3);
  assert.equal(view.totalLocations, 4);
  const unrecorded = captures.filterCaptureRows(view.rows, "all", "unrecorded");
  assert.equal(unrecorded.length, 1);
  assert.equal(unrecorded[0].locationId, "demo-d");
  const failed = captures.filterCaptureRows(view.rows, "all", "failed");
  assert.equal(failed[0].records[0].pokemon, null);
  assert.equal(failed[0].records[0].status, "failed");
});

test("capturas no cruza jugador/Locke aunque los IDs se repitan", () => {
  const a = captures.captureView(captureRecords, captureLocations, 7, 1);
  const b = captures.captureView(captureRecords, captureLocations, 7, 2);
  assert.equal(a.rows.flatMap((row) => row.records).length, 5);
  assert.equal(b.rows.flatMap((row) => row.records).length, 2);
  assert(b.rows.flatMap((row) => row.records).every((record) => record.playerId === 2 && record.lockeId === 7));
  assert.notEqual(a.rows[0].key, b.rows[0].key);
});

test("ubicaciones y estados desconocidos no se cuentan como ruta pendiente o catálogo completo", () => {
  const view = captures.captureView(captureRecords, captureLocations, 7, 1);
  assert.equal(view.unverifiedRecords, 1);
  assert.equal(captures.filterCaptureRows(view.rows, "unknown", "unknown").length, 1);
  const missing = captures.captureView(captureRecords, null, 7, 1);
  assert.equal(missing.totalLocations, null);
  assert.equal(missing.registeredLocations, null);
  assert.equal(missing.unverifiedRecords, 5);
  assert(missing.rows.every((row) => row.locationId === null));
});

test("filtros por ruta/estado preservan todos los registros originales de una zona compartida", () => {
  const view = captures.captureView(captureRecords, captureLocations, 7, 1);
  const filtered = captures.filterCaptureRows(view.rows, "area:demo-b", "dead");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].records.length, 1);
  assert.equal(view.rows.find((row) => row.locationId === "demo-b").records.length, 2);
});

test("evolución y muerte actualizadas en la fuente no cambian ubicación ni borran la captura", () => {
  const updated = captureRecords.map((record) => record.id === "record-a" && record.lockeId === 7 && record.playerId === 1
    ? { ...record, pokemon: { ...record.pokemon, speciesName: "Evolución ficticia" }, status: "dead" } : record);
  const view = captures.captureView(updated, captureLocations, 7, 1);
  const found = view.rows.find((row) => row.locationId === "demo-a").records[0];
  assert.equal(found.pokemon.speciesName, "Evolución ficticia");
  assert.equal(found.status, "dead");
  assert.equal(found.metLevel, 5);
  assert.equal(view.registeredLocations, 3);
});

test("vista de capturas muestra falta de fuente y faltantes sin crear controles de persistencia", () => {
  const { CaptureLog } = load("src/app/capture-log.tsx", { "./captures": captures, "./party": { Sprite: () => null }, "./ui": load("src/app/ui.tsx") });
  const render = (records) => require("react-dom/server").renderToStaticMarkup(require("react").createElement(CaptureLog, { lockeId: 7, players: capturePlayers, locations: captureLocations, records }));
  assert(render(null).includes("historial persistente de capturas todavía no está disponible"));
  assert(!render(null).includes("Zonas con registro:"));
  const html = render(captureRecords).replace(/<!--.*?-->/g, "");
  for (const label of ["Fallecido", "Encuentro fallido (manual)", "Sin registro", "Estado no disponible", "Nivel de encuentro: No disponible", "Intercambio", "Regalo"]) assert(html.includes(label), label);
  assert(!html.includes("Guardar captura"));
});

const community = load("src/app/community.ts");
const openGroups = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1, name: `Grupo ficticio ${index + 1}`, owner: "Creador de prueba", status: "open",
  members: 1, maxPlayers: index % 2 ? 4 : 2, mode: index % 3 ? "serio" : "flexible", lives: 15, requested: false,
}));

test("comunidad pagina solo la lista abierta recibida sin mutarla ni incluir grupos en curso/finalizados", () => {
  const source = [...openGroups, { ...openGroups[0], id: 20, status: "closed" }, { ...openGroups[0], id: 21, status: "finished" }];
  const snapshot = JSON.stringify(source);
  const result = community.groupPage(source, "all", "all", 2);
  assert.equal(result.total, 14);
  assert.equal(result.pages, 3);
  assert.deepEqual(ids(result.groups), [7, 8, 9, 10, 11, 12]);
  assert.equal(JSON.stringify(source), snapshot);
});

test("comunidad combina capacidad y modo y limita la página cuando cambian los datos", () => {
  const expected = openGroups.filter((group) => group.maxPlayers === 4 && group.mode === "flexible");
  assert.deepEqual(ids(community.groupPage(openGroups, "4", "flexible", 1).groups), ids(expected));
  assert.equal(community.groupPage(openGroups.slice(0, 1), "all", "all", 3).current, 1);
  const empty = community.groupPage(openGroups, "1", "all", 99);
  assert.equal(empty.total, 0);
  assert.equal(empty.current, 1);
  assert.equal(community.groupPage(openGroups, "all", "all", NaN).current, 1);
});

test("comunidad distingue carga/error/vacío y no convierte el foro privado en publicaciones generales", () => {
  const { CommunityGroups } = load("src/app/community-groups.tsx", { "./community": community, "./ui": load("src/app/ui.tsx") });
  const render = (groups, error = "") => require("react-dom/server").renderToStaticMarkup(require("react").createElement(CommunityGroups, { groups, error, onRetry() {}, onAction: async () => {} }));
  assert(render(null).includes("Cargando grupos"));
  assert(render(null, "Error de prueba").includes('role="alert"'));
  assert(render(null, "Error de prueba").includes("Reintentar"));
  assert(render([]).includes("No hay Nuzlockes abiertos disponibles"));
  assert(render([]).includes("El foro general todavía no está disponible"));
  assert(!render([]).includes("Publicar"));
});

test("comunidad escapa texto de grupos y permite cancelar incluso una solicitud de grupo completo", () => {
  const { CommunityGroups } = load("src/app/community-groups.tsx", { "./community": community, "./ui": load("src/app/ui.tsx") });
  const groups = [
    { ...openGroups[0], name: '<img src=x onerror="alert(1)">', members: 2 },
    { ...openGroups[1], requested: true, members: 4 },
  ];
  const html = require("react-dom/server").renderToStaticMarkup(require("react").createElement(CommunityGroups, { groups, error: "", onRetry() {}, onAction: async () => {} }));
  assert(!html.includes('<img src=x'));
  assert(html.includes('&lt;img'));
  assert(html.includes("Grupo completo"));
  assert(html.includes('disabled=""'));
  assert(/<button[^>]*aria-label="Cancelar solicitud[^>]*>Solicitud enviada/.test(html));
  assert(html.includes("0 plazas disponibles"));
});

const eventFilters = load("src/app/forum-filters.ts");
const actualForum = load("src/app/locke/[id]/forum.tsx", {
  "@/lib/character": { trainerSrc: () => null }, "@/lib/quadra": { milestoneLabel: (value) => value, roman: String },
  "../../api": {}, "../../character": {}, "../../party": {}, "../../forum-filters": eventFilters,
});
const eventSamples = [
  { ...event(1), nick: "Alias repetido", kind: "game_join" },
  { ...event(2), nick: "Alias repetido", userId: 2, kind: "death", data: { speciesName: "Muestra", level: 5 } },
  { ...event(3), userId: null, nick: null, kind: "start", data: { lives: 15, mode: "serio" } },
];

test("eventos filtra por identidad y tipo sin cruzar alias ni convertir eventos de sistema en participantes", () => {
  const filter = (participant, kind = "all") => eventFilters.filterEvents(eventSamples, { participant, kind, query: "" }, actualForum.eventText);
  assert.deepEqual(ids(filter("1")), [1]);
  assert.deepEqual(ids(filter("2", "death")), [2]);
  assert.deepEqual(ids(filter("system")), [3]);
  assert.deepEqual(ids(filter("1", "death")), []);
});

test("eventos busca texto existente ignorando mayúsculas/tildes y conserva orden, referencias e historial fuente", () => {
  const before = JSON.stringify(eventSamples);
  const filtered = eventFilters.filterEvents(eventSamples, { participant: "all", kind: "all", query: "  ENTRO  " }, actualForum.eventText);
  assert.deepEqual(ids(filtered), [1]);
  assert.equal(filtered[0], eventSamples[0]);
  const all = eventFilters.filterEvents(eventSamples, { participant: "all", kind: "all", query: " " }, actualForum.eventText);
  assert.deepEqual(ids(all), [1, 2, 3]);
  assert.equal(JSON.stringify(eventSamples), before);
});

test("eventos desconocidos siguen filtrables y el texto compartido/exportado no se modifica", () => {
  const future = { ...event(4), kind: "future_event" };
  assert.equal(actualForum.eventText(future), "Prueba");
  assert.deepEqual(ids(eventFilters.filterEvents([future], { participant: "all", kind: "future_event", query: "" }, actualForum.eventText)), [4]);
  assert.equal(actualForum.eventText(eventSamples[1]), "Muestra de Alias repetido ha muerto · Nv 5");
});

const { SocialProfile } = load("src/app/social-profile.tsx", { "./ui": load("src/app/ui.tsx") });
const renderSocial = (profile) => require("react-dom/server").renderToStaticMarkup(require("react").createElement(SocialProfile, { profile }));
test("perfil social no muestra contactos no compartidos ni vinculación verificada para un usuario manual", () => {
  const profile = { bio: null, lookingForGroup: null, discord: { visibility: "hidden", username: "dato_no_compartido" } };
  const hidden = renderSocial(profile);
  assert(!hidden.includes("dato_no_compartido"));
  assert(!hidden.includes("Copiar usuario Discord"));
  assert(hidden.includes("Contacto no compartido"));
  const manual = renderSocial({ ...profile, discord: { visibility: "shared", username: "muestra_manual", source: "manual", status: "linked" } });
  assert(manual.includes("No verificado"));
  assert(!manual.includes("Cuenta vinculada"));
});

test("perfil social distingue fuente ausente, no vinculado, vinculado y error sin HTML arbitrario ni cuentas inferidas", () => {
  const fixtures = load("tests/fixtures/social-profile.ts").socialProfiles;
  assert(renderSocial(null).includes("todavía no están disponibles"));
  assert(renderSocial(fixtures.unlinked).includes("Cuenta no vinculada"));
  assert(renderSocial(fixtures.linked).includes("Cuenta vinculada"));
  assert(renderSocial(fixtures.error).includes('role="alert"'));
  assert(!renderSocial(fixtures.error).includes("Copiar usuario Discord"));
  const escaped = renderSocial({ ...fixtures.linked, bio: "<script>alert(1)</script>" });
  assert(!escaped.includes("<script>"));
  assert(escaped.includes("&lt;script&gt;"));
});
