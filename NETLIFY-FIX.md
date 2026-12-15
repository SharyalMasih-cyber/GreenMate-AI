# Netlify deployment fix

1. In Netlify, open Site configuration -> Environment variables.
2. Confirm these exact names exist:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. `VITE_SUPABASE_URL` must be the Supabase Project URL, for example `https://<project-ref>.supabase.co`.
4. `VITE_SUPABASE_ANON_KEY` must be the browser-safe anon/publishable key. Never use the service-role/secret key.
5. After saving variables, open Deploys -> Trigger deploy -> Clear cache and deploy site.
6. This project uses Vite, so `VITE_*` values are embedded at build time. Merely saving them does not change an existing deployment.

Netlify build settings are configured in `netlify.toml`: build command `npm install && npm run build`, publish directory `dist`, Node 22, and SPA fallback routing.
