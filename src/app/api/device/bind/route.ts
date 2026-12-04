import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";

// Asocia la ROM al Nuzlocke la primera vez que se juega. Otra ROM exige otro Nuzlocke.
export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const body = await readBody(request);
  const locke = await deviceLocke(body?.lockeId, user.id);
  if (!locke) return fail("No eres miembro de ese Nuzlocke.", 403);
  const romName = typeof body?.romName === "string" ? body.romName.trim().slice(0, 80) : "";
  const romKey = typeof body?.romKey === "string" && /^[0-9a-f]{40}$/.test(body.romKey) ? body.romKey : null;
  if (!romName || !romKey) return fail("Datos de ROM no válidos.");
  const [row] = await sql<{ rom_key: string | null; rom_name: string | null }>(
    `UPDATE locke_members SET rom_key = COALESCE(rom_key, $3), rom_name = COALESCE(rom_name, $4)
     WHERE locke_id = $1 AND user_id = $2 RETURNING rom_key, rom_name`,
    [locke.id, user.id, romKey, romName],
  );
  if (row.rom_key !== romKey)
    return fail(`«${locke.name}» ya lo juegas con la ROM «${row.rom_name}». Para otra ROM, elige o crea otro Nuzlocke.`, 409);
  return json({ ok: true, name: locke.name, status: locke.status });
}
