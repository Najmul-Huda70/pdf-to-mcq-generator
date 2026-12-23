import { after } from "next/server";
import { isAdmin, fail } from "@/lib/db";
import { work } from "@/lib/worker";

export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
  if (!cron && !isAdmin(req)) return fail("Unauthorized", 401);
  after(work);
  return Response.json({ started: true });
}
