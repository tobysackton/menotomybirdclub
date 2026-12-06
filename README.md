# Menotomy Bird Club website

Live at **menotomybirdclub.org**. menotomybirdclub.com forwards to it.

The Menotomy Bird Club website: three plain HTML pages, hosted on GitHub Pages.
No WordPress, no database, nothing to log in to.

## The pages

| Page | File | What it shows |
|---|---|---|
| Home | `index.html` | Welcome, the next four events, the Arlington Birds sign-up, contacts |
| Calendar | `calendar.html` | Upcoming trips and events, as a list or a month grid |
| Local birding spots | `spots.html` | Marj Rines' list of spots, as cards |

## What to edit

| To change | Edit |
|---|---|
| A birding spot: photo, write-up, eBird link | `data/spots.js` (instructions at the top of the file). Photos go in `assets/img/`. |
| Events | The club Google Calendar, once the sync is on. Until then, `data/events.js` by hand. |
| The "Add to Google Calendar" and "Add to Apple Calendar" buttons | `data/config.js` |
| Wording on a page, contacts | The page's `.html` file. The contacts block is repeated at the bottom of all three pages. |
| Colors and type | `assets/site.css` (the colors are named at the top) |

Open `index.html` in a browser to see a change before publishing it. Publishing is a `git push`.

## How events reach the site

1. Events are entered in the club's public Google Calendar.
2. Once an hour, `.github/workflows/sync-calendar.yml` runs `scripts/ics_to_events.py`,
   which reads the calendar's public feed and rewrites `data/events.js`.
3. The pages draw the list and the month grid from `data/events.js`.

The sync does nothing until the repository variable `CALENDAR_ICS_URL` is set
(Settings > Secrets and variables > Actions > Variables) to the calendar's public iCal address.
If the feed cannot be read, the site keeps the events it already has.

### Writing a calendar entry

- **Title**: the event title. **Location**: the place.
- **Description**: start it with any of these lines, then the details text.

```
Kind: trip            (or: meeting, shared)
Leader: Jane Doe <jane@example.com>
Shared by: Diana
Time: 6:30 PM Social Time, 7:00 PM Meeting Start
Note: Date change: was Saturday, December 5
Link: https://example.org/more
```

`Kind` sets the tag (MBC trip, MBC meeting, Shared event); without it an entry is an MBC trip.
`Time` replaces the clock times when the wording matters. Repeating entries are not expanded:
enter each date as its own event.

## Files

```
index.html  calendar.html  spots.html
assets/site.css  assets/calendar.js  assets/spots.js  assets/img/
data/events.js  data/spots.js  data/config.js
scripts/ics_to_events.py
.github/workflows/sync-calendar.yml
CNAME        the site's domain, read by GitHub Pages
.nojekyll    tells GitHub Pages to serve the files as they are
```
