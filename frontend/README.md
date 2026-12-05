# JobPilot AI — frontend integrat

Interfața React/Vite de pe `main` este conectată la backend-ul FastAPI de pe
`laza_backend`, păstrând shell-ul mobil, stilurile, navigarea și builderul colegului.
Codul frontend este JavaScript; toate apelurile HTTP sunt în `src/services/api.js`.

## Pornire locală

Pornește backend-ul pe portul 8000, cu cheia Anthropic numai în `backend/.env`.
Apoi, din `frontend/`:

```sh
npm ci
npm run dev
```

Deschide http://localhost:5173. Implicit, Vite trimite `/api/*` către
`http://127.0.0.1:8000`; aceeași configurație funcționează și prin adresa LAN
publicată de Vite. Opțional, copiază `.env.example` în `.env` și modifică
`API_PROXY_TARGET` (ținta proxy-ului local) sau `VITE_API_URL` (originea publică a
backend-ului). Repornește Vite după modificarea configurației.
Nu pune chei Anthropic în variabile `VITE_*`, care sunt publicate în browser.
Pentru producție setează `VITE_API_URL` la build sau configurează un reverse proxy
pentru `/api`; proxy-ul Vite de dezvoltare nu este un server de producție.

## Fluxuri conectate

- Profil local pentru testare, fără parolă sau JWT fictiv; sesiunea se păstrează
  în acest browser. Ieșirea închide sesiunea, fără a șterge datele backend-ului.
  Profilurile locale fără cont nu pot fi recuperate printr-o autentificare reală.
- Upload PDF/DOCX/TXT real, cu multipart boundary setat de browser.
- Import de text CV și un profil demonstrativ explicit (date fictive).
- Builder manual salvat prin `PUT /api/cv/profile` și interviu AI prin `/api/interview`.
- Proiectele, experiența, educația, rezumatul și linkurile se păstrează la editare.
- Catalog de joburi demonstrative etichetat și formular pentru anunțuri introduse
  de utilizator. Scorul inițial este o estimare de skill-uri, fără prag minim artificial.
- CV personalizat per job prin `/api/tailor-job`, cu scorul real returnat de AI.
  Nu se adaugă realizări sau tehnologii din mock-uri și nu se promite creșterea scorului.
- Export JSON al CV-ului personalizat; profilul Master rămâne neschimbat.
- Aplicații pregătite restaurate din dashboard, cu statusul `Pregătit`, și
  răspunsuri reale pentru formular prin `/api/answer-questions`.
- Erori vizibile și retry explicit. Nu există fallback ascuns la rezultate simulate.
  Rezultatele finalizate dintr-un batch se păstrează dacă un job ulterior eșuează.

Autentificarea reală, scraping-ul, PDF-ul și trimiterea efectivă a aplicărilor
rămân module viitoare ale echipei. Interfața nu marchează aplicațiile drept
trimise și nu cere parole pentru un serviciu de autentificare inexistent.

## Contracte

`src/services/contracts.js` adaptează camelCase-ul interfeței la JSON-ul FastAPI.
`MasterProfile` păstrează contractele existente, cu câmpurile opționale `summary`
și `links`; `Experience.kind` este `work` sau `project` (implicit `work`).
Educația rămâne o listă de string-uri: builderul folosește linii distincte pentru
instituție, diplomă, perioadă și realizări. Proiectele sunt experiențe `kind=project`.
Datele vechi fără câmpurile noi rămân valide.

Schemele și exemplele backend sunt în `backend/contracts/` și `backend/examples/`.
Regenerare din `backend/`: `python scripts/export_contracts.py`.

## Verificări

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Testele Node verifică adaptoarele și cererile HTTP. Testele Playwright rulează
la 375 px și desktop, cu API interceptat pentru rezultate deterministe și fără
consum de credite. Acoperă importul, builderul, interviul, personalizarea,
persistența la reload și erorile. O verificare separată a fost făcută prin browser
cu backend și Anthropic reale: import text → job introdus → tailoring → descărcare
JSON → răspunsuri formular → reload. Profilul temporar de test a fost eliminat.
