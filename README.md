# Italy Christmas Trip 2026 — itinerary dashboard

A static, mobile-first trip dashboard (Rome → Sorrento → Amalfi Coast → Capri → free day → fly home).
Plain HTML/CSS/JS: no framework, no build step, no backend, no API keys.

```
index.html             page shell
src/app.js             renders everything from the JSON
src/styles.css         design + print styles
data/itinerary.json    ALL trip content (edit this)
public/images/         locally stored, compressed photos (Wikimedia Commons)
```

## Run locally

The page loads `data/itinerary.json` with `fetch`, which browsers block for `file://` pages, so run a tiny local server from this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Or `npx serve .` if you prefer Node.)

## Edit the itinerary (no code changes)

Everything you see comes from `data/itinerary.json`. Edit it in VS Code (it will flag JSON syntax errors), save, and refresh the browser.

| To change… | Edit |
|---|---|
| Hotels, flight, countdown time | `trip.hotels`, `trip.flightHome`, `trip.departure.dateTime` |
| Bookings list on Overview | `bookings[]` — `status` starting with "Booked" shows green; "Not booked"/"needed" shows orange |
| A day's morning/afternoon/evening summary | `days[n].blocks` |
| A day's timetable | `days[n].schedule[]` (`sheetTime` shows the original spreadsheet time) |
| A place card | `days[n].places[]` — `timeSlot`, `duration`, `description`, `openingHours`, `tickets`, `booking`, `tips[]`, `transportFromPrevious`, `mapsQuery` (what Google Maps searches for) |
| Distances & Travel tab | `legs[]` — `km` can be a number or a range string like `"2.5–2.8"`; miles are calculated automatically. List field names in `estimated` (e.g. `["km","time"]`) to show the *estimated* badge |
| Dec 17 options | `days[5].options[]` and the places with a matching `option` id |

Conventions:
- `"estimated": true` (or a field listed in a leg's `estimated` array) shows a yellow **estimated** badge — use it for anything not from the spreadsheet.
- `"isSuggestion": true` marks proposed (not planned) places.
- `sheetRef` records the spreadsheet tab and row each item came from. It's not displayed; it's there so you can trace data back.

### Adding or replacing a photo
1. Put a JPG (≈1000 px wide is plenty) in `public/images/`, e.g. `public/images/my-photo.jpg`.
2. Add it to the place's `photos` array:
   ```json
   { "src": "public/images/my-photo.jpg", "alt": "Trevi Fountain at night",
     "author": "Your name", "license": "Own photo", "sourceUrl": "https://…" }
   ```
   A place with an empty `photos` array shows a labelled placeholder.

To compress a large photo on a Mac: `sips -Z 1000 -s formatOptions 70 photo.jpg`.

## Tickets tab (locked section)

Phone numbers and booking times live in `ticketsPage` in `data/itinerary.json` and are public.
Barcodes, booking references and confirmation numbers are **encrypted** in `data/tickets-locked.json`
and only appear after the group passphrase is entered on the Tickets tab.

The readable source (`tickets.json`, barcode PNGs, `passphrase.txt`) lives in `../tickets-private/`,
**outside this repo**, so it is never committed or deployed. To change a ticket or the passphrase,
edit that file and re-lock:

```bash
TICKETS_PASSPHRASE="$(cat ../tickets-private/passphrase.txt)" node scripts/lock-tickets.mjs ../tickets-private/tickets.json
```

## Deploy to Vercel

You need a free Vercel account and Node.js (for the CLI).

1. Install the CLI (once):
   ```bash
   npm i -g vercel@latest
   ```
2. From this folder, log in (opens a browser):
   ```bash
   vercel login
   ```
3. Create a preview deployment and accept the defaults. `vercel.json` in this folder tells Vercel to serve the whole folder as-is with no build step. Keep that file: without it, Vercel serves only the `public/` folder and the site returns 404.
   ```bash
   vercel
   ```
4. Open the preview URL it prints, click through Overview → each day → Travel, and check there are no broken images.
5. Promote to production:
   ```bash
   vercel --prod
   ```
6. Verify the production URL on your phone, then add it to your home screen (Safari → Share → *Add to Home Screen*) for app-like access during the trip.

To update later: edit `data/itinerary.json`, then run `vercel --prod` again.

No environment variables or secrets are used. Note: a Vercel URL is public to anyone who has the link. If you'd rather keep hotel names private, turn on **Deployment Protection** in the Vercel project settings, or remove those details from the JSON.

## Photo credits
All photos are from Wikimedia Commons under free licences (CC BY / CC BY-SA / public domain). Author and licence appear on each photo and on the **Photo credits** page (`#credits`, linked in the footer). Some photos show the surrounding neighbourhood rather than the venue itself (hotels, restaurants); those are labelled as area photos.
