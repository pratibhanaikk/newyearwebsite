import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redis } from "@/lib/store";

export async function POST(req) {
  const s = await getServerSession(authOptions);
  const email = s?.user?.email;
  if (!email) return Response.json({ error: "auth" }, { status: 401 });

  const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: g } = await req.json();
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${o}|${p}`)
    .digest("hex");

  if (!g || expected.length !== g.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(g)))
    return Response.json({ error: "bad signature" }, { status: 400 });

  // each payment can only be redeemed once
  const fresh = await redis(["SET", `pay:${p}`, email, "NX"]);
  if (!fresh) return Response.json({ error: "already used" }, { status: 409 });

  await redis(["INCR", `credits:${email}`]);
  return Response.json({ ok: true });
}
