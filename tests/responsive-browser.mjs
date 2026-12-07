// Ejecutar con producción local iniciada. Solo intercepta APIs de localhost; nunca usa una DB.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const capturePreview = process.argv.includes("--captures");
const origin = new URL(process.env.POKELECTOR_TEST_URL ?? (capturePreview ? "http://127.0.0.1:3101" : "http://127.0.0.1:3100"));
assert(["127.0.0.1", "localhost"].includes(origin.hostname), "Usar únicamente servidor local de prueba");
const baseline = process.argv.includes("--baseline");
const output = resolve(".data/responsive-audit");
mkdirSync(output, { recursive: true });
const executable = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((path) => path && existsSync(path));
assert(executable, "Falta Chrome/Edge local; definir CHROME_PATH");

// Fixtures exclusivos de esta sesión headless: muestras sintéticas, no datos de ROM.
const now = "2026-12-06T12:00:00Z";
const users = Array.from({ length: 4 }, (_, index) => ({ id: index + 1, nick: `EntrenadorPrueba${index}`, trainer: "red", color: "azul", isAdmin: index === 0 }));
const locke = { id: 7, name: "NuzlockeDePruebaConNombreLargoSinEspacios", owner: users[0].nick, maxPlayers: 4, status: "closed", startedAt: now, members: 4, lives: 15, mode: "flexible", finishedAt: null, finishRequestedAt: null, winners: [] };
const members = users.map((user) => ({ ...user, deaths: 0, romName: "ArchivoDePruebaSinDatosRealesDeROM".repeat(3) }));
const party = Array.from({ length: 6 }, (_, index) => ({ slot: index + 1, pid: null, nickname: "Muestra de prueba", species: 0, speciesName: null, level: 1, down: false }));
const teams = users.map((user) => ({ ...user, romName: null, saveName: "Prueba", savedAt: now, uploadedAt: now, format: null, legal: null, showdown: null, issues: [], party, live: null, liveAt: null, liveClosedAt: null }));
const standings = {
  rules: { lives: 15, mode: "flexible", started: true, finished: false, winners: [] },
  players: users.map((user, index) => ({ ...user, seat: index + 1, medals: 0, deaths: 0, lives: 15, maxLives: 15, livesBonus: 0, livesRemoved: 0, progression: 0, pvp: 0, achievementPoints: 0, penaltyPoints: 0, total: 0, status: "activo", position: index + 1, tournamentsWon: 0, progress: [], achievements: [], penalties: [], cemetery: [] })),
  matches: [], places: [], achievementsList: [],
};
let scenario = "inicio";
let playersFailure = false;
let offlinePlayers = false;
let teamsFailure = false;
let apiRequests = 0;
function fixture(path, method) {
  if (path === "/api/me") return scenario === "registro" || scenario === "acceso"
    ? { status: 401, body: { error: "Sin sesión de prueba" } }
    : { body: { user: users[0], deaths: 0, device: { linked: false, lastSeen: null }, activity: [], champion: { owned: [], available: 0 } } };
  if (path === "/api/players" && method === "POST") return { body: { ok: true } };
  if (path === "/api/players") return playersFailure ? { status: 503, body: { error: "Jugadores no disponibles. Prueba de reintento." } }
    : { body: { players: scenario === "vacio" ? [] : users.map((user) => ({ ...user, online: true, inGame: false, seenAt: now })) } };
  if (path === "/api/lockes") return { body: { mine: [locke], invitations: [{ ...locke, id: 8 }], open: [{ ...locke, id: 9, status: "open", members: 2, requested: false }] } };
  if (path === "/api/lockes/7") return { body: { locke, members, pending: [], role: "owner", myRequest: null, canDelete: true, votes: [] } };
  if (path.endsWith("/teams")) return teamsFailure ? { status: 503, body: { error: "Equipo no disponible. Prueba de reintento." } } : { body: { teams } };
  if (path.endsWith("/standings")) return { body: standings };
  if (path.endsWith("/events")) return { body: { events: users.map((user) => ({ ...user, id: user.id, userId: user.id, kind: "game_join", at: now, data: {} })), total: 4, max: 5000 } };
  if (path === "/api/realtime") return { body: { enabled: false } };
  return { status: 404, body: { error: "API sin fixture de prueba" } };
}

const chrome = spawn(executable, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${resolve(output, `browser-${process.pid}`)}`, "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
let socket;
try {
  const endpoint = await new Promise((accept, reject) => {
    const timer = setTimeout(() => reject(Error("Chrome no inició DevTools en 15 s")), 15000);
    chrome.once("error", reject);
    chrome.stderr.on("data", (chunk) => {
      const match = chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) { clearTimeout(timer); accept(match[1]); }
    });
  });
  socket = new WebSocket(endpoint);
  await new Promise((accept, reject) => { socket.onopen = accept; socket.onerror = reject; });
  let counter = 0;
  const pending = new Map();
  const errors = [];
  const send = (method, params = {}, sessionId) => new Promise((accept, reject) => {
    const id = ++counter;
    const timer = setTimeout(() => { pending.delete(id); reject(Error(`Timeout: ${method}`)); }, 15000);
    pending.set(id, { accept: (value) => { clearTimeout(timer); accept(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const call = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) call?.reject(Error(message.error.message));
      else call?.accept(message.result);
    } else if (message.method === "Fetch.requestPaused") {
      const { requestId, request } = message.params;
      const url = new URL(request.url);
      if (url.origin === origin.origin && url.pathname.startsWith("/api/")) apiRequests++;
      const response = fixture(url.pathname, request.method);
      const respond = () => url.origin !== origin.origin || (offlinePlayers && url.pathname === "/api/players" && request.method === "GET")
        ? send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }, message.sessionId)
        : url.pathname.startsWith("/api/")
          ? send("Fetch.fulfillRequest", { requestId, responseCode: response.status ?? 200, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(response.body)).toString("base64") }, message.sessionId)
          : send("Fetch.continueRequest", { requestId }, message.sessionId);
      const command = scenario === "cargando" && url.pathname === "/api/me"
        ? new Promise((accept) => setTimeout(accept, 500)).then(respond) : respond();
      command.catch((error) => errors.push(error.message));
    } else if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.text + ": " + (message.params.exceptionDetails.exception?.description ?? ""));
  };
  const version = await send("Browser.getVersion");
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const command = (method, params) => send(method, params, sessionId);
  const evaluate = async (expression) => {
    const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, result.exceptionDetails?.text);
    return result.result.value;
  };
  const waitFor = async (expression) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await new Promise((accept) => setTimeout(accept, 50));
    }
    const shot = await command("Page.captureScreenshot", { format: "png" });
    writeFileSync(resolve(output, "failure.png"), Buffer.from(shot.data, "base64"));
    throw Error(`No apareció: ${expression}; excepciones: ${JSON.stringify(errors)}`);
  };
  const navigate = async (path) => {
    await command("Page.navigate", { url: "about:blank" });
    await command("Page.navigate", { url: new URL(path, origin).href });
  };
  const key = async (value, modifiers = 0) => {
    const code = { ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, Escape: 27, Enter: 13, Tab: 9 }[value];
    for (const type of ["keyDown", "keyUp"]) await command("Input.dispatchKeyEvent", {
      type, key: value, code: value, windowsVirtualKeyCode: code, modifiers,
      ...(type === "keyDown" && value === "Enter" ? { text: "\r", unmodifiedText: "\r" } : {}),
    });
  };
  const chooseComparison = async (index, prefix) => {
    await evaluate(`(()=>{const select=document.querySelectorAll('.comparison-choice select')[${index}];const option=[...select.options].find(option=>!option.disabled && option.value.startsWith(${JSON.stringify(prefix)}));if(!option)throw Error('Falta opción de prueba');select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  };
  await command("Page.enable");
  await command("Runtime.enable");
  await command("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  const results = [];
  if (capturePreview) {
    const select = async (selector, value) => {
      await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    };
    const participant = '.capture-filters label:nth-child(1) select';
    const route = '.capture-filters label:nth-child(2) select';
    const state = '.capture-filters label:nth-child(3) select';
    const preview = '.hero select';
    const contains = (text) => `(document.querySelector('.capture-log')?.textContent.includes(${JSON.stringify(text)}) ?? false)`;
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await command("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
      await navigate('/dev/capturas');
      await waitFor(contains('Zonas con registro: 3 de 4.'));
      // El HTML de esta vista es estático: esperar hidratación antes de emitir eventos sintéticos.
      await waitFor(`Object.keys(document.querySelector(${JSON.stringify(state)})).some(key=>key.startsWith('__reactProps'))`);
      assert(await evaluate("document.querySelectorAll('.capture-log > .capture-list > li').length===5"));
      assert(await evaluate("[...document.querySelectorAll('.capture-filters select')].every(el=>el.closest('label')?.textContent.length>0)"));
      await evaluate(`document.querySelector(${JSON.stringify(participant)}).focus()`);
      await key('Tab');
      assert(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(route)})`), 'Orden de foco de filtros');
      await select(state, 'dead');
      await waitFor("document.querySelectorAll('.capture-record').length===1");
      assert(await evaluate(contains('Muestra fallecida')));
      await select(state, 'all');
      await select(route, 'area:demo-b');
      await waitFor("document.querySelectorAll('.capture-record').length===2");
      await select(state, 'captured');
      await waitFor("document.querySelectorAll('.capture-record').length===1");
      assert(await evaluate(contains('Muestra de intercambio')));
      await select(route, 'unknown');
      await select(state, 'unknown');
      await waitFor("document.querySelectorAll('.capture-record').length===1");
      assert(await evaluate(contains('Estado no disponible')));
      await select(route, 'all');
      await select(state, 'all');
      await select(participant, '2');
      await waitFor(contains('Zonas con registro: 2 de 4.'));
      assert(await evaluate(`${contains('Muestra de huevo')} && !${contains('Muestra fallecida')}`));
      await select(participant, '1');
      await select(preview, 'empty');
      await waitFor(contains('Zonas con registro: 0 de 4.'));
      assert(await evaluate("document.querySelectorAll('.capture-record').length===0 && document.querySelectorAll('.capture-log > .capture-list > li').length===4"));
      await select(preview, 'unavailable');
      await waitFor(contains('historial persistente de capturas todavía no está disponible'));
      assert(await evaluate(`!${contains('Zonas con registro:')}`));
      await select(preview, 'data');
      await select(route, 'area:demo-a');
      await select(preview, 'catalog');
      await waitFor(contains('Catálogo y progreso no disponibles.'));
      assert(await evaluate(`document.querySelector(${JSON.stringify(route)}).value==='all' && document.querySelectorAll('.capture-record').length===5`));
      await select(preview, 'data');
      await select(route, 'all');
      await evaluate('document.fonts.ready');
      const layout = await evaluate('({viewport:document.documentElement.clientWidth,page:document.documentElement.scrollWidth})');
      results.push({ scenario: 'capturas', width, ...layout });
      if (width===320 || width===1440) {
        const shot = await command('Page.captureScreenshot', {format:'png', captureBeyondViewport:true});
        writeFileSync(resolve(output, `captures-${width}.png`), Buffer.from(shot.data,'base64'));
      }
      console.log(`Capturas ${width}px: filtros, participantes, historial vacío/fuente ausente/catálogo ausente correctos`);
    }
    assert.equal(apiRequests, 0, 'La vista aislada no debe consultar APIs');
  } else {
  const cases = [
    ["registro", "/", ".auth .trainer-grid"], ["acceso", "/", ".auth form"],
    ["inicio", "/", ".home-grid"], ["personaje", "/", ".home-grid"],
    ["foro", "/locke/7#foro", ".msg"], ["jugadores", "/locke/7#jugadores", ".party li"],
    ["clasificacion", "/locke/7#clasificacion", ".standings tbody tr"], ["gimnasios", "/locke/7#gimnasios", ".grid-table tbody tr"],
    ["torneos", "/locke/7#torneos", ".bracket"], ["configuracion", "/locke/7#configuracion", ".facts"],
  ];
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await command("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    for (const [name, path, selector] of cases) {
      scenario = name;
      // about:blank fuerza documento nuevo incluso si solo cambia el hash.
      await navigate(path);
      await waitFor(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (name === "acceso") await evaluate(`[...document.querySelectorAll('.auth .tabs button')].find(button => button.textContent.includes('Entrar')).click()`);
      if (name === "personaje") {
        await evaluate("document.querySelector('.profile-head button').click()");
        await waitFor("Boolean(document.querySelector('.character-setup'))");
      }
      await evaluate("document.fonts.ready");
      const layout = await evaluate(`({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth, offenders: [...document.querySelectorAll('body *')].filter(el => {const r=el.getBoundingClientRect(); return r.width && (r.right>document.documentElement.clientWidth+1 || r.left < -1)}).slice(0,8).map(el=>({tag:el.tagName, class:typeof el.className==='string'?el.className:'', width:Math.round(el.getBoundingClientRect().width)})) })`);
      results.push({ scenario: name, width, ...layout });
      if ((width === 320 && ["inicio", "registro", "torneos", "jugadores"].includes(name)) || (width === 1440 && name === "inicio")) {
        const shot = await command("Page.captureScreenshot", { format: "png" });
        writeFileSync(resolve(output, `${baseline ? "before" : "after"}-${name}-${width}.png`), Buffer.from(shot.data, "base64"));
      }
      console.log(`${name} ${width}px: página ${layout.page}px / disponible ${layout.viewport}px${layout.page > layout.viewport + 1 ? " DESBORDA" : ""}`);
      if (!baseline) {
        assert(await evaluate(`[...document.querySelectorAll('button')].filter(el=>el.getBoundingClientRect().width>0).every(el=>{const r=el.getBoundingClientRect();return r.width>=43.9 && r.height>=43.9})`), `Área táctil menor de 44 px: ${name}/${width}`);
        if (name === "inicio" && width <= 860) {
          await command("Emulation.setTouchEmulationEnabled", { enabled: true });
          const point = await evaluate("(()=>{const r=document.querySelector('.nav-toggle').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
          await command("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
          await command("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await waitFor("document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='true'");
          assert(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"), "El menú abierto desborda");
          await evaluate("document.querySelector('.top-nav a').focus()");
          await key("Escape");
          await waitFor("document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='false'");
          assert(await evaluate("document.activeElement===document.querySelector('.nav-toggle')"), "Escape no restauró foco");
          assert(await evaluate("getComputedStyle(document.activeElement).outlineStyle!=='none'"), "Foco no visible");
          await command("Emulation.setTouchEmulationEnabled", { enabled: false });
          await evaluate("document.querySelector('.skip-link').focus()");
          await key("Enter");
          await waitFor("document.activeElement.classList.contains('shell-content')");
        }
        if (name === "foro") {
          await evaluate("document.querySelector('[role=tab][aria-selected=true]').focus()");
          for (const [action, selected, target] of [["End", "Configuración", ".facts"], ["Home", "Foro", ".chat"], ["ArrowLeft", "Configuración", ".facts"], ["ArrowRight", "Foro", ".chat"]]) {
            await key(action);
            await waitFor(`Boolean(document.querySelector(${JSON.stringify(target)}))`);
            assert(await evaluate(`document.activeElement.getAttribute('aria-selected')==='true' && document.activeElement.textContent.includes(${JSON.stringify(selected)})`), `Navegación con ${action}`);
          }
          assert(await evaluate("[...document.querySelectorAll('[role=tablist]')].every(list=>list.querySelectorAll('[tabindex=\"0\"]').length===1)"));
          assert(await evaluate("[...document.querySelectorAll('[role=tab]')].every(tab=>document.getElementById(tab.getAttribute('aria-controls'))?.getAttribute('aria-labelledby'))"));
          assert(await evaluate("scrollX===0 && document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"), "Foco en pestañas provocó scroll global");
        }
        if (name === "clasificacion" && width <= 390) {
          await evaluate("document.querySelector('[role=region]').focus()");
          await key("ArrowRight");
          await waitFor("document.querySelector('[role=region]').scrollLeft>0");
          assert(await evaluate("scrollX===0"), "La tabla desplazó toda la página");
        }
        if (name === "acceso") {
          await evaluate("document.querySelector('.auth [role=tab][aria-selected=true]').focus()");
          await key("ArrowRight");
          await waitFor("Boolean(document.querySelector('.auth .trainer-grid'))");
          await key("Home");
          await waitFor("!document.querySelector('.auth .trainer-grid')");
        }
        if (name === "personaje") {
          await evaluate("document.querySelector('.picker [role=tab][aria-selected=true]').focus()");
          await key("End");
          await waitFor("Boolean(document.querySelector('.picker-note'))");
          assert(await evaluate("document.activeElement.textContent.includes('Campeón') && scrollX===0 && document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
        }
        if (name === "jugadores") {
          const beforeTools = apiRequests;
          await evaluate("document.querySelector('.pokemon-tools summary').focus()");
          await key("Enter");
          await waitFor("document.querySelector('.pokemon-tools details').open");
          assert(await evaluate("document.querySelector('.pokemon-tools details').textContent.includes('0 de 6') && !document.querySelector('.pokemon-tools details table')"), "Se inventó cobertura/tipado");
          await evaluate("document.querySelectorAll('.pokemon-tools summary')[1].click()");
          await chooseComparison(0, "1:");
          assert(await evaluate("[...document.querySelectorAll('.comparison-choice select')[1].options].some(option=>option.disabled && option.value===document.querySelector('.comparison-choice select').value)"), "Permite elegir el mismo Pokémon dos veces");
          await chooseComparison(1, "2:");
          await waitFor("Boolean(document.querySelector('.comparison-table'))");
          assert.equal(apiRequests, beforeTools, "Herramientas añadieron peticiones API");
          assert(await evaluate("[...document.querySelectorAll('.comparison-table tbody tr')].slice(4).every(row=>[...row.querySelectorAll('td')].every(cell=>cell.textContent==='No disponible')) && !document.querySelector('.comparison-bar')"), "Datos ausentes tratados como cero");
          assert(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"), `Comparador desborda a ${width}px`);
          if (width === 320 || width === 1440) {
            await evaluate("document.querySelector('.comparison-grid').scrollIntoView({block:'start'});scrollBy(0,-100)");
            const shot = await command("Page.captureScreenshot", { format: "png" });
            writeFileSync(resolve(output, `comparison-${width}.png`), Buffer.from(shot.data, "base64"));
          }
          const before = apiRequests;
          await evaluate("document.querySelector('.party-mon').focus()");
          await key("Enter");
          await waitFor("Boolean(document.querySelector('dialog[open]'))");
          assert.equal(apiRequests, before, "Abrir ficha generó una petición API adicional");
          assert(await evaluate("document.querySelectorAll('.pokemon-stats dd').length===6 && [...document.querySelectorAll('.pokemon-stats dd')].every(el=>el.textContent==='No disponible')"));
          assert(await evaluate("document.querySelector('dialog').textContent.includes('instantánea') && document.querySelector('dialog').contains(document.activeElement)"));
          await key("Tab");
          assert(await evaluate("document.querySelector('dialog').contains(document.activeElement)"), "El foco salió de la ficha");
          await key("Tab", 8);
          assert(await evaluate("document.querySelector('dialog').contains(document.activeElement)"), "Shift+Tab sacó el foco de la ficha");
          assert(await evaluate("(()=>{const el=document.querySelector('dialog'),r=el.getBoundingClientRect();return r.x>=-1 && r.y>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && el.scrollWidth<=el.clientWidth+1})()"), `Ficha desborda a ${width}px`);
          if (width === 320 || width === 1440) {
            const shot = await command("Page.captureScreenshot", { format: "png" });
            writeFileSync(resolve(output, `pokemon-${width}.png`), Buffer.from(shot.data, "base64"));
          }
          await key("Escape");
          await waitFor("!document.querySelector('dialog')");
          assert(await evaluate("document.activeElement===document.querySelector('.party-mon') && document.body.style.overflow!== 'hidden'"), "No se restauró foco/scroll al cerrar ficha");
        }
      }
    }
  }
  if (!baseline) {
    await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 900, deviceScaleFactor: 1, mobile: false });
    for (const state of ["cargando", "vacio", "error", "offline"]) {
      scenario = state;
      playersFailure = state === "error";
      offlinePlayers = state === "offline";
      await navigate("/");
      await waitFor(state === "cargando" ? "Boolean(document.querySelector('.shell-content [role=status]')) && document.querySelector('.shell-content').textContent.includes('Cargando')"
        : state === "vacio" ? "Boolean(document.querySelector('.people [role=status]')) && document.querySelector('.people').textContent.includes('No hay más jugadores')" : "Boolean(document.querySelector('.people [role=alert]'))");
      assert(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
      if (state === "cargando") await waitFor("Boolean(document.querySelector('.home-grid'))");
      else if (state !== "vacio") {
        playersFailure = false;
        offlinePlayers = false;
        await evaluate("document.querySelector('.people [role=alert] button').click()");
        await waitFor("Boolean(document.querySelector('.people-list')) && !document.querySelector('.people [role=alert]')");
      }
    }
    offlinePlayers = true;
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await waitFor("Boolean(document.querySelector('.people [role=alert]'))");
    assert(await evaluate("document.querySelectorAll('.people-list li').length===3"), "El error de refresco eliminó los datos anteriores");
    offlinePlayers = false;
    await evaluate("document.querySelector('.people [role=alert] button').click()");
    await waitFor("!document.querySelector('.people [role=alert]')");
    scenario = "jugadores";
    teamsFailure = true;
    await navigate("/locke/7#jugadores");
    await waitFor("Boolean(document.querySelector('.state-message[role=alert]'))");
    teamsFailure = false;
    await evaluate("document.querySelector('.state-message[role=alert] button').click()");
    await waitFor("document.querySelectorAll('.party li').length===6 && !document.querySelector('.state-message[role=alert]')");
    assert(await evaluate("document.querySelector('.player-detail').textContent.includes('Equipo del último guardado')"));
    await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    assert(await evaluate("[...document.querySelectorAll('.sprite.bw')].every(sprite=>getComputedStyle(sprite).animationName==='none')"));
    // Actualizaciones recibidas con el modal abierto, sin simular datos reales de ROM.
    teams[0].party = party.map((mon, index) => ({ ...mon, pid: index < 2 ? `0000000${index + 1}` : null }));
    await navigate("/locke/7#jugadores");
    await waitFor("document.querySelectorAll('.party-mon').length===6");
    await evaluate("document.querySelectorAll('.pokemon-tools summary')[1].click()");
    await chooseComparison(0, "1:00000001");
    await chooseComparison(1, "1:00000002");
    await evaluate("document.querySelectorAll('.party-mon')[1].click()");
    await waitFor("Boolean(document.querySelector('dialog[open]'))");
    teams[0].live = [{ ...teams[0].party[1], slot: 1, species: 2, nickname: "Alias actualizado", level: 22, down: true }, { ...teams[0].party[0], slot: 2 }];
    teams[0].liveAt = "2026-12-06T13:00:00Z";
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await waitFor("document.querySelector('dialog h2').textContent.includes('Alias actualizado') && document.querySelector('.pokemon-facts').textContent.includes('22')");
    assert(await evaluate("document.querySelector('dialog').textContent.includes('Equipo en vivo') && document.querySelector('dialog').textContent.includes('Debilitado')"));
    assert(await evaluate("document.querySelectorAll('.comparison-choice select')[0].value==='1:00000001' && document.querySelectorAll('.comparison-choice select')[1].value==='1:00000002' && document.querySelector('.comparison-table tbody tr td:last-child').textContent==='21'"), "Comparador perdió identidad/diferencia al actualizar");
    teams[0].live = [teams[0].live[1]];
    teams[0].liveAt = "2026-12-06T14:00:00Z";
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await waitFor("document.querySelector('dialog').textContent.includes('dejó de estar visible')");
    assert(await evaluate("document.querySelector('dialog').textContent.includes('selección inicial')"));
    assert(await evaluate("document.querySelectorAll('.comparison-choice select')[1].value==='unavailable' && document.querySelector('.comparison-table tbody tr td:last-child').textContent==='No disponible'"), "Comparador presentó un individuo sustituido como actual");
    await key("Escape");
    await waitFor("!document.querySelector('dialog')");
    assert(await evaluate("document.activeElement.getAttribute('role')==='tabpanel'"), "Sin tarjeta de origen no se restauró foco al panel");
    await evaluate("document.querySelector('.party-mon').click()");
    await waitFor("Boolean(document.querySelector('dialog[open]'))");
    teams[0].saveName = "Otro guardado de prueba";
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await waitFor("document.querySelector('dialog').textContent.includes('guardado o la ROM cambió')");
    await evaluate("document.querySelector('.dialog-header button').click()");
    await waitFor("!document.querySelector('dialog')");
    teams[0].showdown = "Texto de prueba de exportación\n";
    await navigate("/exportar");
    await waitFor("Boolean(document.querySelector('.team textarea'))");
    assert(await evaluate("!document.querySelector('.party-mon') && document.querySelector('.team textarea').value==='Texto de prueba de exportación\\n' && [...document.querySelectorAll('.team button')].some(button=>button.textContent.includes('Copiar para Showdown'))"), "Se alteró la vista/exportación existente");
    console.log("Ficha: seis anchos, teclado/Escape/foco, datos ausentes, cero API al abrir, actualización, reordenamiento, salida y cambio de guardado correctos");
    // Equivalente de layout de 1440 px con escala 200%; no sustituye zoom manual en un dispositivo real.
    await command("Emulation.setDeviceMetricsOverride", { width: 720, height: 450, deviceScaleFactor: 2, mobile: false });
    scenario = "inicio";
    await navigate("/");
    await waitFor("Boolean(document.querySelector('.home-grid'))");
    assert(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
    console.log("Teclado, touch emulado, áreas de 44 px, tablas, vacío, error/offline con reintento y reduced-motion: correctos");
  }
  }
  writeFileSync(resolve(output, `${capturePreview ? "captures" : baseline ? "before" : "after"}.json`), JSON.stringify({ browser: version.product, results, errors, interactionChecksCompleted: !baseline }, null, 2));
  assert.equal(errors.length, 0, errors.join("\n"));
  if (!baseline) assert(results.every((result) => result.page <= result.viewport + 1), "Desbordamiento global: revisar .data/responsive-audit/after.json");
  await send("Browser.close");
} finally {
  socket?.close();
  chrome.kill();
}
