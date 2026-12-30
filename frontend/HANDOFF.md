# Aviral · guest editor

Copy this frontend folder over the repo frontend. It is intentionally unpushed. Review the diff, preserve unrelated local changes and remove obsolete Vault.tsx, Desk.tsx, artwork.png and official.css under src if left over from an older edition. Use the included package lock. Never commit environment files, generated folders or private drafts.

Node 24. From frontend run npm ci, npm test, npm run build and npm run dev. Open http://localhost:5173. No backend is needed for local analysis. To test online failure with the local API set PUBLIC_API=http://localhost:8000 before building. Vercel root is frontend. For optional hosted questions add only the exact API HTTPS origin to connect-src in vercel.json as well as PUBLIC_API. Never configure a Supabase key or Gemini key here.

The browser test expects Python Playwright with Chromium and a running dev server. Set CHROMIUM to your executable and optionally AXE to your local axe.min.js file. Run python tests/browser.py with the API disabled or returning 503. It uses synthetic requests and writes screenshots to RESULTS. Keep the output out of Git.
