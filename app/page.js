"use client";
import { useEffect, useRef, useState } from "react";
import { SessionProvider, useSession, signIn, signOut } from "next-auth/react";

const APP = "happynewyear";
const FREE = process.env.NEXT_PUBLIC_FREE_MODE === "true"; // true = Google sign-in only, no payment
const W = 1080, H = 1920;
const MAX_SECTIONS = 6, MAX_PER = 10, MAX_TOTAL = 60;
const PERIODS = ["january - february","march - april","may - june","july - august","september - october","november - december"];
const MONO = "ui-monospace, Menlo, Consolas, monospace";

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const uid = () => Math.random().toString(36).slice(2, 10);
const short = (s) => s.replace(/\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[a-z]*/gi, "$1");

// ---------- timeline ----------
const INTRO = 0.8, OUTRO = 1.6, POP = 0.25, MOVE = 0.6, CUT = 0.14; // CUT = seconds each photo shows
const holdFor = () => 1.0; // photos loop, so length no longer depends on photo count
// one clip per section: a window pops up, flips through its photos, then shrinks
// into the slot and stays on the last photo
function buildSteps(sections) {
  let t = INTRO;
  const steps = sections.map((s, si) => {
    const hold = holdFor(s.images.length);
    const st = { si, n: s.images.length, imgs: s.images.map((m) => m.img), label: s.label, hold, start: t };
    t += POP + hold + MOVE;
    return st;
  });
  return { steps, total: t + OUTRO };
}

// one grid slot per section (2 columns)
function slots(n) {
  const rows = Math.ceil(n / 2), cw = 420, ch = 350, gx = 60, mx = (W - 2 * cw - gx) / 2;
  const top = 340, gap = (H - top - 200 - rows * ch) / Math.max(rows, 1);
  return Array.from({ length: n }, (_, i) => ({
    x: mx + (i % 2) * (cw + gx), y: top + Math.floor(i / 2) * (ch + gap) + 50, w: cw, h: ch,
  }));
}

function cover(ctx, img, r) {
  const s = Math.max(r.w / img.width, r.h / img.height);
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  ctx.drawImage(img, r.x + (r.w - img.width * s) / 2, r.y + (r.h - img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
}

function draw(ctx, t, d, watermark) {
  const { sections, title, tagline, year } = d;
  const { steps } = buildSteps(sections);

  ctx.fillStyle = "#fdfdfb"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#161616"; ctx.textBaseline = "top"; ctx.font = `26px ${MONO}`;
  ctx.globalAlpha = clamp(t / 0.6);
  ctx.textAlign = "left"; ctx.fillText(title, 56, 150);
  ctx.textAlign = "center"; ctx.fillText(year, W / 2, 215);
  ctx.textAlign = "right"; ctx.fillText(tagline, W - 120, 190);
  const sl = slots(sections.length);
  ctx.font = `24px ${MONO}`; ctx.textAlign = "left";
  sl.forEach((r, i) => ctx.fillText(sections[i].label, r.x, r.y - 44));
  ctx.globalAlpha = 1;

  const big = { x: (W - 860) / 2, y: (H - 700) / 2, w: 860, h: 700 };

  steps.forEach((st) => {
    const u = t - st.start;
    if (u < 0) return;
    const s = sl[st.si];
    let r, a = 1, la = 1, kk = 0;
    if (u < POP) {
      const k = ease(u / POP), sc = 0.7 + 0.3 * k;
      r = { x: W / 2 - (big.w * sc) / 2, y: H / 2 - (big.h * sc) / 2, w: big.w * sc, h: big.h * sc }; a = k;
    } else if (u < POP + st.hold) {
      r = big;
    } else {
      const k = ease(clamp((u - POP - st.hold) / MOVE)); kk = k;
      r = { x: lerp(big.x, s.x, k), y: lerp(big.y, s.y, k), w: lerp(big.w, s.w, k), h: lerp(big.h, s.h, k) };
      la = 1 - clamp(k * 2.5);
    }
    // vibration: small jitter that fades out as the window lands in its slot
    const amp = 9 * (1 - kk);
    r = { ...r,
      x: r.x + amp * (Math.sin(u * 14 + st.si) + 0.25 * Math.sin(u * 23)),
      y: r.y + amp * (Math.cos(u * 17 + st.si) + 0.25 * Math.sin(u * 29)) };
    // fast cuts: loop through the photos while moving, then settle on the last one
    const cycling = u < POP + st.hold + MOVE * 0.85;
    const idx = cycling ? Math.floor(u / CUT) % st.n : st.n - 1;
    ctx.globalAlpha = a;
    cover(ctx, st.imgs[idx], r);
    if (la > 0) {
      ctx.globalAlpha = a * la; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 14;
      ctx.font = `300 76px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText(short(st.label), r.x + r.w / 2, r.y + r.h / 2);
      ctx.shadowBlur = 0; ctx.textBaseline = "top"; ctx.fillStyle = "#161616";
    }
    ctx.globalAlpha = 1;
  });

  if (watermark) {
    ctx.globalAlpha = 0.45; ctx.fillStyle = "#161616"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.font = `28px ${MONO}`; ctx.fillText(`made with ${APP} - preview`, W / 2, H - 110); ctx.globalAlpha = 1;
  }
}

function loadScript(src) {
  return new Promise((ok, no) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s);
  });
}

// ---------- app ----------
function App() {
  const { data: session, status } = useSession();
  const canvas = useRef(null);
  const playing = useRef(false);
  const [sections, setSections] = useState([{ id: uid(), label: PERIODS[0], images: [] }]);
  const [title, setTitle] = useState("how things have changed");
  const [tagline, setTagline] = useState("but not really");
  const [year, setYear] = useState("2026");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const active = sections.filter((s) => s.images.length); // empty sections are skipped in the video
  const total = sections.reduce((n, s) => n + s.images.length, 0);
  const data = { sections: active, title, tagline, year };
  const seconds = buildSteps(active).total;

  // keep the canvas showing the finished frame while editing
  useEffect(() => {
    if (playing.current || !canvas.current) return;
    draw(canvas.current.getContext("2d"), buildSteps(active).total, data, true);
  });

  const patch = (id, fn) => setSections((all) => all.map((s) => (s.id === id ? fn(s) : s)));
  const addSection = () =>
    setSections((s) => (s.length >= MAX_SECTIONS ? s : [...s, { id: uid(), label: PERIODS[s.length] || "", images: [] }]));
  const removeSection = (id) => setSections((s) => s.filter((x) => x.id !== id));
  const removeImage = (id, i) => patch(id, (s) => ({ ...s, images: s.images.filter((_, j) => j !== i) }));

  async function addImages(id, files) {
    const s = sections.find((x) => x.id === id);
    const room = Math.min(MAX_PER - s.images.length, MAX_TOTAL - total);
    if (room <= 0) { setMsg(`limit reached: ${MAX_PER} per section, ${MAX_TOTAL} in total`); return; }
    setMsg("");
    const imgs = await Promise.all(
      files.slice(0, room).map(async (f) => ({
        img: await createImageBitmap(f, { imageOrientation: "from-image", resizeWidth: 1600 }),
        url: URL.createObjectURL(f),
      }))
    );
    patch(id, (x) => ({ ...x, images: [...x.images, ...imgs] }));
  }

  // plays the animation on the canvas; if `record`, resolves with a video blob
  function play(record) {
    return new Promise((resolve) => {
      const c = canvas.current, ctx = c.getContext("2d");
      const snapshot = { sections: active, title, tagline, year };
      const { total: T } = buildSteps(active);
      let rec, mime, chunks = [];
      playing.current = true;
      const finish = (v) => { playing.current = false; draw(ctx, T, snapshot, true); resolve(v); };
      if (record) {
        mime = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
        rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8e6 });
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => finish({ blob: new Blob(chunks, { type: mime.split(";")[0] }), ext: mime.startsWith("video/mp4") ? "mp4" : "webm" });
        rec.start();
      }
      const t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        draw(ctx, Math.min(t, T), snapshot, !record);
        if (t < T) requestAnimationFrame(tick);
        else rec ? rec.stop() : finish();
      };
      tick();
    });
  }

  async function pay() {
    await loadScript("https://checkout.razorpay.com/v1/checkout.js");
    const o = await fetch("/api/pay/create", { method: "POST" }).then((r) => r.json());
    if (!o.id) throw new Error("Could not start payment");
    return new Promise((resolve) => {
      new window.Razorpay({
        key: o.key, amount: o.amount, currency: o.currency, order_id: o.id,
        name: APP, description: "1 video export",
        prefill: { email: session.user.email },
        handler: async (res) => {
          const v = await fetch("/api/pay/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(res) });
          resolve(v.ok);
        },
        modal: { ondismiss: () => resolve(false) },
      }).open();
    });
  }

  async function exportVideo() {
    try {
      if (status !== "authenticated") return signIn("google");
      setBusy(true); setMsg("");
      if (!FREE) {
        const { credits } = await fetch("/api/me").then((r) => r.json());
        if (!credits) { setMsg("opening payment..."); if (!(await pay())) { setMsg("payment not completed"); return; } }
      }
      setMsg("rendering - keep this tab open");
      const { blob, ext } = await play(true);
      if (!FREE) {
        const spend = await fetch("/api/me", { method: "POST" });
        if (!spend.ok) { setMsg("no export credit left"); return; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `${APP}-${year}.${ext}`; a.click();
      setMsg("done - your video was downloaded");
    } catch (e) { setMsg(e.message || "something went wrong"); }
    finally { setBusy(false); }
  }

  const ready = total >= 2;
  return (
    <>
      <header>
        <b>{APP}</b>
        {status === "authenticated"
          ? <span>{session.user.email} <button className="ghost" onClick={() => signOut()}>sign out</button></span>
          : <button className="ghost" onClick={() => signIn("google")}>sign in with google</button>}
      </header>
      <main>
        <section>
          <h1>turn your photos into a recap video</h1>
          <p className="sub">group photos into sections, preview free, pay only when you export.</p>

          {sections.map((s, si) => (
            <div className="sec" key={s.id}>
              <div className="slot">
                <input type="text" aria-label={`name of section ${si + 1}`} value={s.label}
                  onChange={(e) => patch(s.id, (x) => ({ ...x, label: e.target.value }))} />
                {sections.length > 1 && <button className="ghost" aria-label="remove section" onClick={() => removeSection(s.id)}>remove</button>}
              </div>
              <div className="thumbs">
                {s.images.map((m, i) => (
                  <div key={i}>
                    <img src={m.url} alt={`photo ${i + 1} in ${s.label}`} />
                    <button className="ghost" aria-label="remove photo" onClick={() => removeImage(s.id, i)}>x</button>
                  </div>
                ))}
              </div>
              <label className="drop">
                {s.images.length >= MAX_PER ? `${MAX_PER} of ${MAX_PER} photos` : "+ add photos to this section"}
                <input type="file" accept="image/*" multiple disabled={s.images.length >= MAX_PER || total >= MAX_TOTAL}
                  onChange={(e) => { addImages(s.id, [...e.target.files]); e.target.value = ""; }} />
              </label>
            </div>
          ))}
          <button className="ghost" disabled={sections.length >= MAX_SECTIONS} onClick={addSection}>+ add section</button>
          <p className="note">{total} of {MAX_TOTAL} photos used</p>

          <label>title<input type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>year<input type="text" value={year} onChange={(e) => setYear(e.target.value)} /></label>
          <label>tagline<input type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} /></label>
        </section>

        <section className="stage">
          <canvas ref={canvas} width={W} height={H} />
          <div className="row">
            <button className="ghost" disabled={!ready || busy} onClick={() => play(false)}>preview</button>
            <button disabled={!ready || busy} onClick={exportVideo}>
              {status === "authenticated" ? "export video" : "sign in to export"}
            </button>
          </div>
          <span className="note" role="status">{msg || (ready ? `video length about ${Math.round(seconds)} seconds` : "add at least 2 photos")}</span>
        </section>
      </main>
    </>
  );
}

export default function Page() {
  return <SessionProvider><App /></SessionProvider>;
}
