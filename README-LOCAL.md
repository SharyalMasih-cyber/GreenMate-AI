# GreenMate AI — Local VS Code Setup

This package runs locally from VS Code. It does not require Netlify or GitHub.
Supabase remains the hosted authentication/database service. Gemini and Cloudflare calls are made by the local Node API so provider secrets stay out of the browser.

## Requirements
- Node.js 20.19+ (Node 22 recommended)
- npm
- A Supabase project with this project's database migrations applied

## Setup (Windows PowerShell)
1. Extract this folder.
2. Open the folder in VS Code.
3. In the VS Code terminal run `npm install`.
4. Copy `.env.example` to `.env`.
5. Fill in the values in `.env`:
   - `VITE_SUPABASE_URL`: Supabase project URL
   - `VITE_SUPABASE_ANON_KEY`: Supabase anon/publishable key (public)
   - `SUPABASE_URL`: same Supabase URL
   - `SUPABASE_ANON_KEY`: same anon/publishable key, used by the local API to validate sessions
   - `GEMINI_API_KEY`: Gemini API key
   - `GEMINI_MODEL`: `gemini-2.5-flash`
   - `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID
   - `CLOUDFLARE_API_TOKEN`: Cloudflare API token with Workers AI permissions
6. Run `npm run dev`.
7. Open the local URL printed by Vite (normally `http://localhost:5173`).

The `npm run dev` command starts both the React/Vite frontend and the local Node API. Keep that terminal open while using the app.

## Database
Supabase is still a hosted database/auth service; local VS Code execution does not make the database local. Apply SQL files in `supabase/migrations/` to the matching Supabase project, in filename order, if they have not already been applied.

## Security
- Never put Gemini or Cloudflare secrets in variables prefixed with `VITE_`.
- Never commit `.env` or share it in screenshots.
- Use only the Supabase anon/publishable key in the browser; never use the service-role key here.

## AI Designer — Garden & Lawn Photo Makeover

The AI Designer now has two modes inside the existing module:
- **Garden / Lawn Makeover:** upload a JPG, PNG, or WEBP photo (the browser compresses it to JPEG, max 2 MB), choose space type, dimensions, sunlight, budget, preferred look and city, then receive a photo-based written design report from the local Gemini API and a redesigned visual from the local Cloudflare image API.
- **Flower Arrangement:** the existing flower arrangement generator and saved arrangements remain available in the second tab.

The garden photo report is generated through `/api/gardenmate` with `action: garden_design`; the redesigned image uses `/api/garden-image-designer`. Both requests use the authenticated Supabase session through the local Node API. No Netlify deployment or GitHub connection is required. Garden/lawn makeover results are currently shown in the session and are not saved as a separate history table.
