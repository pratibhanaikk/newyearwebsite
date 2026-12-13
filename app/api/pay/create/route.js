import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST() {
  const s = await getServerSession(authOptions);
  if (!s?.user?.email) return Response.json({ error: "auth" }, { status: 401 });

  const auth = Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
  ).toString("base64");

  const r = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${auth}` },
    body: JSON.stringify({
      amount: Number(process.env.PRICE_PAISE || 9900),
      currency: "INR",
      receipt: `rr_${Date.now()}`,
      notes: { email: s.user.email },
    }),
  });
  const o = await r.json();
  if (!r.ok) return Response.json(o, { status: 502 });
  return Response.json({ id: o.id, amount: o.amount, currency: o.currency, key: process.env.RAZORPAY_KEY_ID });
}
