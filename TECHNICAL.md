# BrandPulse Edu: how it is built

## Overall website

| Part | What we use | Why |
|---|---|---|
| Framework | Next.js 16 with React 19 | Pages are made in advance as plain HTML, so they load fast and Google can read them |
| Language | TypeScript | Finds mistakes before the site is published |
| Design | Plain CSS in one file, `web/app/globals.css` | Page colors are set once at the top, so the page theme is easy to change |
| Study content | Text files in `web/content/skills/` | You can edit topics without knowing code. See `web/content/HOW-TO-EDIT.md` |
| Progress | Saved in the student's browser (localStorage) | No login or database needed. It does not move to another device |
| Contact | Email links | No form or server yet |
| Hosting | Cloudflare Workers, as plain files | The free plan has unlimited page visits, and merging into `main` updates the site. See `CONTRIBUTING.md` |

The live website has no database, login, payment or tracking today. Resume Intelligence has a Worker API, a D1 database, private R2 files and access codes. They are built and run on your computer, and they stay off on the live website until somebody connects them.

## 3D objects

| Part | What we use |
|---|---|
| 3D engine | Three.js, which draws with the device's graphics chip (WebGL) |
| 3D inside React | React Three Fiber, with small helpers from Drei |
| The models | Made with code from boxes, tubes, rings and gears. No Blender files, downloaded models or AI-generated models |
| Names on the parts | Normal HTML buttons that follow the 3D parts, so they stay sharp and work with a keyboard |

**How one object works**
1. `shapes.ts` has one shape per skill. Python looks the same in every role.
2. `models.ts` says where each part sits when the object is closed and when it is apart.
3. `Scene.tsx` moves the parts, colors the learned ones and fits the object to the screen.

These files are in `web/components/machine/`.

**How it stays fast**
- The 3D picture is redrawn only when something moves.
- Text and a still picture load first, then the 3D.
- If a device has no 3D or uses data saver, students get the picture and normal buttons.
- If a student has turned off animations, the parts do not glide or spin.

## Job-Ready Pack train

The train, coaches and stations are built from the same code shapes as the role objects (`components/machine/shapes.ts`). `components/journey/` moves the train by how far the page is scrolled. The text is ordinary page text, so it also works without 3D: those devices get a still picture.

## Free tools

- **Resume check:** PDF.js reads the PDF inside the browser. Our own code then looks for contact details, headings, numbers and skill words. Nothing is uploaded, and there is no AI cost.
- **Resume Intelligence:** a separate, larger tool with its own guide: [docs/resume-intelligence.md](docs/resume-intelligence.md).
- **Roadmap maker:** simple date maths on the same roadmap content. The browser's print window saves it as a PDF.

## Planned for later (not built)

| Feature | Likely tool |
|---|---|
| Saving leads and student emails | Supabase database, with a consent checkbox |
| Book a call | Cal.com |
| Quick chat | WhatsApp link |
| Payments | Razorpay payment link first, full checkout later |
| Login, to keep progress on all devices | Supabase login, only if students ask for it |

## Run it on your computer

In the `web` folder:

```bash
npm run dev
```

Then open http://localhost:3000
