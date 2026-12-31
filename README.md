# Pactlume™

**Know it before you owe it.**

Pactlume turns messy client requests into an editable, evidence-linked project brief before a freelancer or small agency commits to the work. It helps both parties distinguish agreed scope from open decisions, uncover conflicting requirements, define acceptance criteria, compare delivery plans and prepare a clear client handoff.

Built for **CodeOfDuty Round 2** by **THE DISRUPTORS**.

[Open the web app](https://briefcraft-frontend.vercel.app/) · [API health](https://briefcraft-4zq8.onrender.com/health) · [Repository](https://github.com/anshkumarraix-dev/Briefcraft)

## Release status — 31 December 2026

This repository retains the original name Briefcraft; the product is now Pactlume (pronounced PAKT-loom). Some internal identifiers still say BriefReady for compatibility.

| Component | Status |
| --- | --- |
| FastAPI backend | Latest backend security fixes committed and Render reported the deployment live. |
| Vercel frontend | The last inspected live site and repository frontend showed the previous BriefReady release. The updated Pactlume frontend is prepared and awaiting integration by the frontend owner. |
| Supabase | Four migration files are present. Actual hosted migration application, anonymous authentication, owner isolation and review-link lifecycle still require verification. |
| Automated validation | 139 frontend tests passed in the updated integrated source, 16 backend tests passed (155 total). Credential-free and configured frontend builds passed. These are not claims that the current public frontend has been updated. |

The full integrated release is the recommended local evaluation build until frontend integration is complete. Keep the backend and frontend version-compatible. **Do not treat the public URL as release-approved until the production checklist below passes.**

## 1. The problem

Freelancers receive requirements through fragmented messages, often with missing deadlines, vague expectations, unstated responsibilities or contradictory instructions. Quoting too early can cause unpaid revisions, scope creep, delivery disputes and lost margin.

Pactlume acts as a scope-review and decision-record workspace, not a contract generator or general chatbot. Its value is in showing how a recommendation relates to the client's actual words, keeping unresolved decisions visible, and separating internal planning from client-ready text.

### Who it is for

- Freelancers, designers, developers and creative professionals.
- Small agencies and project teams preparing proposals.
- Clients who need a concise clarification or review without creating a conventional account.

## 2. Product workflow (updated MVP)

| Step | What the user does |
| --- | --- |
| Intake | Paste a client message or try a fictional sample. No login is required for the core workflow. |
| Project X-Ray | Review confirmed/agreed work, constraints, exclusions, unclear wording, missing decisions and conflicts. Preserve the original request and trace grounded findings to source phrases. |
| Questions and ScopeLab | Prioritize clarification questions, edit decisions, resolve contradictions, and define testable acceptance checks. A missing detail remains to be confirmed. |
| Compare plans | Model delivery options, dependencies, effort, dates, customer price, internal costs and estimated contribution/margin. These estimates are user-entered, not predictions or promises. |
| Projects and clients | Save explicit local versions; compare snapshots, track estimates versus actuals and optionally use the private online workspace. |
| Changes | Record genuinely agreed terms, compare a later request against the scope and prepare a change proposal. Generating a proposal is not acceptance. |
| Client preview | Copy the reviewed brief or questions, use print-to-PDF, or optionally publish a frozen review link and inspect the response. Internal cost details are kept out of the client-format preview. |

Latest remediation includes overlapping payment contradictions, vague competitor references, standalone delivery dates, improved fulfillment checks, grounded second-pass reconciliation, unresolved-conflict safeguards and recognizable credential redaction/rejection. The current Vercel deployment will receive the frontend improvements after integration.

## 3. Architecture

The core analysis runs locally in the browser. With connected review configured, the frontend sends a filtered request and a derived local outline to the backend for a supplementary check. Valid additional questions must be supported by exact unique source quotes; the provider cannot approve a requirement or finalize a commitment. Customers are not asked to select a model. Privacy details disclose external processing.

```mermaid
flowchart LR
    A[Client request] --> B[React local analysis]
    B --> C[Editable evidence-linked draft]
    C --> D[Questions and decisions]
    D --> E[Plans / changes / client preview]
    C --> F{Connected review configured?}
    F -->|Yes| G[FastAPI validation and privacy guard]
    G --> H[Supabase daily review reservation]
    H -->|Reserved| I[Server-side model review]
    I --> J[Validate exact evidence]
    J --> C
    F -->|No| C
    G -->|Unavailable| C
    H -->|Unavailable or capped| C
    I -->|Timeout or invalid output| C
    E --> K[Explicit local save / copy / print]
    E -->|Opt-in cloud workspace| L[Supabase owner-bound storage]
    E -->|Explicit publish| M[Scoped review link]
```

### Technology

| Layer | Implementation |
| --- | --- |
| Frontend | React 19, TypeScript 5.9, esbuild, self-hosted npm fonts and responsive CSS; Vercel |
| API | Python 3.12, FastAPI, Uvicorn, Pydantic, HTTPX; Render |
| Data | Supabase PostgreSQL, row-level security, anonymous Auth sessions and narrowly scoped RPCs |
| Connected review | Server-side structured-output Gemini API, optional for deployment; checked evidence and local fallback |
| Testing | Node test runner, Python unittest, Playwright browser scripts and disposable PostgreSQL migration tests |

### Repository layout

```text
Briefcraft/
├── frontend/                  # React source, tests, lockfile, build and Vercel config
├── backend/                   # API, pinned requirements and tests
├── supabase/
│   ├── migrations/            # 001–004 in order
│   └── config.toml
├── .env.example               # Public blank configuration template
├── .gitignore                 # Private settings and generated files excluded
├── render.yaml                # Render blueprint
└── README.md
```

The integrated archive also contains a Windows launcher (START-WINDOWS.cmd), an intentionally blank private .env.local, frontend handoff instructions and remediation/test evidence. Do not commit the private file, archives, dependencies or generated build output.

## 4. Run locally

Use Git, Python 3.12, Node.js 24 and npm. Start in the integrated repository or freshly extracted full release. If the repository still contains the older frontend, use the full release to evaluate the updated product.

Windows CMD:

```bat
git clone https://github.com/anshkumarraix-dev/Briefcraft.git
cd Briefcraft
copy .env.example .env.local
notepad .env.local
```

Do not overwrite an existing private .env.local. Leave credential values blank for offline use. In the full archive, use START-WINDOWS.cmd as an alternative to the following manual launch.

**Terminal 1 — backend**

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate
python -m pip install -r backend\requirements.txt
python -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers
```

API health: http://localhost:8000/health

**Terminal 2 — frontend**

```bat
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Leave both terminals running. Stop with Ctrl+C. The frontend can run alone with PUBLIC_API blank. For local connected review set PUBLIC_API=http://localhost:8000 and WEB_ORIGIN=http://localhost:5173. Open the browser at localhost, not 127.0.0.1, so the browser origin matches. Restart both processes after settings change.

## 5. Environment variables

Use only the root .env.local for private local configuration. The updated frontend build reads public settings; the backend reads an allowlist of server settings. Already-set process variables take precedence. Hosted deployments require separate environment configuration; do not upload .env.local.

| Variable | Location | Purpose / safe configuration |
| --- | --- | --- |
| WEB_ORIGIN | Backend / Render | Exact frontend origin. Local: http://localhost:5173. Hosted: https://briefcraft-frontend.vercel.app |
| PUBLIC_API | Frontend / Vercel | Blank for local-only assessment, http://localhost:8000 locally, or https://briefcraft-4zq8.onrender.com hosted. |
| GEMINI_API_KEY | Backend only | Private provider credential. Never expose to browsers. |
| GEMINI_MODEL | Backend only | Exact supported free model identifier starting with gemini-, without models/ prefix. Verify structured output and free availability. |
| ENABLE_FREE_REVIEW | Backend only | Default false. Enable only after migration 002 and verification of a billing-disabled project. |
| DAILY_AI_CALL_LIMIT | Backend only | Default 0 disables calls. Set a small positive cap within the verified allocation; code upper bound 100. |
| SUPABASE_URL | Backend only | HTTPS project origin, without trailing slash. |
| SUPABASE_SERVICE_ROLE_KEY | Backend only | Private server secret or legacy service-role credential, used for the budget reservation. |
| PUBLIC_SUPABASE_URL | Frontend / Vercel | Public HTTPS project origin. Leave blank with browser key for local-only storage. |
| PUBLIC_SUPABASE_PUBLISHABLE_KEY | Frontend / Vercel | Only a browser-safe sb_publishable_ key. Never a secret or service-role key. |

The browser build requires both public Supabase settings or neither. Local builds can reuse SUPABASE_URL when a publishable key is set. Do not use trailing slashes for origins. No API key alone enables review; the model, caps, enable flag, origin and budget database must also be correctly configured. The frontend does not depend on a connected provider to produce its initial brief.

## 6. Supabase setup

Use a fresh free test project or inspect the migration history of the existing project. Apply only missing migrations in this order; do not rerun already-applied non-idempotent migrations:

1. [001_private_drafts.sql](supabase/migrations/001_private_drafts.sql) — private snapshots with owner-bound policies.
2. [002_review_budget.sql](supabase/migrations/002_review_budget.sql) — atomic daily review reservation; restricted to the server role.
3. [003_client_directory.sql](supabase/migrations/003_client_directory.sql) — clients and project versions with owner-matched relationships.
4. [004_review_rooms.sql](supabase/migrations/004_review_rooms.sql) — private review rooms, controlled publication, revocation, deletion and a single response.

Enable anonymous sign-ins for the optional cloud owner workspace. Keep the briefready_private schema outside exposed schemas. The anonymous owner session is not a traditional login; loss of the browser profile may lose access. Keep local backups when needed, and never use real customer data in test environments.

The review link includes a random bearer secret in its URL fragment and is cleared from the address bar after loading. A holder can view the frozen client version and submit one decision within seven days, subject to revocation. This is not identity verification, a digital signature, or legal proof of agreement. Owners can retain up to 20 rooms; delete rooms explicitly even after expiry. Independently published review rooms require separate deletion.

## 7. Deploy the integrated release

### Render (backend)

- Existing service: [Briefcraft API](https://briefcraft-4zq8.onrender.com).
- Root directory: backend.
- Build command: pip install -r requirements.txt.
- Start command: uvicorn main:app --host 0.0.0.0 --port $PORT --no-access-log --no-proxy-headers.
- Set exact WEB_ORIGIN and the server settings listed above.
- Recommended health check path: /health (declared in render.yaml; check the existing service dashboard, where it was last observed blank).
- Existing service auto-deploys on main commits. The blueprint declares a different auto-deploy default for new provisioning; verify the existing service rather than creating a duplicate.
- The backend security commits fc3e8ee and 9423890 were verified on main; Render reported the latter live. See the deployment history for later revisions.

### Vercel (frontend)

- Import the repository after the updated frontend is integrated.
- Root directory: frontend; framework preset: Other.
- Build command: npm run build; output directory: dist.
- Set PUBLIC_API to the exact Render origin and set both public Supabase variables if using the cloud features.
- Rebuild/redeploy after changing build-time values. The replacement frontend includes a CSP header and generated HTML connect-src policy scoped to configured origins. The older frontend's self-only header can block cross-origin review; do not consider this fixed on production until the new frontend is deployed and tested.
- Never set the provider key or service-role key in Vercel.

### Cost control

This is a free-tier hackathon/pilot deployment. Verify current terms and quotas before usage: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Render Free](https://render.com/docs/free), [Supabase](https://supabase.com/pricing), [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) and [provider terms](https://ai.google.dev/gemini-api/terms). Hobby eligibility and free infrastructure are not a guarantee of commercial production suitability. Do not enable billing, paid fallback or automatic upgrades. Render cold starts and provider limits can interrupt connected review; the initial local draft remains usable.

## 8. API contract

| Endpoint | Behavior |
| --- | --- |
| GET / or GET /health | Liveness response; not proof of provider or database health. |
| POST /api/v1/analyze | Validate source and optional derived local draft, check privacy, reserve budget, return up to three additional unclear findings and linked questions. |
| POST /api/v1/clarify | Return a proposed clarification for review, without recording agreement or mutating storage. |

The analysis request uses schemaVersion 1, canonical UUID operationId, consent true, and a source object with id, positive integer revision and text of 1–10,000 characters. Optional localDraft contains text of 1–10,000 characters. Body maximum is 65,536 bytes. The backend rejects duplicate/unknown fields, invalid requests and invalid origins. Response includes requestId, sourceId, sourceRevision, comparedDraft, findings, questions and partial. Additional questions must cite exact unique source evidence. They are not automatic approvals. The client reconciles grounded issues with the existing draft; the original text is preserved.

Typical responses: 400 invalid JSON, 403 origin rejected, 413 body too large, 415 unsupported content type, 422 invalid or sensitive input, 429 capacity exhausted, 502 upstream failure, and 503 review disabled/unavailable. No automatic paid fallback or provider retry.

## 9. Privacy and security

- Core editing and rule-based assessment do not require an account, model or database.
- Connected review sends filtered excerpts and a derived outline, not the internal cost plan; provider processing may still use inputs under applicable free-tier terms. Never submit confidential or personally identifying information. Filtering is incomplete.
- The API rejects recognizable credential patterns, email strings and sensitive wording before quota reservation or model calls. These are safeguards, not a complete data-loss-prevention system.
- Exact Origin, strict schema/body limits, direct-peer request limiting (20 per minute), at most five new review starts per minute and two concurrent tasks per process, plus a shared UTC-day atomic budget reservation mitigate anonymous abuse. CORS is not authentication and proxy visitors can share a peer bucket. Provider quotas and billing-disabled configuration remain necessary.
- Supabase owner isolation depends on the applied RLS policies and correct authentication. The server key must never appear in the client bundle. Explicit saves, review links and responses are separate records.
- Avoid logging request bodies, provider diagnostics, tokens or client notes. Incident response: disable external review, rotate affected keys privately, inspect redacted logs and recover using a reviewed revision. Do not run destructive database tests on production.

## 10. Testing and release checklist

Run on the integrated release:

```bat
cd frontend
npm ci
npm test
npm run build
cd ..
.venv\Scripts\python.exe -m unittest discover -s backend -v
```

The final audit update passed 139 frontend automated tests and 16 backend tests, including payment and deadline conflicts, reference ambiguity, credential rejection before provider reservation, grounded review reconciliation, and fallback. Local HTTP health, allowed preflight, offline 503 and disallowed origin 403 passed. The configured and offline builds also passed. The public deployment has not been fully retested after frontend synchronization.

Playwright test scripts are in frontend/tests (see the integrated frontend HANDOFF.md). Install Python Playwright separately and point CHROMIUM to a working browser executable; run with synthetic data only. The final fresh desktop/mobile browser attempt was blocked by an absent Chromium executable. No new visual or screen-reader certification is claimed. Supabase test SQL is for an **empty disposable database only**, never the hosted project.

### Try a fictional case

> We need a booking website for Ashwood Studio. Add a contact form. No online payments, although customers should pay using UPI and credit cards. Make it like a leading marketplace. Budget ₹15,000. Delivery by 20 January.

Expected: preserve the message, expose the payment contradiction, ask for an explicit payment decision and reference functionality, retain the delivery date without assuming the year, and avoid treating an unresolved requirement as agreed work. Review and edit the draft before copying.

### Before submission or customer pilot

- [x] Backend fixes committed individually; remote content verified and Render reported the latest backend deployment live.
- [ ] Integrate Aviral's current frontend and confirm Pactlume branding on the Vercel public URL.
- [ ] Check hosted API review returns a grounded HTTP 200 response with comparedDraft=true on fictional data; confirm local fallback on natural unavailability or in controlled local/staging tests.
- [ ] Check all required migrations and anonymous Auth configuration; use two isolated synthetic owners to verify cross-owner access denial, save/reopen, response, duplicate-response rejection and revocation.
- [ ] Inspect desktop and narrow mobile states (320, 390, 1440 px), keyboard navigation, reduced motion, editing, copying and console errors.
- [ ] Confirm no private secrets or internal pricing appear in public output, and review all provider/free-tier terms.
- [ ] Perform an actual independent customer pilot and record measured outcomes, not simulated customer claims.

## 11. Limitations and next steps

Pactlume is a functional pilot, not a legal or financial adviser. It does not determine whether a client has legally accepted terms. Local coverage is strongest for English requirements and can miss paraphrases, negation, cross-sentence references or mixed-language requests. Connected review can improve coverage but is not a correctness guarantee. Costs and delivery plans depend on user input, and a currency change does not convert amounts. There is no automatic invoicing, verified signature, messaging integration, custom trained model or paid fallback.

Next priorities: calibrate extraction against a labeled independent customer dataset, measure time-to-brief and avoided clarification/rework, and validate hosted access isolation and recovery before any commercial launch.

## 12. Team and attribution

**THE DISRUPTORS — CodeOfDuty Round 2**

- Ansh Kumar Rai — team lead; backend, database, deployment and shared documentation ownership.
- Aviral Srivastava — frontend ownership and integration.

These describe the agreed responsibilities, not independently verified individual authorship. Engineering, testing and documentation have been assisted by OpenAI tools; contributors should accurately disclose their own work and tool use. GitHub account/commit counts do not establish individual authorship.

Please keep changes scoped to the assigned component, run relevant tests, preserve existing history and never publish credentials or private customer material.
