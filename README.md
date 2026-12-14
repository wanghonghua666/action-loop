# Action Loop

Mobile-first Japanese web app based on the supplied Claude Figma design.

`npm run build`, `npm test`, `npm run dev` (Node 20+).

Set GEMINI_API_KEY as a secret in the hosted runtime, optionally GEMINI_MODEL (default gemini-3.5-flash-lite). Never place the key in public files. Deploy owner-private only; the host provides the access boundary. Public launch requires application authorization and usage limits.

Video files: MP4, WebM, MOV up to 12MB. Link-first import supports public YouTube/Shorts, retrievable public Instagram posts (up to 50MB), and direct video HTTPS URLs (Gemini limit 15MB). Optional notes (1000 characters) guide the generated actions and persist with the analysis. See LINK-IMPORT.md for platform restrictions and verification. Large Instagram videos use Gemini Files API; the app requests deletion after analysis. Goals/tasks/analysis persist in browser localStorage, not a shared database. Video files are not persisted by this app.

Live Gemini verification requires a configured key and a real video. Tests cover missing configuration, origin checks, and invalid uploads. Schema validation is additional defense, not a guarantee of factual accuracy.
