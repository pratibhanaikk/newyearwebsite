import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redis } from "@/lib/store";

async function who() {
  const s = await getServerSession(authOptions);
  return s?.user?.email || null;
}

// GET: how many video exports the user has paid for
export async function GET() {
  const email = await who();
  if (!email) return Response.json({ error: "auth" }, { status: 401 });
  const credits = Number((await redis(["GET", `credits:${email}`])) || 0);
  return Response.json({ credits });
}

// POST: spend one credit
export async function POST() {
  const email = await who();
  if (!email) return Response.json({ error: "auth" }, { status: 401 });
  const left = await redis(["DECR", `credits:${email}`]);
  if (left < 0) {
    await redis(["INCR", `credits:${email}`]);
    return Response.json({ error: "no credits" }, { status: 402 });
  }
  return Response.json({ credits: left });
}
