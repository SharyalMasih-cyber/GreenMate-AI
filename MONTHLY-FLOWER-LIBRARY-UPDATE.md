# GreenMate AI – Readability and Monthly Flower Library Update

## Changes
- Increased weight and contrast for low-contrast supporting text across the public site and dashboard.
- Improved visibility of sidebar labels, descriptions, care notes, labels, and small metadata.
- Added a Plant Library month selector (defaults to the current month).
- Kept the curated library at 100 flowers and added Punjab planting-month metadata to each entry.
- Flower cards now show the selected planting month and each flower's recommended planting window.
- December currently displays 30 cool-season flowers, including Petunia, Calendula, Dianthus, Pansy, Snapdragon, Sweet Pea, and Stock Flower.

## Important gardening note
The month windows are general Punjab home-gardening guidance, not a guarantee for every district or cultivar. Seed sowing, transplanting seedlings, and planting established nursery pots can have different windows. Check local temperatures, frost, drainage, and the plant label before planting.

## Files changed
- `src/styles/index.css`
- `src/data/plantCatalog.js`
- `src/pages/Dashboard.jsx`

## Verification
- `node --check src/data/plantCatalog.js` passed.
- Imported the catalog with Node and verified 100 flower records.
- Verified December filtering returns 30 flowers.
- A full Vite production build was not completed in this environment because `npm install --no-audit --no-fund` timed out before Vite dependencies were installed. Run `npm install` and `npm run build` locally before deployment.
