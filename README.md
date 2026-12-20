# Andorra Skimo Bulletin 🏔️

A React-based avalanche route planning web application for ski-mountaineering in Andorra. Combines real-time avalanche bulletins from meteo.ad with ATES route data to provide intelligent route recommendations and safety assessments.

## ✨ Features

- **📊 Intelligent Route Ranking**: Multi-criteria scoring system (safety, snow quantity, exposed slopes)
- **🔍 Smart Search & Filtering**: Autocomplete route search with advanced filters
- **🏆 Top Recommendations**: Daily top 3 route suggestions based on current conditions
- **❄️ Real-time Snow Data**: Current avalanche bulletins and snow depth measurements with mantell threshold logic
- **🌤️ Live Weather Integration**: Real-time weather conditions at 2000m elevation from Open-Meteo API
- **💾 Smart Weather Caching**: 15-minute client-side caching to optimize API usage and performance
- **🤖 Automated Updates**: Hourly bulletin check (at :15); yearly refresh of the Visor copy (1 November)
- **📊 Advanced Snow Rating**: Mantell-based snow depth calculations with altitude interpolation
- **⚠️ Dangerous Slopes Detection**: Identifies and highlights routes with problematic slope orientations
- **📅 Smart Bulletin Selection**: Automatically uses most recent available bulletin data
- **📱 Responsive Design**: Works seamlessly on desktop, tablet, and mobile
- **🗺️ Route Map**: In-app map of each route with the official AR+I trail, numbered waypoints and the ATES terrain complexity layer, served from a local copy of the Visor catalogue
- **⛰️ Elevation Profile**: Altitude against distance, coloured by the ATES terrain under each stretch, with one cursor shared with the map
- **📥 GPX Download**: Trail and waypoints with altitude, built in the browser
- **🌡️ Weather Forecasting**: 48-hour weather predictions for better trip planning
- **🎯 Safety-First Scoring**: Penalizes routes with dangerous conditions in the final rating

## 🚀 Quick Start

### Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open browser to http://localhost:5173
```

### Production Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## 🏗️ Architecture

### Core Components

- **Hero Section**: Landing page with project statistics and call-to-action
- **Route Explorer**: Main interface with top picks and complete route listing
- **Smart Filters**: Advanced filtering by route name, zone, and safety ratings
- **Route Cards**: the day's stars next to the route name, verdict and safety/snow/quality tags under it, then ATES terrain and figures; compact layout that adapts to narrow cards (container query)
- **Weather Display**: Live conditions at 2000m with temperature, wind, and forecasts
- **Dangerous Slopes Indicator**: Visual warnings for routes with problematic orientations
- **Methodology Legend**: Interactive explanations of rating system and data sources
- **Mobile-Optimized Views**: Responsive cards and layouts for all screen sizes

### Data Sources & Automation

1. **meteo.ad/estatneu** - Official Andorra Meteorological Service
   - Avalanche bulletins and snow condition reports
   - Automated daily scraping at 4:05 PM Andorra time
   - Real-time snow depth and mantell altitude data
   - Avalanche danger levels by zone and orientation
   - Copyright: Servei Meteorològic d'Andorra

2. **visor.allaus.ad** - Andorra Recerca + Innovació (ARI)
   - ATES (Avalanche Terrain Exposure Scale) route classifications
   - Comprehensive route catalog with terrain complexity ratings
   - Route difficulty, altitude, and orientation data
   - Original ATES cartographic work: Centre d'Estudis de la Neu i la Muntanya d'Andorra (CENMA) & OBSA Observatori de la Sostenibilitat d'Andorra
   - Copyright: Andorra Recerca + Innovació

3. **open-meteo.com** - European Weather Service
   - Real-time weather data at 2000m elevation
   - Current temperature, wind conditions, and weather status
   - Today's and tomorrow's forecasts
   - Free API with 10,000 daily requests (3,000+ app visits supported)
   - Copyright: Open-Meteo.com

4. **GitHub Actions Workflow** - Automated data processing and deployment

### Technology Stack

- **Frontend**: React 19 with Vite 7; Leaflet 1.9 for the map, loaded on demand
- **Styling**: Tailwind CSS v3 (clean, gradient-free design)
- **Data**: Static CSV/JSON files served from public folder
- **Weather API**: Open-Meteo REST API with client-side caching
- **Deployment**: Static site generation for GitHub Pages, Vercel, Netlify, etc.

## ⭐ Rating system (since 2026-12-11)

The 0–5 index was retired: it never reached 5 and was confused with the 1–5 avalanche danger scale. Each route now gets three word ratings and a star summary. The calculation lives in `scripts/route_scales.py` and `scripts/snow_rules.py`; `src/utils/scales.js` mirrors the safety table for the methodology section, and both have tests with the same expected cells.

- **Seguretat** — `Precaució normal`, `Precaució extra`, `No recomanada`: ATES terrain × bulletin danger level, after the three zones of Avalanche Canada's Avaluator. A route with slopes facing the orientations flagged by the bulletin is read one danger level higher.
- **Neu** — `Sense neu`, `Neu justa` (5–10 cm), `Neu suficient` (15–20 cm), `Ben nevada` (25 cm or more) at the lowest point of the route.
- **Qualitat** — `Bona`, `Irregular`, `Dolenta` or unknown, read from the bulletin text with fixed sentence rules (no AI), scoped by sector, aspect and altitude. It only orders routes.
- **Estrelles** — 0 for `No recomanada` or no snow; otherwise safety (2/1) + snow (2/1/0) + quality (+1/−1), between 1 and 5, capped at 3 for `Precaució extra`.

Checked against the 170 bulletins of the 2025-26 season recovered from this repository's history: with snow on the route, 60% of route-days are `No recomanada`, 27% `Precaució extra` and 13% `Precaució normal`, because the bulletin flags most orientations on most days (91% of routes count as exposed). Without the exposed-slope rule the split would be 25/38/37. A five-star route existed on 17 of 170 days. The quality rules are the author's reading of the sentence catalogue and have not been validated in the field.

The daily CSV files keep the old numeric columns next to the new ones so the history stays comparable. `latest.json` is now `schema_version` 2.

## 📊 Route Ranking Algorithm (retired index, kept for reference)

Routes are ranked using a multi-criteria scoring system with advanced snow calculations:

### Rating Components
1. **Final Rating** (primary) - Overall recommendation score with safety penalties
2. **Safety Level** (secondary) - Terrain complexity + avalanche risk
3. **Snow Quantity** (tertiary) - Snow depth and conditions with mantell logic
4. **Exposed Slopes** (quaternary) - Problematic slope orientations

### Safety Penalties (NEW)
- Routes with dangerous slopes receive a -0.5 penalty to their final rating
- Ensures safer routes are recommended even if they have slightly lower base scores
- Dangerous slopes are clearly marked with warning indicators

### Snow Rating Logic
- **Below Mantell Altitude**: `rating_neu = 0` (no skiable snow)
- **Between Mantell & 1500m**: Linear interpolation from 0cm to actual snow depth
- **Above 1500m**: Standard altitude-based interpolation (1500m-2500m)
- **Dynamic Updates**: Automatically adjusts based on latest snow depth measurements

### Bulletin Selection
- Automatically finds and uses the most recent available bulletin file
- Searches through 30 days of potential data files
- Displays correct timestamp matching the actual data being shown
- Falls back gracefully if current day's data is not yet available

## 🎨 Design System

### Color Scheme
- **Primary**: Blue tones for headers, buttons, and navigation
- **Success**: Green for safe conditions and positive ratings
- **Warning**: Orange/yellow for caution conditions
- **Danger**: Red for dangerous conditions

### Visual Elements
- **Glassmorphism**: Semi-transparent cards with backdrop blur
- **Mountain Icons**: Weather and terrain-themed emojis (🏔️, ❄️, ⚠️, 🌬️, ✅)
- **Responsive Layout**: Mobile-first design with flexible grid system

## 📁 Project Structure

```
src/
├── App.jsx                   # Main application component
├── components/
│   ├── FilterPanel.jsx       # Search and filtering interface
│   ├── Legend.jsx            # Methodology and data sources
│   ├── RouteCard.jsx         # Route card: minimap, stars beside the name, tags, figures
│   ├── MiniMap.jsx           # Outline of Andorra with sectors and a route dot
│   ├── RouteList.jsx         # Route container component
│   ├── RouteDialog.jsx       # Route sheet: map, profile, description, GPX
│   ├── RouteMap.jsx          # Leaflet map: trail, waypoints, ATES terrain layer
│   ├── RouteProfile.jsx      # Elevation profile coloured by terrain
│   └── WeatherDisplay.jsx    # Weather conditions component
└── utils/
    ├── dataLoader.js         # CSV/JSON data loading
    ├── routeRanking.js       # Route analysis and sorting
    ├── scales.js             # Safety table shown in the methodology
    ├── visorRoutes.js        # Reads the local Visor copy; matches our routes to AR+I codes
    ├── terrain.js            # ATES classes, colours and point-in-polygon lookup
    ├── profile.js            # Profile distance, samples, missing altitudes
    ├── gpx.js                # GPX export
    ├── minimap.js            # Route point on the minimap
    ├── weatherService.js     # Open-Meteo API integration
    └── weatherCache.js       # Client-side weather caching

public/data/
├── latest.json               # Current bulletin and route ratings
├── routes.csv                # Our route catalogue (semicolon-separated)
├── butlleti_*.csv            # Daily ratings history
└── visor/                    # Copy of the public AR+I catalogue
    ├── catalogue.json        # Index and copy date
    ├── routes/<code>.json    # Trails, description and waypoints per route
    └── terrain.json          # ATES terrain polygons

src/data/
└── minimap.json              # Projected outline, sectors and route points (generated)

scripts/
├── update_bulletin.py        # Daily: bulletin, ratings, latest.json
├── build_minimap.mjs         # Minimap data from minimap_source.json, routes.csv and the Visor copy
├── sync_terrain.mjs          # ATES class of each route in routes.csv, from the Visor copy
└── update_visor.py           # Yearly: copy of the Visor catalogue

.github/workflows/
├── update-and-deploy.yml     # Hourly at :15 and on push: data, tests, build, deploy
└── update-visor.yml          # 1 November and on demand: refresh public/data/visor
```

## 🔧 Development Notes

### Data Format

**routes.csv** (semicolon-separated):
```csv
route_name;zona_meteo;difficulty;distance;elevation_gain
```

**Daily ratings** (comma-separated):
```csv
route_index_global,rating_neu,rating_perill,rating_vent,rating_final
```

### Browser Support
- Modern browsers with ES6+ support
- Clipboard API for route name copying
- CSS Grid and Flexbox for responsive layout

### Known Limitations

**Route access**: “Veure ruta i mapa” opens an in-app dialog with the selected official trail, description and waypoints, without requiring a second search. Links such as `#ruta-0` reopen that route and can be shared. The public Visor itself currently does not consume a route URL parameter (checked 2026-12-11); its external link opens the general map.

**Local copy of the Visor (since 2026-12-12)**: the dialog no longer asks visor.allaus.ad from the visitor's browser. `scripts/update_visor.py` copies the public catalogue into `public/data/visor/`: `catalogue.json` (index and copy date), `routes/<code>.json` (trails with elevation, description, waypoints) and `terrain.json` (the ATES terrain polygons). It uses the same public, anonymous GET endpoints as the Visor, standard library only, and writes nothing unless the whole download is valid, so a failed run keeps the previous copy. `.github/workflows/update-visor.yml` runs it once a year (1 November) and on demand; the daily workflow then publishes it. To refresh by hand: `python3 scripts/update_visor.py`. Copy of 2026-12-12: 128 routes, 306 terrain polygons, 2.4 MB. The waypoint table cannot be read whole (the server times out), so it is read one route at a time.

Route names and valleys are matched against that copy; variants are disambiguated with route metrics and the visitor is asked to choose when identity is ambiguous. No arbitrary first-match fallback is used. `tests/visorCopy.test.js` checks that each of our 121 routes finds exactly one trail in the copy. The truncated Banyell/Sorteny legacy name has a documented exact alias. Differences in published distance are shown explicitly.

**Terrain layer**: the map draws the ATES terrain complexity (simple, challenging, complex) under the trail, with the Visor's colours, a legend and a switch. It is AR+I's cartography, redistributed from this site: it needs their agreement. The avalanche danger of the day is not drawn on the map.

**Minimaps (since 2026-12-13)**: each route card shows a small outline of Andorra with the route's sector shaded and a dot where the route is; each sector card in “Tres sectors” shows the three sectors with its own highlighted. `scripts/build_minimap.mjs` (standard library only) writes `src/data/minimap.json` (under 7 kB, bundled) from `scripts/minimap_source.json`:
- outline of Andorra from OpenStreetMap (ODbL, via Nominatim), simplified to 92 points;
- the two sector boundaries, digitised from the zone map published with meteo.ad's bulletin and georeferenced with 11 summits of the AR+I copy (mean error about 50 m);
- one point per route: the middle of its AR+I main trail (summits often sit on the border or on a sector line).

Rerun it when `routes.csv` or the Visor copy changes; the yearly Visor workflow does it. `tests/minimap.test.js` checks that every route falls inside its own sector; only three border routes, where the simplified outline cuts the trail, are exempt.

**Route sectors (`zona_meteo`)**: the sector decides which danger level and snow depths apply to a route. They were first assigned per valley (a lookup table in `data/routes_corretgides.xlsx`, sheet `Hoja2`), but the bulletin's zone lines cross some valleys. On 2026-12-13 seven routes whose whole trail lies in another sector of meteo.ad's map were corrected in `public/data/routes.csv`: Alt del Cubil and Estany del Meligar (Cortals d'Encamp) Centre → Nord; the four Madriu routes (Refugi de Fontverd, the Fontverd–Perafita circular, Pic de la Maiana, Pic de Monturull) Centre → Sud; Pic de Roc Mélé i Pic de la Cabaneta (from the Pas de la Casa customs) Sud → Nord. `routes.csv` is the file the pipeline reads; the spreadsheet keeps the old per-valley values. Daily CSV files before that date used the old sectors.

**Route terrain (ATES class, since 2026-12-13)**: the ATES class of each route is AR+I's decision, and `public/data/routes.csv` carries it in two columns: `difficulty` in AR+I's words (`SIMPLE`, `CHALLENGING`, `COMPLEX`) and `terreny` in ours (`SIMPLE`, `EXIGENT`, `COMPLEX`), which sets the safety level and the card tag. Challenging is *Exigent*, as in the Visor's legend and the map layer. Until 2026-12-13 `terreny` had Exigent and Complex swapped: 65 complex routes were rated as exigent and 36 exigent ones as complex (plus Refugi de Fontverd, now simple, and four routes whose `difficulty` was out of date). The trails confirmed it: routes then tagged exigent crossed on average 18 % complex terrain, those tagged complex 5 %. `scripts/sync_terrain.mjs` (standard library only) copies AR+I's class from the Visor copy into both columns without touching anything else in the file; `tests/visorCopy.test.js` fails if any route has another class, and `update-visor.yml` runs the script after each refresh. Replaying March 2026 with the corrected classes changes the stars of a third of the route-days with a danger level (743 lower, 503 higher). Daily files before that date used the swapped classes; `data/routes_corretgides.xlsx` keeps them too.

**Waypoints**: every waypoint is a numbered pin on the map and carries the same number in the “Punts del recorregut” list. Opening a list entry highlights its pin and opens its popup; “Mostra’l al mapa” scrolls back to the map; clicking a pin opens its entry in the list.

**Methodology**: the “Amb criteri” section documents the full calculation again: terrain–danger matrix (ATES × bulletin level, after Avalanche Canada's Avaluator), snow index thresholds, the conservative orientation rule and the −0.5 adjustment. The matrix is computed in `Legend.jsx` with the same formula as `scripts/generate_butlleti_csv.py`.

**Elevation profile**: under the map, `RouteProfile.jsx` draws the altitude of the chosen trail (ascent, descent or variant) against distance, and fills the area under the line with the colour of the ATES terrain the trail crosses. The calculation is in `src/utils/profile.js` (distance, samples every 15 m, gaps) and `src/utils/terrain.js` (point-in-polygon lookup; the most severe grade wins where polygons overlap), both tested in `tests/profile.test.js`. One cursor is shared with the map: pointing at the profile moves a dot along the trail on the map, pointing at the trail on the map (within 30 px) moves the cursor on the profile, and the arrow keys step through it. The share of the trail in each terrain class is shown under the chart. AR+I stores altitude 0 where it has none: up to a quarter of a trail's points are estimated between their neighbours and the count is stated; beyond that no profile is drawn (13 of the 195 trails in the copy of 2026-12-12, mostly in the Illa valley). The profile length is the length of the drawn trail and can differ from the distance AR+I publishes for the route.

**GPX download**: the dialog offers “Descarrega el GPX”. The file is built in the browser (`src/utils/gpx.js`) from the AR+I geometry of the local copy already loaded for the map: one track per trail (main ascent first, then descents and variants) with elevation, plus the route waypoints. It carries AR+I attribution and no avalanche information. Points without a published altitude are written without `<ele>` (they used to be exported as 0 m). Nothing is stored or uploaded.

Leaflet 1.9.4 is loaded on demand from jsDelivr with integrity checks. The map displays AR+I route geometry, waypoints and ATES terrain on OpenStreetMap. Attribution remains visible. CDN or tile failures leave a readable fallback and a link to the official Visor.

### Privacy and third parties

Nothing is requested from a third party when the page opens: the font is bundled (`@fontsource-variable/dm-sans`), Google Analytics loads only after the visitor accepts the consent banner (`src/utils/consent.js`, choice kept in `localStorage`, withdrawable from the footer, which also removes Google's cookies), and the Open-Meteo forecast is requested when a visitor first opens a route's details. The map tiles (OpenStreetMap) and jsDelivr are requested when a route dialog is opened; the AR+I route data comes from this site's own copy. `public/privacitat.html` describes all of it; update that page before adding any new service.

### Search engines

`index.html` carries the canonical address, Open Graph tags, a sharing image (`public/og-image.jpg`) and `WebSite` structured data; `public/sitemap.xml` lists the two pages and `public/robots.txt` points to it.

**Public address: `https://skimoandorra.com/`** (domain bought at Namecheap, December 2026). It is written in five files: `index.html`, `public/sitemap.xml`, `public/privacitat.html`, `public/robots.txt` and `public/CNAME`. The site is deployed by GitHub Actions, so GitHub does **not** read `public/CNAME` to set the domain: the custom domain is set in the repository's Settings → Pages (the file is kept as a record and for other hosts). DNS at Namecheap: four `A` and four `AAAA` records for `@` to GitHub Pages (185.199.108–111.153 and 2606:50c0:8000–8003::153) and a `CNAME` for `www` to `jordiordonez.github.io.`; GitHub redirects `www` and the old `jordiordonez.github.io/andorra-skimo-bulletin/` address to the domain. The site is a single page, so routes have no address of their own and are not indexed individually.

### Interface

Catalan alpine visual identity; visible accent-insensitive search; sector, valley and ATES filters; numeric sorting; saved routes stored only in the browser; progressively loaded route cards. Bulletin validity and unknown danger levels remain explicit. Weather loads separately so it cannot delay the catalogue.

## ⚠️ Safety Disclaimer

This tool provides informational data only. Always:
- Consult official avalanche bulletins
- Use proper safety equipment
- Have appropriate mountaineering experience
- Check current weather conditions
- Inform others of your route plans

## 📊 Data Attribution & Sources

This application uses data from:

**Avalanche & Meteorological Data:**
- **Servei Meteorològic d'Andorra** (meteo.ad) - Official avalanche bulletins, snow depth measurements, and weather conditions; the sector boundaries of the minimaps follow its bulletin zone map
- All avalanche danger assessments and snow data are sourced from official Andorran meteorological services

**Route & Terrain Data:**
- **Andorra Recerca + Innovació (ARI)** via visor.allaus.ad - ATES route classifications and terrain complexity ratings
- Original ATES cartographic development by Centre d'Estudis de la Neu i la Muntanya d'Andorra (CENMA) and OBSA Observatori de la Sostenibilitat d'Andorra
- Route catalog includes difficulty ratings, altitude profiles, and orientation data

**Base Map:**
- **OpenStreetMap** - Route dialog background map and the outline of Andorra in the minimaps, © OpenStreetMap contributors, data under the Open Database License. See https://www.openstreetmap.org/copyright

**Weather Data:**
- **Open-Meteo.com** - Free European weather service providing real-time meteorological data
- Weather conditions at 2000m elevation across three Andorran zones (North, Centre, South)
- Current temperature, wind speed/direction, precipitation, and 48-hour forecasts

**Usage Compliance:**
- Data is used for non-commercial educational and safety purposes
- All original data remains property of respective institutions
- Users should always consult original official sources for authoritative information

## 📄 License

**Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)**

This project is licensed under CC BY-NC-SA 4.0, which means:

✅ **You CAN:**
- Use for personal, educational, and research purposes
- Share and redistribute the application
- Modify and build upon the work
- Use for avalanche safety education and training

❌ **You CANNOT:**
- Use for commercial purposes without explicit permission
- Sell or monetize the application or derivatives
- Remove attribution to original author and data sources

🔄 **ShareAlike Requirement:**
- Any modifications must be shared under the same CC BY-NC-SA 4.0 license
- Ensures safety tools remain freely available for public benefit

See LICENSE file for complete terms. For commercial licensing inquiries, please contact the author.

# GitHub Pages Enabled

## Qualitat de la neu i validació del butlletí

L'actualització es fa des de l'arrel d'`andorra-skimo-bulletin`:

```sh
python3 -m pip install -r requirements.txt
python3 scripts/update_bulletin.py
```

L'extractor valida dates, les tres taules de gruixos i les dues orientacions.
Una estructura inesperada provoca un error abans d'escriure cap fitxer. Les
seccions de text queden delimitades pels seus títols: una qualitat buida no es
completa amb text de Sorteny, una llegenda o informació d'una altra secció.
Si no es publica el grau de perill, les valoracions de perill i final són `null`.
L'absència d'un grau no equival al grau zero.

`public/data/latest.json` conté el butlletí i les valoracions de les 121 rutes en
una única resposta coherent. La web usa URLs relatives, compatibles amb local i
GitHub Pages. Els CSV diaris es conserven; la compatibilitat amb dades anteriors
només consulta el CSV de la data del butlletí. La vigència es comprova amb el
calendari d'Andorra. Amb dades caducades o desconegudes es pot explorar el catàleg,
però no es mostren recomanacions ni valoracions actuals. No s'inventen hores de
publicació: es mostren les metadades oficials.

### Activar la interpretació amb IA

1. A **GitHub → Settings → Secrets and variables → Actions**, afegiu el secret
   `OPENAI_API_KEY` del projecte d'OpenAI. No l'afegiu mai com a variable `VITE_*`.
2. Opcionalment, afegiu la variable `OPENAI_MODEL`. El valor per defecte és
   `gpt-6-luna` (substitut que indica OpenAI de `gpt-4.1-mini`, que es desconnecta
   el 14-01-2027), configurable sense modificar el codi.
3. Executeu **Actions → Update Data and Deploy → Run workflow** després de
   publicar aquests canvis. El butlletí es comprova cada hora (al minut 15); només
   es crida OpenAI quan el text del butlletí ha canviat.

En local, exporteu aquestes variables al procés de Python abans d'executar
`update_bulletin.py`. El programa no llegeix automàticament un fitxer `.env`.

La petició es fa amb [Responses API i Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs).
El [model configurable](https://developers.openai.com/api/docs/models/gpt-6-luna)
rep únicament el text públic de qualitat de la neu. La sortida en català inclou
un resum, suport textual (baix/mitjà/alt), tipus de neu i context de zona,
orientació, altitud o hora quan el text ho especifica. Cada condició porta un
fragment literal que el programa comprova contra l'original. La interpretació
continua sent una inferència del model; la comprovació de cites no garanteix
que totes les inferències siguin correctes. No genera una puntuació de seguretat
ni modifica les valoracions de les rutes.

Hi ha com a màxim una petició per execució, amb límit de sortida de 1.800 tokens.
Una resposta validada es reutilitza si coincideixen font, data, model i versió
del prompt. L'API té facturació pròpia; no s'ha activat ni fet cap petició real
durant aquesta revisió. Sense clau, amb text insuficient, refusos o errors de
l'API, es publica igualment el butlletí i s'indica l'estat de la interpretació.
La clau no es copia al JSON públic ni al codi del navegador.

### Verificació

```sh
python3 -m unittest discover -s tests -p 'test_*.py' -v
npm test
npm run lint
npm run build
```

Cal Node >=22.12 (el workflow utilitza Node 24). Les proves Python fan servir
HTML **sintètic**, no una còpia de l'HTML oficial. Cobreixen seccions buides,
canvis d'estructura, perill absent, cotes, errors HTTP, errors/refusos de la IA,
cites inventades, memòria cau i conservació de les dades anteriors. Les proves
JavaScript cobreixen vigència, lectura CSV i supressió de valoracions caducades.

Per verificar l'extractor amb una captura HTML real, sense xarxa ni despesa d'IA:

```sh
python3 scripts/scrapper_meteo_allaus.py --html /path/estatneu.html --output /tmp/butlleti-check.json
```

**Revisió del 11/12/2026:** s'ha consultat la [pàgina oficial](https://meteo.ad/estatneu),
que mostrava un butlletí elaborat el 10/12/2026 a les 16:32, vàlid fins al
12/12/2026, amb la secció de qualitat buida. La connexió HTTP directa de
l'entorn de desenvolupament no ha pogut resoldre el domini; per tant falta
validar l'execució del scraper sobre l'HTML real actual. No s'han substituït
les dades històriques del repositori per dades simulades.

Comprovacions locals d'aquesta revisió: proves Python i JavaScript superades,
validació sintàctica de tots els mòduls del frontend, bundle JavaScript amb
esbuild i quatre escenaris de renderització React superats. `npm ci` no s'ha
pogut completar perquè falten paquets a la memòria cau i l'entorn no té accés
al registre; `npm run build` queda pendent amb les dependències exactes del
lockfile. La comprovació esbuild utilitza dependències locals de verificació i
no substitueix el build Vite de producció. No s'ha fet cap desplegament.

Quan es publica codi (`push`), `scripts/check_openai.py` comprova també la clau
i la sortida estructurada amb una petició curta de text sintètic. Aquesta prova
pot consumir tokens, però no desa ni publica dades de prova; no s'executa en
les actualitzacions diàries programades. Un error genera un avís i no impedeix
publicar les dades oficials. També es pot executar manualment amb les variables
d'entorn configurades.

**Revisió de l'11/12/2026 (tarda):** completat el que quedava pendent.

- L'extractor s'ha executat sobre l'HTML real de [meteo.ad/estatneu](https://meteo.ad/estatneu)
  baixat aquell dia: dates, tres taules de gruixos i dues orientacions llegides
  correctament. El butlletí no publicava grau de perill ni text de qualitat (no
  hi havia prou neu), i així consta a `validation`.
- `scripts/update_bulletin.py` executat de veritat: `latest.json` generat amb
  les 121 rutes. Sense text de qualitat, la IA queda en `insufficient_text` i no
  es fa cap petició.
- `npm ci`, `npm test` (24 proves), `npm run lint` i `npm run build` superats
  en una còpia fora de OneDrive. Amb Node 22.11 el build funciona però Vite
  avisa: cal Node 22.12 o superior.
- Exportació GPX provada amb les 128 rutes del catàleg públic d'AR+I: totes
  generen XML vàlid amb altitud.
- Pendent: la interpretació amb IA no s'ha vist mai amb una resposta real,
  perquè encara no hi ha hagut cap butlletí amb text de qualitat.
