# StretchMate

Aplicație PWA de stretching și mobilitate (inspirată de Gowod), pentru un grup mic de utilizatori aprobați manual.
Specificația completă e în `docs/ARCHITECTURE.md`. Citește-o integral înainte de orice fază și tratează-o ca sursa de adevăr.

## Cum lucrăm

- Implementăm pe faze, exact în ordinea din secțiunea „Faze de implementare” din `docs/ARCHITECTURE.md`.
- O fază = un branch + un PR (sau commit-uri clare pe `main` dacă îți spun asta). La final îmi arăți criteriul „Gata când” îndeplinit și te oprești.
- Nu începi faza următoare fără confirmarea mea.
- Faza curentă: **8 — Teste de mobilitate și zone de evitat**. Actualizează linia asta când trecem la altă fază.
- Dacă ceva din specificație e neclar sau pare greșit, întreabă. Nu inventa comportament nou.

## Decizii fixe (nu se schimbă fără să mă întrebi)

1. Setup-ul pornește mereu gol: nu memorăm și nu preselectăm modul, intensitatea, timpul, echipamentul sau zonele.
2. 3 / 7 / 15 minute = timp de lucru efectiv; exercițiile bilaterale contează dublu.
3. Timerul pornește doar la apăsarea Start, pentru fiecare exercițiu și pentru fiecare parte.
4. Singurul sunet e gongul de la finalul fiecărui timer; vibrație doar unde `navigator.vibrate` există.
5. Doar online: fără service worker de cache, fără IndexedDB, fără sincronizare offline.
6. UI în română; codul, numele de variabile și commit-urile în engleză.
7. În afara v1: rutine salvate, voce, notificări push, alte activități decât alergare/bicicletă/înot.

## Stack și convenții

- Monorepo pnpm: `apps/web` (React + Vite + TS + Tailwind), `worker` (Hono pe Cloudflare Workers + Static Assets), `packages/content`, `packages/generator`, `scripts`.
- TypeScript `strict` peste tot. Validare de input în API cu Zod.
- Textele de UI stau într-un singur fișier (`apps/web/src/i18n/ro.ts`), nu împrăștiate prin componente.
- Generatorul e o funcție pură cu seed explicit; orice schimbare în generator vine cu teste Vitest.
- Exercițiile sunt JSON în `packages/content`; `scripts/validate-content.ts` rulează în build și oprește deploy-ul la erori.
- Migrațiile D1 sunt fișiere numerotate în `worker/migrations`; nu modifica o migrație deja aplicată, adaugă una nouă.
- Secretele se pun doar cu `wrangler secret put`; nu scrie niciodată token-uri în cod sau în repo.
- PBKDF2 maximum 100.000 de iterații (plafonul runtime-ului Workers; local merge și peste, în producție nu).

## Comenzi

```bash
pnpm install        # pnpm 12 (vezi packageManager în package.json), Node >= 24
pnpm dev            # Vite (5173, proxy /api → 8787) + wrangler dev (8787, migrații D1 locale)
pnpm test           # Vitest în toate pachetele
pnpm typecheck      # tsc --noEmit în toate pachetele
pnpm validate       # validarea conținutului
pnpm curate-videos # local: alegerea video-urilor YouTube (cheia YOUTUBE_API_KEY în .env)
pnpm build          # validate + build web + wrangler deploy --dry-run
pnpm deploy         # build + wrangler deploy (în mod normal îl face GitHub Actions)
```

CI (`.github/workflows/deploy.yml`): `gitleaks` + typecheck/test/build pe fiecare PR și push; la push pe `main` aplică migrațiile D1 remote și face `wrangler deploy`.

## Repo public

- Repo-ul `valeboth/stretchmate` e public: nimic sensibil nu intră în Git (token-uri, `.env`, `.dev.vars`, ID-uri de chat, emailuri personale).
- `.gitignore` exclude `node_modules`, build-uri, `.wrangler/`, `.dev.vars*`, `.env*` (cu excepția `.env.example`) și `.claude/`.
- Înainte de orice commit verifici `git status` și conținutul fișierelor noi.
- CI rulează `gitleaks`; pe repo sunt active secret scanning și push protection.

## Ce NU faci fără să întrebi

- Nu adaugi dependențe mari (UI kits, state managers, ORM-uri) peste ce e în specificație.
- Nu schimbi schema D1, vocabularul de zone sau schema exercițiilor.
- Nu rulezi comenzi care modifică resurse Cloudflare de producție (D1 remote, secrete, DNS); îmi dai comanda și o rulez eu.
- Nu scrii exerciții de stretching noi „din burtă”: le generăm pe loturi și le revizuiesc eu înainte de commit.
