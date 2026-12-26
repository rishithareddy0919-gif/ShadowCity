# Matte black-and-ash redesign

Visual and wording changes only. `backend/`, `data/`, `tests/`, the API routes and the run scripts are unchanged.

| File (in frontend/) | Change |
|---|---|
| src/styles.css | New flat theme: colours, borders, no gradients, glow or shadows |
| src/main.jsx | Plain "ShadowCity" wordmark, shorter LST note |
| src/lib.js | New data colours (heat, vegetation, water, built-up) |
| src/ui.jsx | Metric cards can tint a value with its data colour |
| src/charts.jsx | New colours; city labels spaced so they don't overlap |
| src/Map.jsx | Marker outline colour |
| src/pages/Explore.jsx | Shorter text on Overview, Map, Rankings, Seasonal |
| src/pages/Analyse.jsx | Environmental cards and sentences, cluster cards and controls, Compare text |
| src/pages/Act.jsx | Shorter text on Prediction, Performance, Sustainability; KPI icons removed |
| index.html | Favicon colour |
| dist/ | Rebuilt |
