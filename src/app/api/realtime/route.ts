import { currentUser, fail, json } from "@/lib/auth";
import { getLocke, isMember } from "@/lib/lockes";
import { lockeChannel, subscribeToken } from "@/lib/realtime";

// Token para escuchar las muertes de un locke en curso; solo para sus miembros.
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const locke = await getLocke(Number(new URL(request.url).searchParams.get("locke")));
  if (!locke || locke.status !== "closed" || !(await isMember(locke.id, user.id))) return fail("No eres miembro de este Nuzlocke.", 403);
  try {
    const channel = lockeChannel(locke.id);
    const token = await subscribeToken(`web-${user.id}`, channel);
    return json(token ? { enabled: true, channel, ...token } : { enabled: false });
  } catch (error) {
    console.error(error);
    return json({ enabled: false });
  }
}
