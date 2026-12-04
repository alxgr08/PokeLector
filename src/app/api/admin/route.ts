import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user?.isAdmin) return fail("Solo el administrador.", 403);
  const users = await sql(
    `SELECT u.id, u.nick, u.is_admin AS "isAdmin", u.created_at AS "createdAt",
       (SELECT count(*)::int FROM deaths d WHERE d.user_id = u.id) AS deaths,
       (SELECT max(last_seen) FROM devices v WHERE v.user_id = u.id) AS "lastSeen"
     FROM users u ORDER BY u.created_at`,
  );
  return json({ users });
}
