# JobPilot AI — consiliere, joburi în România și CV PDF

## Pornire

Pornește FastAPI în `backend/`:

```sh
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Cheia `ANTHROPIC_API_KEY` rămâne exclusiv în `backend/.env`.
Apoi, din `frontend/`:

```sh
npm ci
npm run dev
```

Interfață: http://localhost:5173. Swagger: http://localhost:8000/docs.
Vite trimite implicit `/api/*` către `http://127.0.0.1:8000`.
`API_PROXY_TARGET` schimbă proxy-ul local; `VITE_API_URL` configurează originea
publică a backend-ului. Nu pune chei Anthropic în variabile `VITE_*`.

## Fluxul actual

1. Utilizatorul completează datele de contact și rolul/locația în câmpuri predefinite.
2. Cele 8 etape acoperă contact, direcție, experiență, proiecte, voluntariat,
   studii, competențe și preferințe. AI-ul adaptează întrebările de detaliu.
   Bara de progres reflectă informațiile confirmate, inclusiv lipsa experienței
   sau omiterea explicită a unei secțiuni opționale. Nu presupune un domeniu IT.
3. Un CV existent poate fi încărcat ca PDF/DOCX/TXT sau introdus ca text.
   Agentul continuă cu întrebări bazate pe acel profil.
4. CV-ul se vede direct în aplicație ca PDF, cu două template-uri, zoom și
   descărcare. Documentul folosește Lato (SIL OFL) și suportă diacritice.
5. Căutarea pornește din ocupație și locație. Nu există catalog fictiv sau
   formular de introducere manuală a anunțurilor în fluxul principal.
6. Pentru un anunț cu descriere disponibilă, AI-ul generează un CV separat.
   Datele reale sunt selectate din profil; rezumatul personal folosește vocabularul
   utilizatorului și trece printr-o verificare suplimentară de susținere factuală.
7. Agentul pregătește candidatura folosind exemplele reale și exprimarea
   utilizatorului. Mesajul se poate copia, iar PDF-ul poate fi descărcat.
8. Utilizatorul deschide anunțul original și finalizează aplicarea pe platformă.
   Stadiul este actualizat manual, fără confirmări false de trimitere.

Nu promitem trecerea filtrelor ATS sau a detectoarelor AI. Stilul personal nu
înseamnă inventarea experienței ori a calificărilor.

## Surse și limite reale

- **Hipo:** pagini publice de căutare și descrieri structurate JobPosting.
- **BestJobs:** pagini publice de căutare și descrieri publice ale anunțurilor.
- **eJobs:** fluxul RSS public cu anunțuri recente. Unele pagini complete răspund
  cu 403; aplicația nu ocolește blocarea. Când nu există descriere completă,
  anunțul se poate deschide pe platformă, dar nu generăm un CV presupunând cerințele.
- **LinkedIn:** căutare directă pe platformă. Importul/aplicarea prin API necesită
  o integrare autorizată; nu sunt simulate în interfață.

Solicitările publice respectă robots.txt, folosesc cache de 5 minute și timeout.
Rezultatele lipsă nu sunt înlocuite cu date fabricate. Nu toate platformele oferă
filtrare publică exactă pe localitate; verifică locația în anunțul original.
Publicarea unui job în flux nu garantează că acesta rămâne disponibil pe site.

Acesta este un spațiu de lucru **local** cu profiluri persistente, nu un serviciu
public cu autentificare și protecție multi-tenant. Sesiunea rămâne în browser;
nu trimitem aplicații, emailuri sau date către angajatori automat. Pentru
lansare publică sunt necesare autentificare, control de acces și integrări de
platformă. API-ul Anthropic primește profilul pentru funcțiile AI solicitate.

## Contracte și verificări

`src/services/api.js` conține HTTP; `contracts.js` adaptează JSON-ul FastAPI.
Profilele includ preferințe profesionale, limbi, calificări și fragmentele
originale de exprimare (`writing_samples`). Acestea nu apar automat în PDF.
Scheme: `backend/contracts/`. Regenerare: `python scripts/export_contracts.py`.

```sh
npm run lint
npm run build
```

Pentru această revizie au fost folosite verificări limitate: lint, compilare,
build, randarea vizuală a template-urilor și un flux complet prin browser mobil
cu Anthropic și anunțuri reale dintr-un domeniu non-IT. Nu s-a rulat suita mare.
Testele de browser pentru vechiul flux demo au fost înlocuite cu două cazuri
adaptate noului onboarding; acestea folosesc API interceptat și nu consumă credite.

Modificările acestei revizii sunt numai locale; nu s-a făcut commit sau push.

## Întrebări structurate și pregătirea CV-ului

Telefonul este opțional dacă există email. Voluntariatul cere organizația și
activitățile, separat de munca plătită. Competențele sugerate depind de ocupație
și se adaugă doar prin confirmare; se pot scrie competențe proprii și limbi.
La 100%, „Creează CV-ul meu” revizuiește rezumatul și contribuțiile, le verifică factual și deschide
PDF-ul. Modern și Classic au ierarhie tipografică, secțiuni distincte și paginare.

Agentul folosește regulile din `backend/app/knowledge/career_quality.md`;
ghidul de întreținere este `.agents/skills/jobpilot-career-agent/SKILL.md`.
Verificare rapidă mobilă: `npm run test:e2e -- --project=mobile` (două cazuri).
