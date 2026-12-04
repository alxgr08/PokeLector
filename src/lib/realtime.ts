// Avisos en tiempo real con Ably (opcional): el servidor publica cada muerte y el navegador la recibe por SSE.
// Sin ABLY_API_KEY la web funciona igual, pero solo se actualiza al abrirla o al volver a la pestaña.
// La app de Ably exige clientes identificados, así que tanto publicar como suscribirse usan tokens con clientId.
import { randomBytes } from "node:crypto";

export const CHANNEL = "cuadraloque";
const HOST = "https://main.realtime.ably.net";
type Token = { token: string; expires: number };

function key() {
  const value = process.env.ABLY_API_KEY;
  return value && value.includes(":") ? value : null;
}

async function requestToken(apiKey: string, clientId: string, operations: string[]): Promise<Token> {
  const keyName = apiKey.slice(0, apiKey.indexOf(":"));
  const response = await fetch(`${HOST}/keys/${encodeURIComponent(keyName)}/requestToken`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(apiKey).toString("base64"), "Content-Type": "application/json" },
    body: JSON.stringify({
      keyName,
      timestamp: Date.now(),
      nonce: randomBytes(16).toString("hex"),
      ttl: 3600000,
      clientId,
      capability: JSON.stringify({ [CHANNEL]: operations }),
    }),
  });
  if (!response.ok) throw new Error(`Ably token ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const details = (await response.json()) as Token;
  return { token: details.token, expires: details.expires };
}

let publisher: Token | null = null;

// Devuelve "ok", "off" (sin clave) o el error de Ably, para poder diagnosticarlo desde fuera.
export async function publish(name: string, data: unknown): Promise<string> {
  const apiKey = key();
  if (!apiKey) return "off";
  try {
    if (!publisher || publisher.expires - Date.now() < 60000) publisher = await requestToken(apiKey, "cuadraloque", ["publish"]);
    const response = await fetch(`${HOST}/channels/${CHANNEL}/messages`, {
      method: "POST",
      headers: { Authorization: "Bearer " + Buffer.from(publisher.token).toString("base64"), "Content-Type": "application/json" },
      body: JSON.stringify({ name, data: JSON.stringify(data), encoding: "json" }),
    });
    if (response.ok) return "ok";
    const detail = (await response.text()).slice(0, 200);
    console.error("Ably publish", response.status, detail);
    if (response.status === 401) publisher = null;
    return `error ${response.status}: ${detail}`;
  } catch (error) {
    console.error("Ably publish", error);
    return "error: " + (error as Error).message;
  }
}

// Token de solo lectura del canal para el navegador: la clave de Ably nunca sale del servidor.
export async function subscribeToken(clientId: string): Promise<Token | null> {
  const apiKey = key();
  return apiKey ? requestToken(apiKey, clientId, ["subscribe"]) : null;
}
