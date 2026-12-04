import { currentUser, fail, json } from "@/lib/auth";
import { CHANNEL, subscribeToken } from "@/lib/realtime";

export async function GET(request: Request) {
  if (!(await currentUser(request))) return fail("Sin sesión.", 401);
  try {
    const token = await subscribeToken();
    return json(token ? { enabled: true, channel: CHANNEL, ...token } : { enabled: false });
  } catch (error) {
    console.error(error);
    return json({ enabled: false });
  }
}
