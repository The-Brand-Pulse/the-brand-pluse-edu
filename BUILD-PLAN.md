# BrandPulse Edu: plan

## The idea
Each tech job is one 3D object. Its parts are the skills the job needs, in study order. A part opens into a list of topics. When every topic is ticked, the part gets its color and fits into the object. (This replaced the earlier railway idea.)

## Built now
| Page | What it does |
|---|---|
| `/` | Introduction: who we are, how to start, every feature, the founders |
| `/tools`, `/tools/resume-check`, `/tools/roadmap-maker` | Free tools: resume check and weekly study plan |
| `/resume-intelligence`, `/resume-intelligence/...` | Compares a resume with a job. Built, but not open on the live site yet. See `docs/resume-intelligence.md` |
| `/roadmap`, `/roadmap/...` | 3D roadmaps: 23 roles, each with its own object and full topic order |
| `/inside-a-tech-company` | One feature from customer request to running product, with links to skills |
| `/learn`, `/learn/...` | 89 skills, 873 topics, search, sidebar in study order |
| `/job-ready-pack` | A 3D train journey: each stop explains one part of the pack and adds a coach. Ends with "Ask about the pack" by email |
| `/colleges` | College sessions, answered by email |
| `/contact` | Book a free call, by email for now |
| `/about`, `/privacy` | Trust and legal basics |
| `/terms` | Terms and refunds. Draft: after approval set `draft` to `false` in `web/app/terms/page.tsx` |

Progress is saved in the student's browser. The live site has no accounts, payments, forms or tracking.

How to change topics: `web/content/HOW-TO-EDIT.md`.

## Later
1. Results page, hidden until there are real results
2. Booking calendar, WhatsApp, and forms
3. Full lesson pages under each topic, with examples to try
4. Resume maker: real selectable text, no invented "ATS score"
5. Interview questions per skill
6. Ebooks
7. Quizzes
8. Online payment for the pack

## Rules we keep
- No fake reviews, numbers or job guarantees
- Same theme as the main BrandPulse site: green `#1f5c4a`, off-white `#f7f5f0`, Fraunces and Inter
- Yellow means only "your next skill". Green buttons and links mean "click here"
- Everything works without 3D

## Before opening Resume Intelligence
- [ ] Try it on staging and check processor time on the free Cloudflare plan
- [ ] Privacy text checked by somebody who knows Indian data protection law
- [ ] Compare results with real resumes, with consent

## Before going live
- [ ] Varad, Abhijeet and Atharva check the topics of the skills they know
- [ ] Try it on a real mid-range Android phone
- [x] Prices of the Job-Ready Pack (change them in `web/content/pack.ts`)
- [ ] Connect the repository to Cloudflare (settings are ready in `web/wrangler.jsonc`)
- [ ] Domain name
- [ ] All three approve the draft terms and refunds
- [ ] WhatsApp number, booking link and your photos
