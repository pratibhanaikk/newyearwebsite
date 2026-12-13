# happynewyear

Photos in, short "how things have changed" recap video out (1080x1920, ~11-14 s).
Next.js 14 + Google sign-in (NextAuth) + Razorpay payments + Upstash Redis for credits.
Video is rendered in the visitor's browser (canvas + MediaRecorder), so hosting stays free/cheap.

## Free launch (Google sign-in only)
Set NEXT_PUBLIC_FREE_MODE=true. Only NEXTAUTH_*, GOOGLE_* are required; skip sections 2 and 3.
Set it to false and fill the Razorpay/Upstash values when you want to charge.

## Run locally
    npm install
    cp .env.example .env.local      # fill the values below
    npm run dev                     # http://localhost:3000

## 1. Google sign-in
1. console.cloud.google.com > new project > APIs & Services > OAuth consent screen (External), add your email as test user.
2. Credentials > Create credentials > OAuth client ID > Web application.
3. Authorized redirect URIs:
   - http://localhost:3000/api/auth/callback/google
   - https://YOUR-DOMAIN/api/auth/callback/google
4. Copy client ID / secret into GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
5. Before launch, "Publish app" on the consent screen so anyone can sign in.

## 2. Payments (Razorpay)
1. Create an account, Settings > API Keys > generate **test** keys. Test card: any future expiry, card 4111 1111 1111 1111.
2. Set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET. Price = PRICE_PAISE (9900 = Rs 99).
3. Complete KYC, then swap in live keys (rzp_live_...) to take real money.

## 3. Credits database (Upstash)
Create a free Redis DB at upstash.com, copy REST URL + token into the env file.

## 4. Deploy on Vercel
1. Push this folder to a GitHub repo.
2. vercel.com > Add New Project > import repo (framework auto-detected).
3. Add every variable from .env.example in Project > Settings > Environment Variables.
   Set NEXTAUTH_URL to your production URL, e.g. https://recapreel.vercel.app.
4. Deploy, then add that URL's callback to the Google OAuth client (step 1.3).
5. Optional: attach a custom domain in Vercel, update NEXTAUTH_URL + Google redirect URI.

## Known limits (and the upgrade path)
- Export is rendered client-side, so the "no watermark" gate is a soft paywall: a technical user
  could bypass it. To enforce it, render on a server (ffmpeg / Remotion on a worker) after the credit is spent.
- Recording runs in real time and needs the tab in the foreground. Safari/Chrome output MP4; Firefox outputs WebM.
- Add a Razorpay webhook (payment.captured) if you want to credit users who close the tab mid-payment.
- No background music yet; the sample has a sound toggle. Add an <audio> track and mix it into the captureStream.
