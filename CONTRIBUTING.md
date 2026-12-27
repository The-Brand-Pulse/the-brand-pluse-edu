# How we work on this website together

`main` is the live website. Nobody edits `main` directly. Each change gets its own branch, and merging that branch into `main` puts it live.

```
varad's branch    ──●──●──┐
                          ├──> main ──> live website
abhijeet's branch ──●─────┘
```

## For every change

1. Get the latest version and start a branch. Name it after the change:

   ```bash
   git switch main
   git pull
   git switch -c new-pricing
   ```

2. Make the change and look at it on your computer (`cd web`, `npm install`, `npm run dev`). Run `npm run lint`, `npm run typecheck` and `npm test`. GitHub runs the same checks on the pull request.
3. Save it and send it to GitHub:

   ```bash
   git add -A
   git commit -m "Update the pack prices"
   git push -u origin new-pricing
   ```

4. On GitHub, open a pull request into `main`. Cloudflare builds the branch and adds a test link to the pull request. The link is public, so do not put secrets on the page.
5. The other founder opens the link and checks the change.
6. Press **Merge**. The live website updates by itself in a few minutes.

## Working at the same time

- Use one small branch for each change and merge it within a day or two. Old branches cause most conflicts.
- Tell each other which page you are on. Two people can change different files without any problem.
- If `main` moved while you were working, bring it into your branch before you merge:

  ```bash
  git fetch origin
  git merge origin/main
  ```

- If Git reports a conflict, both of you changed the same lines. Open the file, keep the right version, remove the `<<<<`, `====` and `>>>>` lines, then commit and push.

## If something breaks on the live website

Open the merged pull request on GitHub, press **Revert** and merge the new pull request. The old version comes back after the next build.

## Hosting

The website is hosted on Cloudflare Workers. The settings are in `web/wrangler.jsonc`, and Cloudflare uses `web` as the root directory, `npm run build` as the build command and `main` as the production branch.

`npm run build` writes plain files to `web/out`. Next.js API routes do not work with this setup. The server part is a separate Worker in `web/worker`, which answers `/api/*`. It is switched off on the live website until a database is connected. The steps are in [docs/resume-intelligence.md](docs/resume-intelligence.md#put-it-on-cloudflare).

Never commit resumes, `.env` files or keys. This repository is public.
