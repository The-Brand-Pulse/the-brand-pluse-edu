# Resume Intelligence

Resume Intelligence compares a resume with a job description. It shows which skills the resume proves, which it only lists, what is missing, how strong each project is, and what to change. Every number can be traced to a line of the resume.

It runs on one computer for ₹0, with or without the local AI model. It is **not switched on for the live website yet**: that needs the steps in [Put it on Cloudflare](#put-it-on-cloudflare).

- [Start it on Windows](#start-it-on-windows)
- [Feature status](#feature-status)
- [How it works](#how-it-works)
- [Scoring](#scoring)
- [The AI model](#the-ai-model)
- [Database](#database)
- [API](#api)
- [Privacy and security](#privacy-and-security)
- [Tests and evaluation](#tests-and-evaluation)
- [Put it on Cloudflare](#put-it-on-cloudflare)
- [Known limits and next steps](#known-limits-and-next-steps)

## Start it on Windows

You need [Node.js](https://nodejs.org/) 22.19 or newer. These commands are for PowerShell.

```powershell
git clone https://github.com/The-Brand-Pulse/the-brand-pluse-edu.git
cd the-brand-pluse-edu\web
npm install
npm run db:migrate
```

Install the AI model once. The download is about 2.5 GB. You can skip this: every page also works without the model.

```powershell
winget install Ollama.Ollama
ollama pull qwen3:4b
Invoke-RestMethod http://localhost:11434/api/tags
```

The last command must list `qwen3:4b`. Then open two PowerShell windows in the `web` folder:

```powershell
npm run dev:api
```

```powershell
npm run dev
```

Open http://localhost:3000/resume-intelligence and:

1. Press the button to start a workspace, and save the access code it shows.
2. Under **Resumes**, add `web\tests\samples\ml-engineer.pdf`. The person in it is invented.
3. Under **Jobs**, paste the text of `web\tests\fixtures\job-backend.txt`, check the requirements and save.
4. Under **Screen**, choose both and start.

| Problem | What to do |
|---|---|
| `npm` is blocked by the execution policy | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use `npm.cmd` instead of `npm` |
| The page says the API does not answer | The window with `npm run dev:api` must stay open |
| "Ollama is not running" | Open the Ollama app, or run `ollama serve` |
| The model is very slow | Run `ollama ps`. It shows how much of the model is on the graphics card. Close other programs that use it |
| Start with an empty database | Stop both windows, run `Remove-Item -Recurse -Force .wrangler`, then `npm run db:migrate`. This deletes every local resume |

**First admin.** Copy `.env.example` to `.env`, set `ADMIN_SETUP_KEY` to at least 16 random characters, restart `npm run dev:api`, and use "Set up the first admin" on the start page. It works once. Admins make access codes for recruiters under **Access**.

### Commands

| Command (in `web`) | What it does |
|---|---|
| `npm run dev` | Website with live reload. It sends `/api` to port 8787 |
| `npm run dev:api` | API with a local database and file store, in `web/.wrangler` |
| `npm run build`, then `npm start` | The finished website and API together on port 8787 |
| `npm run db:migrate` | Creates or updates the local database |
| `npm run lint`, `npm run typecheck`, `npm test` | Checks, unit tests and integration tests |
| `npm run test:e2e` | Browser tests. First run `npx playwright install chromium`, set `$env:NEXT_PUBLIC_RESUME_INTELLIGENCE = 'on'` and run `npm run build` |
| `npm run evaluate` | Measures the results on labelled resumes, with the model if Ollama is running |

## Feature status

| Feature | Status |
|---|---|
| PDF and DOCX upload, checks, duplicates, consent, reading quality | Done |
| Scanned PDFs | Partly: the page explains the problem and rejects the file. It cannot read pictures of text (OCR) |
| Resume details with source line, confidence, method and check status | Done |
| Jobs: create, edit, delete, share, requirements read from text and edited before use | Done |
| Skill list with synonyms, 11 categories, related skills, evidence and gaps | Done. The list is finite, see [limits](#known-limits-and-next-steps) |
| Project review, matching, scores with reasons | Done |
| Improvement advice, saved drafts | Done |
| Local AI with Ollama and Qwen3 4B | Done |
| AI on the live website | Not possible at ₹0. Cloudflare uses the rules only |
| Dashboard, screening, report, compare and history pages | Done |
| Roles, access rules, deletion, automatic expiry, action log | Done. There is no email login or code recovery |
| Cloudflare staging and production | Settings are ready. Nothing has been deployed |

## How it works

```
Browser                          Cloudflare Worker (web/worker)        Storage
reads the PDF or DOCX  ──────>   checks file, text and access  ──────> R2: private file
shows pages (static files)       rules find skills and evidence ─────> D1: text, jobs, reports
asks for the next step ──────>   runs one small step
                                        │ local computer only
                                        └──> Ollama, Qwen3 4B
```

- The website stays a set of plain files. One Worker was added beside it, and it only handles `/api/*`.
- The browser takes the text out of the file, because the free Cloudflare plan allows 10 ms of processor time per request. The Worker still checks the file type from its first bytes, its size, and whether the text is usable.
- An assessment is split into steps saved in `processing_jobs`. The page asks for one step at a time. If the page is closed, opening the report continues where it stopped. A step can only run once at a time.
- What the model found is saved for each resume, so a second job for the same resume needs no new model run.
- Unchanged input gives the saved report. Changed input makes a new report, and the old one keeps its versions and its copy of the job.

| Path in `web` | What it is |
|---|---|
| `app/resume-intelligence`, `components/resume-intelligence` | Pages: dashboard, resumes, jobs, screen, report, improve, history, access |
| `lib/resume-intel` | The analysis. No database, network or page code, so it is easy to test |
| `lib/resume-intel/taxonomy.ts` | Skill list: synonyms, categories, related skills |
| `lib/resume-intel/evidence.ts`, `projects.ts`, `scoring.ts`, `advice.ts` | Evidence, project review, scores, advice |
| `lib/resume-intel/llm` | AI provider interface, prompts, Ollama |
| `lib/read-file.ts` | Reads PDF (PDF.js) and DOCX (Mammoth) in the browser |
| `worker` | API: sign-in, access rules, storage, steps, clean-up |
| `migrations` | Database changes, in order |
| `tests`, `evaluation` | Tests with invented resumes, and the accuracy measurement |

### Evidence

| Kind | Meaning |
|---|---|
| `DEMONSTRATED` | A project, job, internship or achievement shows the skill in use |
| `EXPLICIT` | The skill is listed, and nothing shows it in use |
| `INFERRED` | Something related suggests it, for example React suggests JavaScript |
| `UNVERIFIED` | Mentioned in a way that proves little, such as "learning Go" |

A related skill is named in the report, but it is never counted as the skill itself.

## Scoring

The model never gives a score. `lib/resume-intel/scoring.ts` calculates it, and the same input always gives the same result.

| Part | Weight |
|---|---|
| Required skills | 30 |
| Project evidence and relevance | 25 |
| Work experience | 15 |
| Preferred skills | 10 |
| Education and certifications | 10 |
| Resume quality and readability | 10 |

If a job has no requirement for a part, that part gets no score and its weight is shared among the others. The report shows this. To change the weights, edit `scoringConfig` and give `version` a new name. Old reports keep the version they were made with.

These weights are starting assumptions. They have not been compared with real hiring results. A score is not a chance of being hired, and the product never rejects anyone.

## The AI model

`LLMProvider` in `lib/resume-intel/llm/provider.ts` has six functions: `healthCheck`, `analyzeResume`, `analyzeJobDescription`, `extractSkills`, `evaluateProjects` and `generateRecommendations`. `worker/ai.ts` picks the provider. A new provider needs one new file and one line there.

| Setting | Local value | Meaning |
|---|---|---|
| `AI_PROVIDER` | `ollama` | `none` uses the rules only |
| `OLLAMA_URL` | `http://localhost:11434` | Only this computer is accepted. Any other address is refused |
| `OLLAMA_MODEL` | `qwen3:4b` | Any model Ollama has |
| `OLLAMA_TIMEOUT_SECONDS` | `180` | Longest wait for one answer |

Change them in `web/.env`. The model only gives hints, and code checks each one:

- It must name a line, and the skill must really be on that line.
- It can move a project rating by one step at most, and it can never decide that a project is deployed.
- A rewritten line is thrown away if it has a number, skill or claim that was not in the original. Missing facts become blanks to fill in, such as `[X%]`.
- Lines in a resume that look like instructions to an AI are not sent to it, and the report mentions them.
- Answers must match a schema. A wrong answer gets another try. If Ollama is off, too slow or keeps failing, the rules finish the report and the report says so.

Prompts are in `llm/prompts.ts`. Change `PROMPT_VERSION` with every edit. Logs hold the task, time, number of tries, tokens and result, and no resume text.

## Database

`web/migrations/0001_resume_intelligence.sql` creates 15 tables:

| Tables | What they hold |
|---|---|
| `users`, `sessions` | Role and hashed access code, hashed session token |
| `candidates`, `resumes`, `resume_extractions` | Person, file facts and text, details that were found |
| `job_descriptions`, `job_requirements` | Job and its reviewed requirements |
| `resume_assessments`, `assessment_scores`, `resume_skills`, `skill_evidence`, `resume_projects`, `improvement_recommendations` | One report with its versions, scores, evidence, projects and advice |
| `processing_jobs` | Steps, tries and errors of each assessment |
| `audit_logs` | Who did what, with ids only |

Deleting a resume or a user also deletes everything that belongs to it. For a change, add `0002_...sql`. Never edit a migration that has already run.

## API

All answers are JSON. Errors look like `{ "error": { "code", "message" } }`. Changes need an `Origin` header from our own website, and everything except the first two rows needs a session.

| Request | What it does |
|---|---|
| `GET /api/session` | Is it switched on, and who is signed in |
| `POST /api/auth/start`, `login`, `logout`, `setup` | New workspace, sign in, sign out, first admin |
| `GET /api/dashboard` | Counts and latest reports |
| `GET, POST /api/resumes` | List, or upload (form data: file, text, pages, consent) |
| `GET, DELETE /api/resumes/:id`, `GET /api/resumes/:id/file` | One resume, delete it, download the file |
| `GET, POST /api/jobs`, `POST /api/jobs/extract` | List or save jobs, read requirements from text |
| `GET, PUT, DELETE /api/jobs/:id` | One job |
| `GET, POST /api/assessments` | History, or start an assessment |
| `POST /api/assessments/:id/step` | Run the next step |
| `GET, DELETE /api/assessments/:id` | One report |
| `PATCH /api/recommendations/:id` | Save a draft, or mark advice as done or dismissed |
| `GET /api/ai` | Is the model ready |
| `GET, POST /api/users`, `PATCH, DELETE /api/users/:id` | Access codes, admin only. Everyone can delete their own workspace |

## Privacy and security

- **Access.** The website had no login, so a workspace opens with a random access code, and only its hash is stored. No email or password is collected. Each person sees only their own resumes and reports. Admins manage access codes and cannot open resumes. Recruiters and admins can share a job, never a resume.
- **Sessions.** The cookie cannot be read by page scripts, is not sent by other websites, and lasts 14 days. Sign-in and changes are rate-limited.
- **Files.** R2 has no public address. The Worker checks the owner and sends the file as a download.
- **Consent.** Nothing is saved until the person agrees on the upload page. The version and time are stored. No outside AI service receives a resume.
- **Deletion.** People can delete a resume, a report or the whole workspace at once. Resumes expire after 90 days, or 30 on staging (`RETENTION_DAYS`), and a nightly task deletes them. Locally the clean-up runs when somebody signs in. Log entries are deleted after a year.
- **Logs** have no names, file names or resume text.
- **A lost access code cannot be recovered.** An admin makes a new workspace.

Before real students use it, have the privacy page checked against India's Digital Personal Data Protection Act. That is a legal question that code cannot settle.

## Tests and evaluation

Unit tests cover the rules, scoring, evidence, prompt attacks and AI answers. Integration tests call the real Worker with a real local D1 and R2. Browser tests cover the full path from upload to improvements. All resumes are invented. GitHub runs these on every pull request (`.github/workflows/checks.yml`).

The evaluation uses four more invented resumes and two job posts that the rules were not written for, with 49 skills labelled by hand:

| Measure | Rules only | Rules and Qwen3 4B |
|---|---|---|
| Skills found that are right (precision) | 100% | 100% |
| Labelled skills that were found (recall) | 85.7% | 93.9% |
| Kind of evidence is right | 100% | 100% |
| Job requirement state is right | 100% | 100% |
| Number of projects is right | 4 of 4 | 4 of 4 |
| Requirements found in the two job posts | 6 of 8, and 3 of 6 | 7 of 8, and 5 of 6, plus 2 badly worded extras |

The model gave 20 valid answers in 20 calls. Asked again about the same projects, it gave the same ratings. All 5 rewritten lines passed the fact check. On a computer without a graphics card, reading the skills took about 55 seconds and each project about 25 seconds. The results are in `web/evaluation/results`.

This set is small, and the same author wrote the resumes, the labels and the rules. It finds regressions. It does **not** prove accuracy on real resumes. For that, collect real resumes with written consent, let two people label them, and compare.

## Put it on Cloudflare

Merging into `main` is safe. The normal settings have no database, so the live website shows no links to this module and `/api` answers that it is switched off.

Do staging first. The commands run in `web`, after `npx wrangler login`.

```powershell
npx wrangler d1 create brandpulse-resume-staging
npx wrangler r2 bucket create brandpulse-resumes-staging
```

1. Paste the database id into `env.staging` in `web/wrangler.jsonc`. It is not a secret. Keep the R2 bucket private.
2. Create the tables, add the secret, build and deploy:

   ```powershell
   npx wrangler d1 migrations apply DB --env staging --remote
   npx wrangler secret put ADMIN_SETUP_KEY --env staging
   $env:NEXT_PUBLIC_RESUME_INTELLIGENCE = 'on'
   npm run build
   npx wrangler deploy --env staging
   ```

3. Open the staging address, set up the first admin, and try a full screening with a sample resume.
4. In the Cloudflare dashboard, open the Worker's metrics and look at **CPU time** and errors. The free plan allows 10 ms per request. If reports fail with "exceeded CPU", production needs the paid Workers plan, which is outside the ₹0 budget, or the analysis has to be split into smaller steps.
5. For production, start from the latest `main` and repeat steps 1 and 2 with `production` instead of `staging`. Then in Cloudflare, under the project's **Settings > Build**, add the build variable `NEXT_PUBLIC_RESUME_INTELLIGENCE` with the value `on`, and change the deploy command to `npx wrangler deploy --env production`. From then on, merging into `main` updates it.

`OPEN_SIGNUP` is `false` on Cloudflare, so only people with an access code from an admin can use it. Set it to `true` to let everyone start a workspace.

To switch it off again, change the deploy command back to `npx wrangler deploy` and remove the build variable. The data stays in D1 and R2. The nightly deletion stops as well, so delete the data by hand if it stays off.

Never connect the live website to Ollama on a laptop. `AI_PROVIDER` stays `none` there.

## Known limits and next steps

| Limit | Next step |
|---|---|
| Nothing is deployed, and processor time on the free plan is unproven | Do the staging steps above |
| Accuracy on real resumes is unknown, and the weights are assumptions | Label real resumes with consent, then adjust |
| Skills outside the list are missed when they appear only in sentences | Add them to `taxonomy.ts`. The evaluation lists misses |
| No OCR for scanned resumes | Try Tesseract in the browser, which is free but slow |
| The browser sends the text, so a person could send text that differs from their file | Compare them again on a server before the result matters to anyone else |
| Unusual layouts, such as tables or two columns, can mix up lines | The page shows the text that was read, so people can check it |
| Only English resumes were tested | Add test resumes first, then words |
| Access codes instead of accounts | Add email login when students ask for it |
| The Windows commands were written for Windows but tested on Linux | Report anything that differs |
