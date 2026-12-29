# BriefReady ScopeLab

A brief review workspace for freelancers and small agencies. Paste one request, inspect the original wording, correct the draft and copy the brief, questions or delivery checks. The local workflow requires no login, provider key or server. Review every suggestion before quoting a price or committing to work.

**Repository layout.** This repository starts with the API, database migration and shared setup. The separately handed-off frontend belongs in `frontend/` at the repository root. The integrated release archive includes both parts. The repository alone cannot run the editor until that directory is added.

## Run on Windows

Use Python 3.12, Node 24 and two PowerShell terminals at the repository root. If only the backend is present, the second terminal step applies after frontend integration.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s backend -v
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --port 8000 --no-access-log --no-proxy-headers
```

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd test
$env:PUBLIC_API="http://localhost:8000"
npm.cmd run dev
```

Open http://localhost:5173 and use **Try an example**. Review the confirmation question, approve a synthetic reply, inspect Checks and undo it. Change a line, follow its quote, then copy from Export. Turn off the backend and repeat the local workflow. To exercise browser checks with the backend running and Gemini off, follow the frontend handoff. The backend reads process environment variables. The example file is a list of keys, never commit a populated copy.

## Architecture and contract

The browser owns the exact textarea snapshot, local analysis, edits, one-step undo, reply review and plain-text export. Offsets use JavaScript string indices into the same snapshot. The browser may normalize pasted line endings. Private saves go directly to Supabase using the signed-in user's token. No service key is needed. API and database are independently optional.

- GET /health returns a liveness status only.
- POST /api/v1/analyze accepts JSON with schemaVersion 1, a canonical UUID operationId, consent true and source containing id, positive integer revision and text (1 to 10,000 characters). Maximum body 65,536 bytes. It returns additional unclear quotes and questions only. The server rejects ambiguous evidence and never upgrades an AI suggestion to agreed work. AI questions default to unselected.
- POST /api/v1/clarify adds decisionKey and reply to that input and returns the reply for review without mutation. The editor handles this locally, so client replies do not have to leave the device.
- Invalid requests return 400, 403, 413, 415 or 422. A disabled provider returns 503, capacity limits 429 and upstream failures 502. No automatic retries. Optional suggestions can be wrong. Check them against the message.

## Free-tier deployment

1. Use an eligible noncommercial [Vercel Hobby](https://vercel.com/docs/plans/hobby) project. Import the integrated repository, set the root to frontend and framework preset to Other. Build with npm run build, output dist. Start with no variables for local-only review. Keep the resulting HTTPS origin without a trailing slash.
2. Use [Render Free](https://render.com/docs/free) with the root render.yaml blueprint or configure a Python web service rooted at backend. Build with pip install -r requirements.txt. Use the exact start command in render.yaml. Set WEB_ORIGIN to that one Vercel origin. Check /health. Cold starts can outlast the browser timeout. Set PUBLIC_API in Vercel to the Render HTTPS origin and redeploy. Custom domains require updating frontend/vercel.json connect-src.
3. Optional [Supabase Free](https://supabase.com/pricing) storage. In a fresh project run only supabase/migrations/001_private_drafts.sql in SQL Editor. Enable email/password authentication and email confirmation. Set the Auth site URL to the Vercel origin. Add PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_KEY (sb_publishable_ prefix) to Vercel and redeploy. Never expose privileged keys. Register two test users, confirm email, save a synthetic draft as A, then check B cannot list, read or delete it even by ID. Delete as A and confirm disappearance. The UI lists the latest 50 snapshots. No automatic retention limit. Deleting the auth user cascades to drafts. Provider backup retention is separate.
4. Optional [Gemini](https://ai.google.dev/gemini-api/docs/pricing). Keep disabled unless you have an eligible **billing-disabled** project and can verify the chosen text model supports structured output for free. On Render only, set GEMINI_API_KEY, GEMINI_MODEL (the exact gemini- model ID without models/) and DAILY_AI_CALL_LIMIT to a small positive integer under your allocation. Restart and test with synthetic text after consent. Set the cap to zero to switch off. Do not send personal, confidential or sensitive input to unpaid services. Review [terms](https://ai.google.dev/gemini-api/terms). Limits here are per process, shared across visitors, 5 starts per minute, 2 concurrent calls and at most 100 per UTC day. Restarts reset counters. They cannot enforce provider billing or prevent quota exhaustion. Never enable paid fallback.
5. Test the public link signed out on desktop and mobile. Check that local review, copy, source lookup and optional failure handling all work. Render and Supabase may sleep or pause. Leave paid upgrades disabled. No services were provisioned by this project.

## Operations and attribution

One API process, exact browser origin, no access logs in the supplied start command. CORS is not authentication. For sustained public traffic add a shared rate limiter and provider-level quotas before enabling AI. Never log request bodies or tokens. Use only synthetic test data. In an incident set the cap to zero, rotate affected secrets and redeploy a previously verified revision. To disconnect cloud storage remove its public settings, revoke access and redeploy. Preserve existing data and verify backups before any database rollback.

Run supabase/test.sql only against an **empty disposable PostgreSQL database**, replacing the MIGRATION comment with the contents of the migration. It stubs auth.uid() and tests role isolation. It must never run on a real Supabase instance.

This Round 2 implementation, tests and documentation were generated with OpenAI Codex assistance. The team should review the code and disclose actual work and tool use. GitHub account activity alone does not establish individual authorship. The local rules focus on English requests, have limited reasoning about cross-sentence references and cannot establish client approval.
