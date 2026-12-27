# BrandPulse Edu

A website that shows college students what to study for a tech job, and in which order. It is the student side of [BrandPulse](https://thebrandpulse.vercel.app/).

![Home page](docs/home.webp) 

## What is inside

- **3D roadmaps:** 23 tech jobs. Each job is a 3D object, and its parts are the skills to learn.
- **Skill pages:** 89 skills and 873 topics in study order, each skill with a project and a free place to study. Progress is saved in the browser.
- **Resume check:** finds missing skill words and common problems. The resume stays on the student's device.
- **Resume Intelligence** (runs on your computer, not open on the live site yet): compares a resume with a job, shows the evidence behind each skill and suggests improvements. See [docs/resume-intelligence.md](docs/resume-intelligence.md).
- **Roadmap maker:** a weekly study plan from the hours a student has, ready to print.
- **Inside a tech company:** how one feature goes from a customer's request to a running product.
- **Job-Ready Pack:** a 3D train journey that explains the portfolio, resume and LinkedIn service.

| Role page | Job-Ready Pack |
|---|---|
| ![AI Engineer roadmap](docs/road.webp) | ![Train journey](docs/train.webp) |

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.19 or newer.

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. For the finished version, use `npm run build` and then `npm start`, which prints its own address.

No keys or accounts are needed. Resume Intelligence also needs a second command and, for the AI part, Ollama: see [the guide](docs/resume-intelligence.md#start-it-on-windows).

## Built with

Next.js, React, TypeScript, Three.js with React Three Fiber, PDF.js and plain CSS. All 3D objects are made in code, so there are no model files.

## Where things are

| Path | What it is |
|---|---|
| `web/app` | Pages |
| `web/components` | Shared parts, the 3D scenes and the free tools |
| `web/lib/resume-intel`, `web/worker`, `web/migrations` | Resume Intelligence: analysis, API and database |
| `web/content` | All text that changes often: skills, roles, people and prices |
| `web/public/objects` | Still pictures of the 3D objects |

- To change topics, people or prices, read [HOW-TO-EDIT.md](web/content/HOW-TO-EDIT.md).
- To work on the site together and put changes live, read [CONTRIBUTING.md](CONTRIBUTING.md).
- For how it works, read [TECHNICAL.md](TECHNICAL.md).
- For what is done and what comes next, read [BUILD-PLAN.md](BUILD-PLAN.md).

## Status

In progress. Payments, booking and full lessons are not built yet, and the terms page is a draft.

## Made by

Varad, Abhijeet and Atharva. Contact: thebrandpulse01@gmail.com
