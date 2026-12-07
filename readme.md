# Notes

A cute, pastel notes app with the same sky, critters and sprites as the Weather app. It
works like Apple Notes (folders, checklists, rich text, pinning, search) but every tick
gets a little celebration, and Sylvie, China and the sprites keep you company.

Built with React, Vite and [Tiptap](https://tiptap.dev/). There is no backend and no
sign-in. Notes are stored in your browser (IndexedDB), so the app deploys as a fully
static site and works offline.

## What it does

- Folders with sprite icons, **All Notes**, tags (`#hashtags`) and **Recently Deleted**
  (kept for 30 days, then removed for good)
- Pin notes, sort by edited, created or title, switch between list and gallery, search
  with highlighted matches, select several notes at once
- Rich text: title, heading, subheading, body, monospaced, bold, italic, underline,
  strikethrough, bullet and numbered lists, quotes, indent, highlights, links,
  tables and photos (pasted, dropped or picked)
- Checklists with check all, uncheck all, delete checked and an optional "move ticked
  items to the bottom" setting. Ticking pops a pastel circle, draws the tick and strike
  line, sends a sprite buddy hopping and makes the critters cheer. Finish a whole list
  for confetti
- Find in note, undo and redo, duplicate, move, share and Markdown export
- Sky themes: follows the clock, or pick meadow, blossom, cloudy, snowy, dusk or night
- Backup and restore as a JSON file (Settings), because notes live in one browser

## Install it on your home screen

- **iPhone or iPad (Safari):** Share, then **Add to Home Screen**
- **Android (Chrome):** menu, then **Install app**
- **Desktop (Chrome or Edge):** the install icon in the address bar

It opens full screen like a normal app. Long-press the icon for a **New note** shortcut
on platforms that support it (or open `?new=1`).

## Run locally

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

1. Push this repo to GitHub (branch `main`).
2. In the repo go to **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds and publishes it.

`vite.config.js` uses a relative `base`, so it works under any repo name.

## Adding a critter

All the pixel art is in `src/components/sprites.js` (the same engine as the Weather app).
Add a colorway, then reference it from a screen's cast in `src/components/critterCasts.js`.

## Good to know

- Notes are per browser and per device. Use **Save backup** now and then.
- Not included: locked notes, nested folders, document scanning, drawing and sharing
  notes with other people.
