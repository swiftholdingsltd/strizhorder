# Strizh Orders

Responsive React + TypeScript authentication UI, Supabase Auth, Hono Worker, Brevo auth email hook, and Yoola SMS OTP hook.

## Local development

```sh
npm install
npm run dev
```

Vite/Cloudflare serves the app at `http://localhost:5173`. Copy `.env.example` to `.env.local` and provide the Supabase project URL and publishable key. The legacy anon public key is also supported by Supabase, but the publishable key is preferred.

Create `.dev.vars` from `.dev.vars.example` for server-only provider credentials. Do not put Brevo, Yoola, Google client-secret, Supabase secret, or service-role keys in `VITE_*` variables or source files.

## Supabase Auth setup

1. In Supabase Auth settings, enable email and phone/password providers and set the app URL/redirect URL to the local origin and your production origin.
2. Configure the Google provider in Supabase Auth with the Google client ID and client secret. Add the Supabase callback URI shown in the provider settings to Google Cloud OAuth redirect URIs. The secret belongs in Supabase, not this app.
3. Create a Supabase **Send Email** HTTP Auth Hook at `/api/auth/hooks/send-email`. Store its generated hook secret as `SEND_EMAIL_HOOK_SECRET`. The Hono handler sends one-time codes through Brevo’s transactional email API; set a verified `BREVO_SENDER_EMAIL`.
4. Create a Supabase **Send SMS** HTTP Auth Hook at `/api/auth/hooks/send-sms`. Store its generated hook secret as `SEND_SMS_HOOK_SECRET`. The handler forwards Supabase-generated OTPs to Yoola SMS.
5. Deploy the Worker before registering hosted HTTP hook URLs. Local Supabase Auth cannot reach a localhost hook without a secure tunnel.

The Brevo handler uses the Brevo API key, not SMTP credentials. If configuring Supabase’s SMTP settings instead, Brevo requires a separate SMTP key (not an `xkeysib-` API key), plus a verified sender address.

Yoola provides a separate `verify-send`/`verify-check` OTP API, but those codes are generated and checked by Yoola. The Supabase Send SMS hook instead forwards Supabase’s own OTP using Yoola’s regular `send` endpoint, preserving Supabase Auth verification.

## Scope

Only the sign-in, sign-up, forgot/reset-password and code-verification auth states are included, followed by a minimal dashboard with logout. WhatsApp sign-in is shown disabled because Yoola SMS is not a WhatsApp identity provider; SMS-code sign-in uses the Yoola hook. No other app pages are included.

## Build and deploy

```sh
npm run build
npm run deploy
```

`npm run deploy` requires Cloudflare authentication and deploys the Worker plus static assets.
