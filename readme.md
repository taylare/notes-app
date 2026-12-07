# Reminders

A cute, pastel reminders app with the same sky, critters and sprites as the Weather app. It
works like Apple Reminders (lists, due dates, repeats, flags, subtasks), but every tick gets
a little celebration, and Sylvie, China and the sprites keep you company.

Built with React and Vite. There is no backend and no sign-in. Reminders are stored in your
browser (IndexedDB), so the app deploys as a fully static site. Every file is saved to the device the first time it opens, so it keeps working with no connection at all.

## What it does

- Smart lists: **Today** (including overdue), **All**,
  **Flagged** and **Completed**, each with a live count
- Your own lists with a colour and an original pixel-art icon (blossom, frog, bee, mushroom, Sylvie, China and more), plus **tags** (`#errands`) that act as lists too
- Paste a checklist from the Notes app into the New Reminder box and every line becomes a reminder
- Quick add: type `Call mum tomorrow 5pm #family !!` and the date, time, tag and priority
  are picked out of the sentence
- Details for each reminder: notes, link, date and time, repeat (daily, weekdays, weekly,
  every 2 weeks, monthly, every 3 or 6 months, yearly), flag, priority, list, tags, subtasks
- Ticking a repeating reminder moves it to its next date, like Apple Reminders
- Check-off show: a pastel circle pop, a drawn tick and strike line, a sprite buddy hopping
  and the critters cheering. Finish a whole list for confetti
- Search, sort (added, due, priority, title), show or hide completed, long press or right
  click for a quick menu
- Alerts at the due time (see below), and the home screen icon shows how many are due today
- Sky themes: follows the clock, or pick meadow, blossom, cloudy, snowy, dusk or night
- Backup and restore as a JSON file (Settings), because reminders live in one browser

## Alerts

Turn on **Alerts** in Settings. The app pings at the due time while it is open or running in
the background. A web app cannot be woken once it is fully closed, because that needs a push
server. On an iPhone, add the app to your home screen first, or notifications are not offered.

## Install it on your home screen

- **iPhone or iPad (Safari):** Share, then **Add to Home Screen**
- **Android (Chrome):** menu, then **Install app**
- **Desktop (Chrome or Edge):** the install icon in the address bar

It opens full screen like a normal app. Long press the icon for a **New reminder** shortcut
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

The pixel art is in `src/components/sprites.js` and `JellySprite.jsx`, copied from the Weather
app so the two always match. Add a colourway, then reference it from a screen's cast in
`src/components/critterCasts.js`. When the Weather sprites change, copy those files over again
(`sprites.js` has one extra colourway, `spriteLilac`, and `JellySprite.jsx` has a sharpening step, both Reminders only).

List icons are drawn in code in `src/utils/pixelIcons.js`. To add one, add a drawing there and it shows up in the list picker.

## Good to know

- Reminders are per browser and per device. Use **Save backup** now and then.
- Not included: sharing lists with other people, location reminders, Siri and Apple Watch.
