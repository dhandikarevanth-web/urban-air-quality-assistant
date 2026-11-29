# Urban Air Quality Assistant

React + Tailwind frontend, FastAPI backend, Leaflet/OpenStreetMap maps, Recharts charts.

## Run it
Needs Python 3.10+ and Node.js 20+.

**Terminal 1: backend**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
python -m pytest -q
uvicorn app.main:app --reload --port 8000
```

**Terminal 2: frontend**
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. API docs are at http://127.0.0.1:8000/docs.

## Keys
| Service | Key needed? |
|---|---|
| Open-Meteo air quality (CAMS) | No, for non-commercial use |
| OpenStreetMap tiles, Nominatim search, OSRM routing | No (public servers with usage limits) |
| Claude API (chatbot) | Yes: `ANTHROPIC_API_KEY` in `backend/.env` |

Create a key in the Claude Console (https://platform.claude.com). API use is billed
separately from a Claude chat plan. Without a key the chatbot uses a rule-based
helper that is labelled as not AI. Restart the backend after editing `.env`.
Put your email in `APP_USER_AGENT`. Never commit `.env`.

## Single-server deployment
```bash
cd frontend && npm install && npm run build
cd ../backend && uvicorn app.main:app --host 0.0.0.0 --port 8000
```
FastAPI then serves the site and the API on port 8000. Use HTTPS (needed for
geolocation and notifications on a deployed site). Reports and photos are stored in
`backend/data`, so use a persistent disk.

## Features and pages
| Page | What it does |
|---|---|
| Home | AQI gauge, 6 pollutants, alerts, daily update, forecast |
| Live AQI | Current model hour, category scale, auto-refresh |
| Pollution Map | Coloured hotspots, search, area comparison, citizen reports |
| AI Assistant | Chat grounded in current data fetched by the server |
| Health Advisory | Rules by health group, activity guide, protection |
| AQI Forecast | 24 h forecast, 72 h trend, spike detection |
| Smart Routes | Walk/cycle/car routes ranked by estimated inhaled PM2.5 |
| Report Pollution | 4 report types, photo, map location |
| Analytics | Daily/weekly/monthly charts, city comparison, CSV |
| About Us | Method, sources, limitations (add your team) |

## Data honesty
- Readings are **CAMS model estimates, not ground-station measurements**. The UI says so.
- The global model grid is coarse (about 45 km), so areas in one city and nearby routes
  often cannot be told apart. The UI warns about this. No street-level values are invented.
- No sample or simulated readings ship in the app. If data is unavailable, it shows an error.
  Cached data (at most 3 hours old) is flagged if the provider is down.
- Six CPCB categories are used: your five plus **Satisfactory** (51-100).
- Overall AQI is the app's own calculation and may differ from official CPCB values.
- Forecasts come from CAMS. The chatbot does not predict them.

## Before a public launch
- Add report moderation, accounts or CAPTCHA, and a content/privacy policy.
  Delete a report: `curl -X DELETE -H "X-Admin-Token: TOKEN" http://HOST/api/reports/ID`
- Rate limits are in memory per process. Behind a proxy, configure trusted client IPs,
  set a request size limit (about 6 MB), and set a spending limit on your AI account.
- Public OSM tile, search and routing servers are for light use. Use a hosted or
  self-hosted provider for real traffic. Open-Meteo needs a commercial plan for commercial use
  (that also requires changing the URL and adding the key in `services.py`).
- Check health wording with a qualified person.

## Suggested next step
Add ground-station readings (for example CPCB data via data.gov.in) as a second,
clearly labelled layer. This gives real local hotspots that a coarse model cannot.

## 3-minute demo
1. Dashboard: current AQI, alerts, source label.
2. Health Advisory: select Children and Asthma and show the advice change.
3. Assistant: "Is it safe to go for a run now?"
4. Forecast: peak, lowest window, spikes.
5. Report a pollution source, then show it on the map.
6. Smart Routes: compare cycling routes and explain the exposure formula and its limits.
