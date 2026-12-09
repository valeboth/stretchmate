# StretchMate — Arhitectură cap-coadă

Dec 4, 2026 · @Valerian Both

## Rezumat și principii

StretchMate e o aplicație web (PWA) de stretching și mobilitate, inspirată de Gowod, găzduită integral pe Cloudflare free tier. O folosesc Valerian, soția lui și 2–3 prieteni apropiați, fiecare cu contul lui, aprobat manual prin Telegram. Documentul ăsta e specificația completă pentru Claude Code.

Aplicația are patru moduri de sesiune:

- **Daily** — rutină zilnică ce acoperă tot corpul în timp, cu accent pe postură.
- **Before** — mobilitate dinamică înainte de antrenament, țintită pe ce urmează să lucrezi.
- **After** — stretching static după antrenament, țintit pe ce ai lucrat.
- **Desk break** — 3 minute în picioare sau pe scaun, fără să te întinzi pe jos.

Deciziile de mai jos sunt fixe și nu se negociază în implementare:

1. **Selecție de la zero la fiecare sesiune.** Modul, intensitatea, timpul, echipamentul și zonele se aleg de fiecare dată. Aplicația nu ține minte și nu preselectează nimic din sesiunea anterioară.
2. **Timpul ales înseamnă timp de lucru efectiv.** 3, 7 sau 15 minute reprezintă suma duratelor exercițiilor; un exercițiu pe două părți contează dublu. Pauzele dintre carduri nu intră în calcul.
3. **Timerul pornește doar manual.** Fiecare exercițiu (și fiecare parte, la cele bilaterale) așteaptă ca utilizatorul să apese play.
4. **Un singur sunet: gongul de final.** Sună la sfârșitul fiecărui timer, inclusiv după prima parte a unui exercițiu bilateral. Pe Android se adaugă vibrație. Fără voce, fără bipuri de numărătoare.
5. **Doar online.** Fără mod offline, fără sincronizare locală. PWA-ul există doar pentru iconița de pe ecranul principal.
6. **Interfața e în română.** Exercițiile de stretching au nume în română și engleză, dar aplicația afișează numele în engleză (ca în Gowod), iar pașii și indicațiile în română; căutarea exercițiilor de sală merge în engleză, ca în dataset-ul sursă.
7. **Nu e aplicație medicală.** Un disclaimer scurt apare la prima utilizare și în setări: oprește-te dacă simți durere, aplicația nu înlocuiește un fizioterapeut.
8. **Temă închisă, mereu.** Interfața are fundal închis (inspirată de Gowod), cu verdele StretchMate ca accent; nu urmează tema sistemului.

## Stack tehnic și structura repo-ului

Totul rulează într-un singur Cloudflare Worker care servește și frontend-ul (Workers Static Assets), și API-ul, pe același domeniu. Un singur origin înseamnă cookie-uri de sesiune simple, fără CORS. Datele utilizatorilor stau în D1; exercițiile sunt fișiere JSON versionate în repo.

&#91;embedded content: arhitectura StretchMate · 1 Worker, 3 servicii externe\]

Telefonul vorbește doar cu Worker-ul; singura excepție sunt video-urile, încorporate direct de pe YouTube.

| Strat | Alegere | De ce |
| --- | --- | --- |
| Frontend | React + Vite + TypeScript + Tailwind | SPA ușor de construit de Claude Code, build static servit de Worker |
| PWA | `manifest.webmanifest` static + iconițe (fără service worker) | Iconiță pe ecranul principal; fără cache offline |
| API | Hono pe Cloudflare Workers | Routing mic și tipizat, făcut pentru Workers |
| Bază de date | Cloudflare D1, migrații cu `wrangler d1 migrations` | SQL simplu, free tier generos |
| Exerciții | JSON în `packages/content`, importat la build | Versionat în Git, revizuit prin commit-uri |
| Notificări admin | Bot Telegram, webhook către Worker | Aprobare conturi și comenzi admin |
| Anti-spam | Cloudflare Turnstile + rate limit în D1 | Protejează înregistrarea |
| Joburi periodice | Cron Trigger pe același Worker | Verificare săptămânală a video-urilor |
| Teste | Vitest | Generatorul are teste unitare obligatorii |
| Deploy | `wrangler deploy` din GitHub Actions la push pe `main` | Ca la proiectele anterioare |

Structura repo-ului e un monorepo pnpm, cu generatorul într-un pachet separat ca să poată fi testat izolat:

```
stretchmate/
├── apps/
│   └── web/                  # React SPA
│       ├── src/
│       │   ├── screens/      # Home, Setup, Session, Finish, History, Tests, Settings, Auth
│       │   ├── components/   # BodyMap (SVG), ExerciseCard, Timer, VideoModal, StreakBadge
│       │   ├── lib/          # api client, wakeLock, gong, vibrate
│       │   └── assets/       # gong.mp3, body-front.svg, body-back.svg
│       └── public/           # manifest, iconițe
├── worker/
│   ├── src/
│   │   ├── index.ts          # Hono app + static assets + cron handler
│   │   ├── routes/           # auth, session, history, tests, settings, telegram
│   │   ├── auth/             # pbkdf2, sessions, turnstile, rateLimit
│   │   └── telegram/         # sendMessage, webhook, comenzi admin
│   ├── migrations/           # SQL D1
│   └── wrangler.jsonc
├── packages/
│   ├── content/              # stretches.json, gym-exercises.json, zones.ts, activities.ts, gymMuscleMap.ts
│   └── generator/            # algoritmul de sesiuni + teste Vitest
├── scripts/
│   ├── import-gym-db.ts      # free-exercise-db → gym-exercises.json
│   ├── curate-videos.ts      # căutare YouTube + alegere manuală
│   └── validate-content.ts   # validează schema exercițiilor
└── .github/workflows/deploy.yml
```

## Conținut: zone, exerciții și activități

Toată aplicația vorbește un singur vocabular de 14 zone corporale. Manechinul, generatorul, body map-ul, exercițiile de sală și activitățile se traduc toate în aceste zone. Granulația e intenționat grosieră: suficientă pentru stretching, ușor de înțeles fără cunoștințe de anatomie.

### Zone corporale (`zones.ts`)

| id | Nume în UI | Pondere postură | Pe manechin |
| --- | --- | --- | --- |
| `neck` | Gât | 1.3 | față + spate |
| `shoulders` | Umeri | 1.0 | față + spate |
| `chest` | Piept | 1.3 | față |
| `upper_back` | Spate sus | 1.5 | spate |
| `lats` | Dorsali | 1.0 | spate |
| `lower_back` | Lombar | 1.2 | spate |
| `arms` | Brațe | 1.0 | față + spate |
| `forearms` | Antebrațe și încheieturi | 1.0 | față |
| `core` | Abdomen | 1.0 | față |
| `hips` | Șold (flexori și adductori) | 1.5 | față |
| `glutes` | Fesieri | 1.0 | spate |
| `quads` | Coapse față | 1.0 | față |
| `hamstrings` | Coapse spate | 1.2 | spate |
| `calves` | Gambe și glezne | 1.0 | spate |

Ponderea de postură favorizează zonele afectate de statul la birou. Valorile sunt inițiale și se ajustează după primele săptămâni de folosire.

Separat de zone există **zonele sensibile** (`sensitiveAreas`), folosite pentru „zone de evitat”: `knee`, `lower_back`, `shoulder`, `wrist`, `neck`, `hip`, `ankle`. Sunt articulații, nu mușchi, pentru că durerea apare de obicei acolo.

### Echipament

Vocabular fix: `wall` (perete), `chair` (scaun), `foam_roller` (rolă), `band` (bandă elastică), `yoga_block` (bloc), `stick` (baston/coadă de mătură), `bar` (bară de tracțiuni), `bench` (bancă). Un exercițiu fără echipament are lista goală și e mereu disponibil. Un exercițiu cu echipament apare doar dacă **toate** elementele lui au fost selectate.

### Schema unui exercițiu de stretching (`stretches.json`)

```json
{
  "id": "couch-stretch",
  "name": { "ro": "Stretch canapea", "en": "Couch stretch" },
  "kind": "static",
  "modes": ["daily", "after"],
  "zones": { "primary": ["hips", "quads"], "secondary": ["core"] },
  "stresses": ["knee"],
  "equipment": ["wall"],
  "bilateral": true,
  "position": "floor",
  "durationSec": 60,
  "difficulty": 2,
  "steps": ["Genunchiul din spate lângă perete, gamba sprijinită vertical pe perete.", "Piciorul din față în fandare, talpa pe sol.", "Ridică trunchiul și strânge fesierul piciorului din spate."],
  "cues": ["Nu arcui zona lombară."],
  "video": { "youtubeId": "XXXXXXXXXXX", "start": 12, "end": 41, "status": "ok", "checkedAt": "2026-12-04" }
}
```

Câmpul `feel` (obligatoriu, max. 120 de caractere) spune într-o propoziție unde trebuie simțită întinderea sau lucrul; apare pe card și în bibliotecă. Numele afișat e `name.en`, iar pentru exercițiile noi trebuie să fie numele din biblioteca Gowod.

Reguli pentru câmpuri:

- `kind`: `dynamic` (mișcare repetată) sau `static` (poziție ținută).
- `modes`: în ce moduri poate apărea. Un `dynamic` nu apare în `after`; un `static` lung nu apare în `before`. Desk cere `position` `standing` sau `chair`.
- `stresses`: zonele sensibile solicitate. Dacă utilizatorul are una dintre ele în „zone de evitat”, exercițiul e exclus.
- `durationSec`: 30, 45 sau 60, **per parte** pentru exercițiile `bilateral`.
- `video`: `null` până e curatoriat. `status` poate fi `ok`, `broken` sau `not_embeddable`; doar `ok` afișează butonul de video.

`scripts/validate-content.ts` verifică schema la fiecare build și oprește deploy-ul dacă un exercițiu e invalid (zonă necunoscută, echipament necunoscut, `dynamic` în `after` etc.).

**Ținta de conținut pentru v1: \~80 de exerciții.** Fiecare zonă are minimum 3 statice și 2 dinamice; desk are minimum 10; minimum 60% din exerciții nu cer echipament. Exercițiile se generează pe loturi, câte o zonă pe rând, și Valerian le revizuiește înainte de commit.

### Exerciții de sală (`gym-exercises.json`)

Sursa e [free-exercise-db](https://github.com/yuhonas/free-exercise-db): peste 800 de exerciții în JSON, publicate sub licența Unlicense (domeniu public), fiecare cu `primaryMuscles` și `secondaryMuscles`. `scripts/import-gym-db.ts` descarcă `exercises.json`, păstrează doar `id`, `name`, `primaryMuscles`, `secondaryMuscles`, exclude categoriile `stretching` și `cardio`, apoi traduce mușchii în zonele noastre:

| Mușchi în free-exercise-db | Zona StretchMate |
| --- | --- |
| neck | `neck` |
| traps, middle back | `upper_back` |
| lats | `lats` |
| lower back | `lower_back` |
| shoulders | `shoulders` |
| chest | `chest` |
| biceps, triceps | `arms` |
| forearms | `forearms` |
| abdominals | `core` |
| adductors | `hips` |
| abductors, glutes | `glutes` |
| quadriceps | `quads` |
| hamstrings | `hamstrings` |
| calves | `calves` |

Căutarea în UI e fuzzy, pe client (Fuse.js), pe numele în engleză. Un fișier mic `gym-aliases.json` adaugă denumiri uzuale care diferă de dataset (de exemplu „lat pulldown”, „rdl”, „seated cable row”), fiecare legat de un `id` din dataset.

### Activități (`activities.ts`)

Trei activități în v1, fiecare cu ponderi pe zone (valori inițiale):

| Activitate | Zone și ponderi |
| --- | --- |
| Alergare | gambe 2 · coapse spate 2 · șold 2 · coapse față 1.5 · fesieri 1.5 · lombar 0.5 |
| Bicicletă | coapse față 2 · șold 2 · coapse spate 1.5 · fesieri 1 · lombar 1 · gât 0.5 · spate sus 0.5 |
| Înot | umeri 2 · dorsali 2 · piept 1.5 · spate sus 1 · gât 0.5 · șold 0.5 |

## Modelul de date (D1)

D1 ține doar date de utilizator și de autentificare; exercițiile nu stau în baza de date. Nouă tabele de mai jos plus \`video\_status\` (descris la secțiunea despre video) acoperă tot v1, iar migrația inițială e `0001_init.sql`.

| Tabel | Ce ține |
| --- | --- |
| `users` | Conturi, starea aprobării, rolul de admin |
| `auth_sessions` | Sesiuni de login (doar hash-ul token-ului) |
| `password_resets` | Linkuri de resetare generate din Telegram |
| `rate_limits` | Contoare pe IP + rută pentru login și înregistrare |
| `user_settings` | Zone de evitat, acceptarea disclaimer-ului |
| `workout_sessions` | Fiecare sesiune: mod, timp, echipament, ținte, stare |
| `session_items` | Exercițiile din sesiune, în ordine, cu swap-uri |
| `zone_exposures` | Jurnal denormalizat: ce zone au fost întinse sau antrenate și când |
| `mobility_tests` | Rezultatele testelor de mobilitate |

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,                 -- uuid
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,         -- PBKDF2-SHA256$iter$salt$hash
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','revoked')),
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  approved_at TEXT
);

CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,         -- sha256(token); token-ul brut e doar în cookie
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,            -- +90 zile, prelungit la folosire
  last_seen_at TEXT NOT NULL
);

CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,            -- +1 oră
  used_at TEXT
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,                -- ex. 'signup:1.2.3.4'
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  avoid_areas TEXT NOT NULL DEFAULT '[]',   -- JSON: ['knee','lower_back']
  disclaimer_accepted_at TEXT
);

CREATE TABLE workout_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('daily','before','after','desk')),
  minutes INTEGER NOT NULL CHECK (minutes IN (3,7,15)),
  equipment TEXT NOT NULL,             -- JSON array
  input TEXT NOT NULL,                 -- JSON: { zones:[], gymExerciseIds:[], activities:[] }
  target_weights TEXT NOT NULL,        -- JSON: { hips: 3.5, calves: 2, ... } calculat
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress','completed','abandoned')),
  -- 0002: intensity TEXT NULL, 'calm' | 'standard' | 'dynamic', doar la daily
  local_date TEXT NOT NULL,            -- YYYY-MM-DD în fusul utilizatorului
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX idx_ws_user_date ON workout_sessions(user_id, local_date);

CREATE TABLE session_items (
  session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  duration_sec INTEGER NOT NULL,       -- per parte
  bilateral INTEGER NOT NULL,
  swapped_from TEXT,                   -- exercițiul înlocuit, dacă e cazul
  completed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, position)
);

CREATE TABLE zone_exposures (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  local_date TEXT NOT NULL,
  zone TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('stretched','trained')),
  amount REAL NOT NULL,                -- secunde întinse sau pondere antrenament
  session_id TEXT REFERENCES workout_sessions(id) ON DELETE CASCADE
);
CREATE INDEX idx_ze_user_date ON zone_exposures(user_id, local_date);

CREATE TABLE mobility_tests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  taken_at TEXT NOT NULL,
  results TEXT NOT NULL                -- JSON: { sit_and_reach: 2, deep_squat: 1, ... }
);
```

Reguli de scriere:

- `zone_exposures` se scrie o singură dată, la finalizarea sesiunii. Pentru fiecare exercițiu completat se adaugă un rând `stretched` per zonă (zona principală primește toată durata, cea secundară jumătate). Pentru before/after, input-ul (sală, activitate, manechin) produce rânduri `trained` cu ponderile calculate.
- Clientul trimite `local_date` și fusul orar (`Europe/Bucharest`) la crearea sesiunii, ca streak-ul să nu se rupă la miezul nopții UTC.
- O sesiune `in_progress` mai veche de 6 ore devine `abandoned` la următoarea citire; nu contează la streak și nu scrie `zone_exposures`.

## Generatorul de sesiuni

Generatorul e o funcție pură în `packages/generator`, apelată de Worker: primește intrările și istoricul, întoarce lista de exerciții. Fiind pură și cu seed explicit, aceeași intrare dă mereu aceeași sesiune, deci se poate testa complet cu Vitest.

```ts
generateSession({
  mode,            // 'daily' | 'before' | 'after' | 'desk'
  minutes,         // 3 | 7 | 15
  equipment,       // ['band', 'wall']
  input,           // { zones, gymExerciseIds, activities } — doar before/after
  avoidAreas,      // ['knee']
  history,         // zone_exposures din ultimele 21 de zile + ultimele 7 sesiuni (cea mai recentă prima)
  latestTest,      // ultimul test de mobilitate sau null
  seed,
}) → { items: [{ exerciseId, durationSec, bilateral, forZones }], totalSec, warnings }
```

### Pasul 1: bugetul de timp

Bugetul e `minutes × 60` secunde de lucru efectiv. Costul unui exercițiu e `durationSec`, dublat dacă e `bilateral`. Sesiunea e acceptată dacă totalul cade în toleranță: ±30 s la 7 și 15 minute, ±20 s la 3 minute.

### Pasul 2: filtrarea candidaților

Un exercițiu intră în pool doar dacă toate condițiile sunt adevărate:

1. `modes` conține modul cerut.
2. Tot echipamentul lui e în selecția utilizatorului.
3. Niciun element din `stresses` nu e în `avoidAreas`.
4. Pentru `desk`: `position` e `standing` sau `chair`.
5. Tipul: `before` doar `dynamic`, `after` doar `static`; la `daily`, intensitatea `calm` cere `static`, `dynamic` cere `dynamic`, iar `standard` le acceptă pe amândouă. Desk nu are intensitate.

### Pasul 3: ponderile pe zone

Pentru **before** și **after**, ponderile vin din ce a selectat utilizatorul, adunate între ele:

- zonă apăsată pe manechin: +3;
- exercițiu de sală: +2 pentru fiecare zonă principală, +1 pentru fiecare secundară;
- activitate: ponderile din `activities.ts`.

Zonele cu pondere 0 nu sunt țintite. Exemplu pentru antrenamentul de spate (lat pulldown, row, pullover, seated cable row, reverse fly, două exerciții de bicepși): cu datele din free-exercise-db, brațele adună cea mai mare pondere (8), pentru că bicepșii sunt mușchi secundar la toate tracțiunile, urmate de umeri (6), dorsali (5), spate sus (5), piept (2) și antebrațe (1), deci after-ul începe cu brațele.

Pentru **daily** și **desk**, ponderea fiecărei zone se calculează din istoric:

```
pondere(z) = postură(z) × datorie(z) × test(z) × antrenat(z)

datorie(z)  = 1 + 2 × min(zile de la ultimul stretch al zonei, 7) / 7   → între 1 și 3; niciodată întinsă = 3
test(z)     = 1.5 dacă ultimul test a ieșit slab pe zonă, 1.2 mediu, 1.0 bun sau fără test
antrenat(z) = 1.3 dacă zona a fost antrenată în ultimele 48 h, altfel 1.0
```

La `desk`, zonele `quads`, `glutes` și `core` primesc pondere 0, pentru că nu se lucrează bine de pe scaun.

### Pasul 4: selecția greedy

1. Ia zona cu ponderea rămasă cea mai mare.
2. Dintre candidații care au acea zonă ca principală și încap în bugetul rămas, alege-l pe cel cu scorul cel mai mare: suma ponderilor zonelor principale + 0.5 × suma celor secundare − 1.5 dacă a apărut în ultimele 2 sesiuni sau − 0.75 dacă a apărut în sesiunile 3–7 + un jitter mic din seed (±0.15), ca sesiunile să nu fie identice.
3. Scade ponderile zonelor acoperite (× 0.4 principale, × 0.7 secundare), ca următoarea alegere să meargă pe altă zonă.
4. Repetă până când bugetul rămas e sub cel mai ieftin candidat sau totalul e în toleranță.
5. Dacă rămân peste 30 s nefolosite și nimic nu încape, scurtează unul dintre exercițiile statice deja alese de la 60 la 45 sau 30 s.

Același exercițiu nu apare de două ori într-o sesiune. Dacă pool-ul nu poate acoperi țintele (prea puțin echipament, prea multe zone de evitat), generatorul completează cu zone vecine și întoarce un `warning` afișat discret în UI.

### Pasul 5: ordinea

Exercițiile se grupează după poziție: în picioare, apoi pe scaun, apoi pe jos. Așa nu te ridici și te așezi de mai multe ori. În interiorul fiecărui grup rămâne ordinea selecției. La `before`, exercițiile pentru zona cu ponderea cea mai mare vin primele.

Fiecare item întoarce și `forZones`, zonele pentru care a fost ales, afișate pe card ca „pentru: dorsali, brațe”.

### Swap

`swapItem(session, position, seed)` caută un înlocuitor în același pool filtrat, excluzând exercițiile deja în sesiune și pe cele înlocuite anterior în aceeași sesiune:

- **before, after, desk:** înlocuitorul trebuie să aibă cel puțin o zonă principală comună cu exercițiul înlocuit.
- **daily:** înlocuitorul vine din zonele cu ponderea rămasă cea mai mare, ca acoperirea pe termen lung să nu se strice.

Diferența de cost față de exercițiul înlocuit trebuie să fie de maximum 30 s; altfel durata se ajustează la 30, 45 sau 60 s. Dacă nu există niciun înlocuitor, butonul devine inactiv cu mesajul „nu mai sunt alternative”. Swap-ul e permis doar înainte de a porni timerul pe acel card. Butonul „Prea greu? Variantă mai ușoară” (doar la exercițiile cu dificultate peste 1) face swap cu un exercițiu de dificultate mai mică, cu o zonă principală comună, în același pool filtrat.

### Teste obligatorii (Vitest)

- Echipamentul și zonele de evitat sunt respectate în 1.000 de sesiuni generate aleator.
- Totalul e în toleranță pentru toate combinațiile mod × timp.
- `before` conține doar `dynamic`, `after` doar `static`, `desk` doar `standing` sau `chair`.
- Același seed dă aceeași sesiune.
- **Acoperire daily:** simulând zile consecutive de daily, toate cele 14 zone sunt întinse cel puțin o dată în 7 zile la 7 minute, în 4 zile la 15 minute și în 10 zile la 3 minute.
- Swap-ul nu repetă exerciții și respectă regulile de zonă.

## Fluxul aplicației și ecranele

O sesiune trece prin cinci ecrane: Home → Setup → Prezentare → Card/Timer (repetat pe exerciții) → Final. Nimic nu e preselectat în Setup, iar timerul pornește doar la apăsarea lui play.

### Ecrane

| Ecran | Conținut |
| --- | --- |
| Login / Înregistrare | Email + parolă; la înregistrare și nume afișat + Turnstile |
| În așteptare | „Contul tău așteaptă aprobare”, cu buton de reîncercare |
| Resetare parolă | Deschis din linkul trimis de admin; parolă nouă de două ori |
| Disclaimer | La prima intrare; trebuie acceptat o dată |
| Home | Streak mic sus (🔥 + număr de zile), rândul „Săptămâna asta: N zile active · M min”, patru butoane mari: Daily, Before, After, Desk break; legături către Istoric, Body map, Teste, Setări; banner discret când e timpul pentru test |
| Setup | Pașii de selecție, detaliați mai jos |
| Prezentare | Lista exercițiilor generate, timpul total, swap pe fiecare rând, buton Start |
| Card / Timer | Exercițiul curent și timerul lui |
| Final | Rezumat, mini body map cu zonele lucrate, streak actualizat |
| Istoric | Calendar lunar cu puncte pe zilele cu sesiuni + lista sesiunilor |
| Body map | Silueta față/spate colorată după cât de recent a fost întinsă fiecare zonă |
| Teste | Testele de mobilitate, evoluția lor și diferența față de testul anterior (↑ / ↓ / =) |
| Bibliotecă | Toate exercițiile: căutare după nume, filtre după zonă, echipament și tip; fiecare exercițiu cu instrucțiunea, „Unde simți”, pașii și clipul (deschisă din cardul „Bibliotecă” de pe Home) |
| Setări | Nume și email, zone de evitat (7 comutatoare), disclaimer, logout |

### Setup

Setup-ul e un flux cu câte un pas pe ecran (ca în Gowod): sus, un banner cu modul și rândul „Sesiune adaptată la:” cu iconița fiecărui pas; jos, butonul „Continuă” (la ultimul pas „Generează”), activ doar după ce pasul curent are o alegere. Nimic nu e preselectat.

| Mod | Pași |
| --- | --- |
| Daily | Intensitate → Timp → Echipament |
| Before / After | Timp → Echipament → Ținte |
| Desk break | Echipament (mereu 3 minute) |

1. **Intensitate (doar daily):** trei opțiuni, Calm (doar statice), Standard (amândouă), Dinamic (doar dinamice), fiecare cu o scurtă descriere.
2. **Timp:** 3, 7 sau 15 minute, ca rânduri mari.
3. **Echipament:** grilă de iconițe multi-select, toate debifate la început, plus „Fără echipament” care le debifează pe celelalte. La desk apar doar perete și scaun.
4. **Ținte (doar before și after):** trei tab-uri, combinabile:
   1. *Manechin:* silueta față/spate; apeși pe o zonă și se colorează, mai apeși o dată și se deselectează.
   2. *Exerciții de sală:* câmp de căutare cu autocomplete; fiecare exercițiu ales apare ca chip ce poate fi scos.
   3. *Activitate:* trei opțiuni, Alergare, Bicicletă, Înot.
5. Sub tab-uri apare un rezumat al zonelor rezultate, de exemplu „Dorsali • Spate sus • Brațe”. „Generează” e activ doar când există cel puțin o țintă.

### Card și timer

Cardul arată numele exercițiului, chip-urile `forZones`, durata, instrucțiunea explicită („Menține poziția 45 s pe fiecare parte” la statice, „Repetă lent mișcarea 30 s” la dinamice) și, la statice, un rând despre respirație, indicatorul de parte la cele bilaterale („partea stângă”), pașii și indicațiile, progresul („2 / 5”) și trei butoane: **Video** (doar dacă există video cu status `ok`), **Schimbă** (doar înainte de start) și **Start**.

1. La Start, cardul trece în modul timer: numărătoare mare, pauză/reluare, abandon.
2. La final sună gongul și, pe Android, vibrează telefonul (`navigator.vibrate(300)`).
3. Dacă exercițiul e bilateral și s-a terminat prima parte, cardul arată „Acum partea dreaptă” și așteaptă din nou Start.
4. Altfel, aplicația trece la cardul următor, fără să pornească timerul.
5. După ultimul exercițiu se deschide ecranul Final, care trimite `POST /complete`. Dacă cererea eșuează, apare un buton „Reîncearcă”; sesiunea rămâne în memorie până la succes.

Abandonul cere confirmare într-un dialog desenat în aplicație (nu `confirm()`) și marchează sesiunea `abandoned`.

Sub bara de progres, „‹ Anterior” și „Următorul ›” (pe ultimul card „Termină”) mută între carduri în orice mod, fără să marcheze exercițiul ca făcut; un exercițiu făcut arată „✓ Făcut” dacă revii la el. Dacă la final niciun exercițiu nu a fost făcut, sesiunea se marchează `abandoned` și nu se salvează.

### Detalii de implementare pentru timer

- **Timp corect în fundal:** timerul ține un timestamp `endsAt` și afișează `endsAt − now`, recalculat la fiecare frame și la `visibilitychange`. Nu numără cu `setInterval`, care e încetinit când tab-ul nu e vizibil.
- **Ecran aprins:** Screen Wake Lock cerut la Start și eliberat la final, la pauză și la abandon. Lock-ul se pierde când aplicația trece în fundal, deci se cere din nou la revenire dacă timerul merge. Unde API-ul lipsește, aplicația merge mai departe fără el.
- **Gongul:** un singur fișier scurt (`gong.mp3`), decodat cu Web Audio API la încărcare. Contextul audio se deblochează la primul tap pe Start (cerință iOS). Unde există, se setează `navigator.audioSession.type = 'playback'`, ca gongul să se audă și cu telefonul pe silențios pe iPhone.
- **Vibrația** se apelează doar dacă `navigator.vibrate` există; pe iPhone nu există și nu se întâmplă nimic.

### Video

Butonul Video deschide un modal peste card, ca trailerele din Cinemate. Iframe-ul se creează doar la deschidere și se distruge la închidere:

```
https://www.youtube-nocookie.com/embed/{youtubeId}?start={start}&end={end}&rel=0&playsinline=1&modestbranding=1
```

Video-ul e doar pentru învățare: nu pornește și nu oprește timerul. Apăsarea Start închide modalul dacă e deschis.

## Autentificare cu aprobare prin Telegram

Oricine are linkul își poate face cont cu email și parolă, dar contul devine activ doar după ce Valerian apasă Approve într-un mesaj de la botul de Telegram. Aprobarea e permanentă până la un `/revoke` explicit. Aplicația rulează pe `stretchmate.valegboth.win`.

### Înregistrare

1. Utilizatorul trimite email, nume afișat, parolă (minimum 10 caractere) și token-ul Turnstile.
2. Worker-ul verifică Turnstile pe server și limita de 5 înregistrări pe oră per IP.
3. Parola se hash-uiește cu PBKDF2-SHA256, 100.000 de iterații, salt de 16 octeți, stocată ca `PBKDF2-SHA256$100000$salt$hash`. 100.000 e plafonul impus de runtime-ul Workers; o valoare mai mare dă eroare în producție, deși merge local.
4. Contul se creează cu `status = 'pending'`. Dacă emailul există deja (comparat în forma canonică: litere mici, fără „+etichetă”, la Gmail și fără puncte — coloana `users.email_canonical`, migrația `0005`), răspunsul e 409 și aplicația spune clar că există deja un cont, cu trimitere la autentificare și la „Am uitat parola”. Pentru un grup mic de prieteni, claritatea e mai utilă decât ascunderea conturilor existente.
5. Botul trimite pe chat-ul admin: „Andrei (andrei@…) vrea cont”, cu butoanele inline ✅ Approve și ❌ Reject (`callback_data`: `approve:<userId>`, `reject:<userId>`).
6. Utilizatorul vede ecranul „În așteptare”.

Contul cu emailul din `ADMIN_EMAIL` e aprobat automat și primește `is_admin = 1`, ca să nu fie nevoie de un pas manual în baza de date la prima instalare.

### Webhook-ul Telegram

`POST /api/telegram/webhook` acceptă cereri doar dacă header-ul `X-Telegram-Bot-Api-Secret-Token` coincide cu secretul setat la `setWebhook`, iar `chat.id` e `ADMIN_CHAT_ID`. Orice altceva primește 403 și nu face nimic.

La Approve sau Reject, Worker-ul schimbă `status`, răspunde la `callback_query` și editează mesajul original în „✅ Aprobat: Andrei” sau „❌ Respins: Andrei”, ca butoanele să nu mai poată fi apăsate.

Comenzi admin în bot:

| Comandă | Efect |
| --- | --- |
| `/pending` | Listează conturile în așteptare, fiecare cu butoane Approve/Reject |
| `/users` | Listează conturile aprobate și data ultimei sesiuni |
| `/revoke <email>` | Status `revoked` și ștergerea tuturor sesiunilor acelui cont |
| `/reset <email>` | Generează un link de resetare valabil o oră și îl trimite înapoi în chat |
| `/checkvideos` | Rulează verificarea video-urilor (ca cron-ul) și răspunde cu rezultatul |

### Login și sesiune

1. Limită de 10 încercări la 15 minute per IP + email.
2. Contul trebuie să fie `approved`. Unul `pending` primește mesajul „În așteptare”; unul `rejected` sau `revoked` primește aceeași eroare ca o parolă greșită.
3. La succes se generează un token de 32 de octeți aleatori. În D1 se salvează doar `sha256(token)`; token-ul brut merge în cookie-ul `sm_session` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 90 de zile).
4. Sesiunea se prelungește la 90 de zile de la ultima folosire, cel mult o dată pe zi, ca să nu se scrie în D1 la fiecare cerere.
5. Middleware-ul verifică sesiunea și `status = 'approved'` pe toate rutele `/api/*`, cu excepția `/api/auth/*` și a webhook-ului.

### Resetare parolă

Pe ecranul de autentificare, „Am uitat parola” cere emailul și trimite cererea pe Telegram („Andrei (…) a uitat parola”, cu butonul 🔑 Trimite link); la apăsare, botul generează linkul și îl pune în mesaj, iar Valerian îl trimite pe WhatsApp. Răspunsul aplicației e același indiferent dacă emailul există (5 cereri pe oră per IP). Comanda `/reset <email>` rămâne pentru cazurile în care utilizatorul îi scrie direct. Pagina de resetare cere parola nouă; după salvare, token-ul e marcat folosit și toate sesiunile contului se șterg.

### Secrete (`wrangler secret put`)

`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `ADMIN_CHAT_ID`, `TURNSTILE_SECRET_KEY`, `ADMIN_EMAIL`. Variabile publice în `wrangler.jsonc`: `APP_URL`, `TURNSTILE_SITE_KEY`.

### Costul CPU al parolelor

Planul Workers Free permite 10 ms de CPU per cerere, iar PBKDF2 cu 100.000 de iterații depășește asta. Cloudflare tolerează depășiri rare, iar aici login-ul și înregistrarea sunt rare: sesiunile durează 90 de zile și sunt doar 5–6 conturi. În faza 3 se măsoară timpul real cu `wrangler tail`. Dacă cererile de login sunt oprite pentru depășire de CPU, soluția e planul Workers Paid (5 $/lună), nu scăderea iterațiilor.

## API-ul Worker-ului

Toate rutele sunt sub `/api`, primesc și întorc JSON și sunt validate cu Zod. Rutele marcate „sesiune” cer cookie-ul `sm_session` valid și un cont aprobat. Exercițiile nu au endpoint: frontend-ul le importă din `packages/content` la build.

| Metodă | Rută | Acces | Ce face |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | public | Creează cont `pending`, notifică pe Telegram |
| POST | `/api/auth/login` | public | Verifică parola, setează cookie-ul |
| POST | `/api/auth/logout` | sesiune | Șterge sesiunea curentă |
| POST | `/api/auth/forgot` | public | Trimite cererea de resetare pe Telegram (cu buton pentru link) |
| POST | `/api/auth/reset` | public + token | Setează parola nouă, șterge sesiunile |
| GET | `/api/me?localDate=2026-12-07` | sesiune | Nume, setări, streak curent și maxim (față de data locală a clientului), `testDue`, `avoidToConfirm` (zona pentru întrebarea de 14 zile), `brokenVideos` |
| PUT | `/api/settings` | sesiune | `avoidAreas` (zone de evitat), `confirmAvoid` (răspunsul „Da” la întrebarea de 14 zile), `acceptDisclaimer`, `localDate` |
| POST | `/api/sessions` | sesiune | Primește `mode`, `minutes`, `intensity` (obligatoriu la daily), `equipment`, `input`, `localDate`, `tz`; rulează generatorul; salvează și întoarce sesiunea |
| POST | `/api/sessions/:id/swap` | sesiune | Primește `position`; întoarce item-ul nou sau 409 dacă nu există alternative |
| POST | `/api/sessions/:id/complete` | sesiune | Primește pozițiile completate; scrie `zone_exposures`; întoarce streak-ul nou |
| POST | `/api/sessions/:id/abandon` | sesiune | Marchează sesiunea abandonată |
| GET | `/api/history?month=2026-12&localDate=2026-12-07` | sesiune | Sesiunile terminate din lună (exerciții, timp lucrat) și streak-ul, pentru calendar |
| GET | `/api/body-map?localDate=2026-12-07` | sesiune | Zilele de la ultimul stretch pentru fiecare zonă (`null` = niciodată) |
| GET | `/api/tests` | sesiune | Istoricul testelor de mobilitate |
| POST | `/api/tests` | sesiune | Salvează un test nou |
| POST | `/api/telegram/webhook` | secret Telegram | Approve/Reject și comenzile admin |

Cron-ul (`scheduled`, duminică la 04:00 UTC) nu are rută HTTP; e descris la secțiunea despre video.

Streak-ul se calculează la citire, nu se stochează: numărul de zile consecutive, terminate azi sau ieri, cu cel puțin o sesiune `completed`. Dacă azi nu ai făcut încă nimic, streak-ul de ieri rămâne afișat până la miezul nopții.

## Video-uri YouTube: curatoriere și verificare

Video-urile se aleg o singură dată, manual, cu ajutorul unui script local; aplicația nu caută nimic pe YouTube în timpul folosirii. Un cron săptămânal verifică apoi dacă video-urile alese mai există și mai pot fi încorporate.

### Scriptul de curatoriere (`scripts/curate-videos.ts`)

Rulează local, cu o cheie YouTube Data API v3 (`YOUTUBE_API_KEY` în `.env`, proiect Google Cloud gratuit).

1. Ia exercițiile din `stretches.json` cu `video: null` (sau pe cele cu un `id` dat ca argument).
2. Pentru fiecare, apelează `search.list` cu `q = "{name.en} stretch how to"`, `type=video`, `videoEmbeddable=true`, `maxResults=5`. Un search costă 100 de unități din cota zilnică de 10.000, deci cele \~80 de exerciții încap într-o singură zi.
3. Apelează `videos.list` (1 unitate) pentru durată și statusul de embed al candidaților.
4. Afișează în terminal titlul, canalul, durata și linkul fiecărui candidat.
5. Valerian alege un număr de la 1 la 5 sau `s` pentru skip, apoi introduce opțional secunda de start și de final.
6. Scriptul scrie câmpul `video` în `stretches.json` cu `status: "ok"` și data curentă. Modificarea ajunge în aplicație la următorul commit și deploy.

Criterii de alegere, afișate de script ca reamintire: video scurt (sub 3 minute) sau o porțiune clară dintr-unul lung, demonstrație vizibilă din profil, fără intro lung.

### Verificarea săptămânală (cron)

Pentru că JSON-ul din repo e static, cron-ul nu îl modifică. Rezultatele merg într-un tabel separat, care are prioritate față de câmpul `status` din JSON:

```sql
CREATE TABLE video_status (
  exercise_id TEXT PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok','broken','not_embeddable')),
  checked_at TEXT NOT NULL
);
```

1. Duminică la 04:00 UTC, Worker-ul ia exercițiile cu video `ok` din JSON, cel mult 40 pe rulare (planul Workers Free permite 50 de subrequest-uri), întâi pe cele neverificate sau verificate cel mai demult.
2. Pentru fiecare apelează `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={id}&format=json`, care nu consumă cotă API: 200 înseamnă `ok`, 401 sau 403 înseamnă `not_embeddable`, 404 înseamnă `broken`.
3. Scrie rezultatul în `video_status`.
4. Dacă cel puțin un video nu mai e `ok`, botul trimite pe Telegram lista exercițiilor afectate, ca Valerian să ruleze din nou scriptul pentru ele.
5. Comanda admin `/checkvideos` rulează aceeași verificare la cerere (rularea manuală a cron-ului) și răspunde și când totul e în regulă. Răspunsurile tranzitorii (429, 5xx) nu sunt înregistrate ca erori.

Modalul video are și el butonul Start: apăsarea lui închide modalul și pornește timerul.

`GET /api/me` întoarce și lista `brokenVideos`, iar frontend-ul ascunde butonul Video pentru acele exerciții. Cardul afișează oricum pașii în text, deci exercițiul rămâne utilizabil.

## Teste de mobilitate, zone de evitat, streak și body map

Aceste patru funcții alimentează generatorul sau motivația, dar niciuna nu e obligatorie: aplicația merge complet și fără teste, fără zone de evitat și cu streak zero.

### Teste de mobilitate

Cinci teste auto-evaluate pe o scară de 1 la 3, fără ruletă sau aparate. Fiecare nivel are o descriere clară în aplicație, iar scorul influențează zonele asociate prin multiplicatorul `test(z)` din generator. Dacă o zonă apare în mai multe teste, contează scorul cel mai slab.

| Test | 1 (slab) | 2 (mediu) | 3 (bun) | Zone influențate |
| --- | --- | --- | --- | --- |
| Sit-and-reach: așezat, picioarele întinse, încerci să atingi vârfurile | Nu treci de jumătatea tibiei | Atingi gleznele | Atingi sau treci de vârfuri | coapse spate, lombar, gambe |
| Flexia umerilor la perete: spatele lipit, brațele întinse ridicate | Mâinile nu ating peretele | Ating doar dacă lombarul se desprinde | Ating cu spatele lipit | umeri, dorsali, spate sus, piept |
| Deep squat: tălpile pe sol, la lățimea umerilor | Călcâiele se ridică sau cazi în spate | Cobori, dar cu trunchiul mult aplecat | Cobori cu trunchiul drept și călcâiele jos | gambe, șold, fesieri, coapse față |
| Rotație toracică: pe scaun, brațele încrucișate pe piept, rotești trunchiul | Umerii se rotesc puțin, sub un sfert de tură | Aproximativ 45° | Umerii ajung aproape perpendicular pe șolduri | spate sus, abdomen |
| Flexorii șoldului: pe spate, pe marginea patului, tragi un genunchi la piept | Coapsa celuilalt picior se ridică clar | Se ridică puțin | Rămâne pe pat | șold, coapse față |

Primul test e oferit opțional după prima săptămână de folosire (7 zile de la prima sesiune terminată). Apoi, la 28 de zile de la ultimul, pe Home apare un banner discret „E timpul pentru testul de mobilitate”, care poate fi închis (rămâne ascuns 7 zile, ținut doar în browser). Testul se face pas cu pas, câte un test pe ecran, și se salvează doar complet (toate cele 5 scoruri). Ecranul Teste arată fiecare test cu evoluția scorurilor în timp.

### Zone de evitat

În Setări sunt șapte comutatoare: genunchi, lombar, umăr, încheietură, gât, șold, gleznă. Ce e bifat exclude din generator toate exercițiile care au acea zonă în `stresses`. În Setup apare un rând mic „Eviți: genunchi”, cu link spre Setări, ca utilizatorul să știe de ce lipsesc unele exerciții.

O zonă bifată de peste 14 zile produce pe Home întrebarea „Încă eviți genunchiul?” cu butoanele Da și Nu. „Da” repornește numărătoarea de 14 zile, „Nu” scoate zona. Nu se dezactivează niciodată automat. Data de la care e bifată fiecare zonă stă în `user_settings.avoid_since` (migrația `0004`, JSON zonă → dată).

### Streak și calendar

Streak-ul apare doar pe Home, mic, lângă titlu: 🔥 + numărul de zile. Regula e cea de la secțiunea API: zile consecutive cu cel puțin o sesiune completă. Nu există notificări și nici mesaje de tip „ți-ai pierdut streak-ul”. Ecranul Istoric arată calendarul lunii, cu un punct pe fiecare zi cu sesiune, plus streak-ul maxim.

### Body map

O singură componentă `BodyMap` (SVG față și spate, câte un element `path` cu `data-zone` pentru fiecare dintre cele 14 zone) are trei moduri:

| Mod | Unde | Comportament |
| --- | --- | --- |
| `select` | Setup, tab-ul Manechin | Tap pe zonă = selectat/deselectat; zonele selectate în culoarea de accent |
| `coverage` | Ecranul Body map | Culoare după zilele de la ultimul stretch: 0–2 zile verde, 3–6 galben, 7+ sau niciodată gri |
| `mini` | Ecranul Final | Versiune mică, cu zonele lucrate în sesiunea curentă evidențiate |

Silueta e un contur continuu de om (line-art pe fundal închis, ca în Gowod), cu grupele mari de mușchi desenate în interior ca forme rotunjite; nu e anatomică la nivel de mușchi individual. Zonele care se văd pe ambele fețe (gât, umeri, brațe) sunt legate: un tap pe față selectează și zona de pe spate. Fiecare zonă are o țintă de tap de minimum 44 × 44 px pe telefon.

## Faze de implementare pentru Claude Code

Claude Code lucrează fază cu fază, în ordinea de mai jos, cu un commit (sau PR) la finalul fiecăreia și se oprește pentru confirmare înainte de faza următoare. Orice abatere de la deciziile fixe din prima secțiune se întreabă înainte, nu se decide pe parcurs.

1. **Schelet și deploy.** Monorepo pnpm, Worker cu Static Assets și Hono, migrația D1 `0001_init.sql`, workflow GitHub Actions, domeniul `stretchmate.valegboth.win`.
   - Gata când: o pagină goală React e servită de pe domeniu, iar un push pe `main` face deploy automat.
2. **Conținut de bază și generator.** `zones.ts`, schema și `validate-content.ts`, un lot inițial de 20 de exerciții acoperind toate zonele, generatorul complet cu testele lui.
   - Gata când: toate testele Vitest trec, inclusiv simularea de acoperire daily pe lotul inițial.
3. **Autentificare și Telegram.** Înregistrare, login, logout, middleware, botul cu Approve/Reject și comenzile admin, resetarea parolei, Turnstile, rate limit.
   - Gata când: în producție, un cont nou ajunge pe Telegram, e aprobat dintr-un tap și se poate loga; timpul CPU al login-ului e măsurat cu `wrangler tail` și notat în README.
4. **Sesiunea: daily și desk.** Home, Setup (timp și echipament), Prezentare, Card/Timer, Final, endpoint-urile de sesiune, swap, gong, vibrație, Wake Lock.
   - Gata când: un daily de 7 minute se face cap-coadă pe un Android și un iPhone, cu gong la fiecare final de timer, ecran aprins și pauză corectă la exercițiile bilaterale.
5. **Before și after.** Componenta `BodyMap` în modul `select`, importul free-exercise-db, căutarea cu Fuse.js și aliasurile, cele trei activități.
   - Gata când: selectând cele 7 exerciții de spate și bicepși din exemplul din document, after-ul începe cu zona cu ponderea cea mai mare și conține doar exerciții statice.
6. **Istoric, streak și body map.** Ecranul Istoric, streak-ul pe Home, `BodyMap` în modurile `coverage` și `mini`.
   - Gata când: după câteva sesiuni de test, culorile din body map și streak-ul corespund datelor din D1.
7. **Video.** `curate-videos.ts`, modalul YouTube, tabelul `video_status`, cron-ul săptămânal cu alertă Telegram.
   - Gata când: un video curatoriat se deschide pe card la porțiunea aleasă, iar un ID de video inexistent pus intenționat produce alerta pe Telegram la rularea manuală a cron-ului.
8. **Teste de mobilitate și zone de evitat.** Ecranul Teste, bannerul de 28 de zile, comutatoarele din Setări, întrebarea de la 14 zile, legătura cu generatorul.
   - Gata când: un scor de 1 la deep squat crește vizibil frecvența gambelor și șoldului în daily, iar genunchiul bifat elimină toate exercițiile cu `knee` în `stresses`.
9. **Finisare.** Manifest PWA și iconițe, disclaimer, accesibilitate de bază (contrast, ținte de tap, etichete).
   - Gata când: aplicația se instalează pe ecranul principal pe ambele telefoane și trece o săptămână de folosire reală fără erori blocante.

În paralel cu fazele 3–5, Valerian revizuiește restul de \~60 de exerciții generate pe loturi, câte o zonă pe rând. Simularea de acoperire din faza 2 se rulează din nou pe setul complet.

## Riscuri și ce rămâne în afara v1

Cel mai mare risc tehnic e CPU-ul de la hash-ul parolelor pe planul gratuit; celelalte sunt mici și au o soluție de rezervă clară.

| Risc | Impact | Ce facem |
| --- | --- | --- |
| PBKDF2 depășește 10 ms CPU pe Workers Free | Login-ul poate fi oprit | Se măsoară în faza 3; la nevoie, Workers Paid (5 $/lună) |
| Wake Lock lipsă sau instabil pe unele versiuni iOS | Ecranul se poate stinge în timpul unui exercițiu | Lock-ul se cere din nou la revenire; timerul rămâne corect datorită `endsAt` |
| Gongul nu se aude pe iPhone pe silențios | Utilizatorul nu observă finalul | `navigator.audioSession` unde există; altfel, timerul rămâne vizibil pe ecran |
| Video-uri șterse sau cu embed dezactivat | Butonul Video nu merge | Cron-ul săptămânal le ascunde și trimite alertă |
| Exerciții generate incorect sau periculoase | Execuție greșită | Revizuire manuală pe loturi; validator de schemă la build; disclaimer |
| Ponderile inițiale nu dau sesiuni echilibrate | Daily-ul favorizează aceleași zone | Ponderile stau în cod, ușor de ajustat; simularea de acoperire prinde dezechilibrele |

În afara v1, intenționat:

- mod offline și sincronizare locală;
- rutine salvate și favorite;
- memorarea selecțiilor anterioare din Setup;
- voce, bipuri de numărătoare sau alte sunete în afara gongului;
- notificări push și remindere;
- activități în afară de alergare, bicicletă și înot;
- conturi publice fără aprobare manuală.

### Surse

- [free-exercise-db](https://github.com/yuhonas/free-exercise-db), licență Unlicense, verificat la data documentului.
- [Limitele Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/): 10 ms CPU per cerere pe planul Free.
- Plafonul de 100.000 de iterații PBKDF2 în runtime-ul Workers, raportat în [notele de release ResolveHQ](https://github.com/mirza-rizvi/ResolveHQ/releases).
