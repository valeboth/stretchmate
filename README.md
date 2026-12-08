# StretchMate

PWA de stretching și mobilitate pentru un grup mic de utilizatori aprobați manual prin Telegram. Rulează integral pe Cloudflare (un Worker cu Static Assets + D1) la https://stretchmate.valegboth.win.

Specificația completă: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Structura

| Director | Conținut |
| --- | --- |
| `apps/web` | React + Vite + Tailwind (SPA) |
| `worker` | Hono pe Cloudflare Workers, migrații D1, bot Telegram |
| `packages/content` | Vocabularul de zone, schema și exercițiile (JSON) |
| `packages/generator` | Generatorul de sesiuni (funcție pură, testată cu Vitest) |
| `scripts` | Validarea conținutului |

## Instalare pe telefon

Aplicația e o PWA (doar online, fără mod offline):

- **Android (Chrome):** deschide https://stretchmate.valegboth.win → meniul ⋮ → **Instalează aplicația** (sau „Adaugă pe ecranul de pornire”).
- **iPhone (Safari):** deschide site-ul → butonul de partajare → **Adaugă pe ecranul principal**.

## Dezvoltare locală

```bash
pnpm install
cp worker/.dev.vars.example worker/.dev.vars   # chei de test Turnstile; setează ADMIN_EMAIL
pnpm dev                                       # http://localhost:5173
pnpm test
pnpm build
```

Local, contul cu `ADMIN_EMAIL` e aprobat automat. Pentru alte conturi, fără bot configurat:

```bash
cd worker && pnpm exec wrangler d1 execute stretchmate --local --command "UPDATE users SET status='approved'"
```

## Video-uri

Video-urile se aleg local, o singură dată pe exercițiu:

```bash
cp .env.example .env        # pune YOUTUBE_API_KEY (YouTube Data API v3)
pnpm curate-videos          # toate exercițiile fără video
pnpm curate-videos cat-cow  # sau doar anumite id-uri
pnpm validate
```

Scriptul scrie câmpul `video` în `packages/content/stretches.json`; schimbarea ajunge în aplicație la următorul commit și deploy. Un cron săptămânal (duminică, 04:00 UTC) verifică video-urile prin oEmbed și trimite alertă pe Telegram; `/checkvideos` în bot rulează verificarea la cerere.

## Deploy

Push pe `main` → GitHub Actions rulează gitleaks, typecheck, teste și build, apoi aplică migrațiile D1 și face `wrangler deploy`.

Secretele Worker-ului se setează doar cu `wrangler secret put` (niciodată în repo): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `ADMIN_CHAT_ID`, `TURNSTILE_SECRET_KEY`, `ADMIN_EMAIL`. Secretele GitHub: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

## Costul CPU al login-ului

Parolele folosesc PBKDF2-SHA256 cu 100.000 de iterații (plafonul runtime-ului Workers). Planul Workers Free permite 10 ms CPU per cerere.

| Data | Cerere | CPU | Wall | Rezultat |
| --- | --- | --- | --- | --- |
| 2026-12-07 | `POST /api/auth/login` (producție) | 28 ms | 196 ms | `ok` |

Măsurat din Workers Observability (aceleași câmpuri `cpuTimeMs` / `wallTimeMs` pe care le afișează `wrangler tail`). Login-ul depășește limita de 10 ms, dar Cloudflare a tolerat cererea; login-urile și înregistrările sunt rare (sesiuni de 90 de zile, câteva conturi). Dacă apar cereri oprite pentru depășire de CPU, soluția e planul Workers Paid (5 $/lună), nu scăderea iterațiilor.
