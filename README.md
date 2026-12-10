# 3D Earth Viewer

Interactive 3D Earth globe with countries, borders, capitals, continents, oceans, seas, search, and saved places.

## Requirements

- Node.js 22.5+ (uses built-in `node:sqlite`)

## Run Locally

```bash
git pull origin agent-branch
npm install
npm run dev
```

This seeds the local SQLite database (`server/data/earth.db`) and starts:
- API server: `http://127.0.0.1:3001`
- Frontend dev server: `http://127.0.0.1:5173`

Open `http://127.0.0.1:5173` in your browser.

## Production Build

```bash
npm run build
npm start
```

Serves the built frontend and API together at `http://127.0.0.1:3001`.
