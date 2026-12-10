# BrickVault 3D — Vizualizator LEGO 3D, Depozit & Studio MOC

Prototip interactiv 3D pentru pasionații de LEGO care îmbină **vizualizarea 3D după codul setului LEGO**, **managementul colecției (seturi + piese libere)** și un **Studio 3D de construcție MOC** în care poți construi fie strict din piesele pe care le deții, fie din întregul catalog LEGO.

## Funcționalități Principale

1. **Explorator Seturi & Vizualizator 3D (`Explorator Seturi`)**
   - Introduci codul unui set LEGO (ex: `10281`, `75192`, `10305`, `10497`, `42143`, `21325`, `10276`, `21318`) și primești imediat modelul 3D interactiv construit cărămidă cu cărămidă.
   - **Pași de asamblare**: slider interactiv + animație Play/Pause strat cu strat.
   - **Vedere Explodată** & **Rotire 360°** pentru a inspecta structura interioară.
   - **Lista completă de piese (BOM)** + buton **Adaugă în Depozitul Meu** și **Modifică / Remix în Studio 3D**.
   - Suport opțional pentru **Rebrickable API v3** (poți adăuga o cheie API gratuită în setările *Bazei de Date* pentru a căuta live oricare din cele 20.000+ seturi LEGO oficiale).

2. **Studio 3D — Constructor MOC (`Studio 3D`)**
   - Construcție 3D interactivă pe placă LEGO cu studs (`16×16` sau `24×24`), cu snapping precis pe grilă și înălțime de placă + preview translucid și detecție de coliziuni.
   - **Două moduri de piese**:
     - **Doar piesele mele**: folosește strict stocul din Depozitul tău (seturi deținute + piese libere), cu contor live de piese rămase.
     - **Toate piesele (Creativ)**: acces nelimitat la toate piesele și culorile LEGO, cu listă automată de **Piese lipsă** (shopping list) dacă depășești stocul propriu.
   - Unelte: **Plasează (`1`)**, **Colorează (`2`)**, **Pipetă (`3`)**, **Șterge (`4`)**, **Rotește 90° (`R`)**, **Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)**, **Salvează MOC**.

3. **Depozit & Colecție (`Depozit & Colecție`)**
   - **Seturile Mele**: evidența seturilor deținute și a pieselor cu care contribuie la stoc.
   - **Inventar Piese**: agregare automată (piese din seturi + piese libere), căutare, filtrare după culoare și adăugare rapidă de piese libere.
   - **Creații MOC salvate**: status automat (*Construibil 100%* vs *Lipsă X piese*) și reîncărcare directă în Studio 3D.

## Arhitectură & Bază de Date

- **Frontend & 3D**: React + TypeScript + Vite + **Three.js** (geometrii LEGO procedurale: cărămizi cu studs, plăci, tiles netede, pante 45°, cilindri, iluminare de studio și umbre PCF).
- **Bază de Date Locală**: **IndexedDB** (`BrickVault3D_DB`) cu persistență automată în browser pentru seturi, inventar de piese libere, creații MOC și setări + **Export / Import JSON** pentru backup.
- **API Extern (Opțional)**: integrare **Rebrickable API v3** (`src/services/rebrickable.ts`) pentru interogarea catalogului oficial LEGO.

## Pornire Locală

```bash
npm install
npm run dev
```

Deschide adresa locală afișată de Vite (de obicei `http://localhost:5173`).

## Configurare Cloud 100% Gratuită (Opțional)

### 1. Cloudflare Worker — Proxy & Cache LDraw OMR + Rebrickable (`worker/`)
```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put REBRICKABLE_API_KEY   # opțional
npx wrangler deploy
```
Copiază URL-ul rezultat (ex: `https://brickvault-api.<user>.workers.dev`) în **GitHub Repository Variables** ca `VITE_API_BASE_URL` (sau direct în aplicație la *Baza de Date*).

### 2. Supabase — Conturi & Sincronizare Telefon ↔ PC (`supabase/schema.sql`)
1. Creează un proiect gratuit pe [supabase.com](https://supabase.com).
2. Rulează scriptul [`supabase/schema.sql`](supabase/schema.sql) în **SQL Editor**.
3. Adaugă `VITE_SUPABASE_URL` și `VITE_SUPABASE_ANON_KEY` în **GitHub Repository Variables** (Settings → Secrets and variables → Actions → Variables) și relansează workflow-ul GitHub Pages.

