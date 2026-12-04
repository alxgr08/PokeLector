import { clearCookie, json, withCookie } from "@/lib/auth";

export async function POST() {
  return withCookie(json({ ok: true }), clearCookie());
}
