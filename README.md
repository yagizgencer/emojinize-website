# emojinize.com

The website of [Emojinize](https://github.com/emojinize-app/emojinize-web-extension).
Static files on GitHub Pages (`CNAME`), no build step, no framework and no
cookies. Anonymous counts only (`assets/stats.js`, below).

| Page | File | What it is |
|---|---|---|
| `/` | `index.html` | Home: the pitch, Add to Chrome, the trailer, a recorded sample |
| `/write/` | `write/index.html` | Write your own: the extension's writer, on the site |
| `/tour/` | `tour/index.html` | The welcome tour |
| `/feedback/` | `feedback/index.html` | The feedback form |
| `/privacy/` | `privacy/index.html` | The privacy policy |

`assets/site.css` holds the look, in the extension's own colours. It follows
the system's light or dark mode. `assets/samples.js` is real model output, in
two stories: the tour's ("A very Monday morning", copied from the extension's
`tour-data.js`) and Home's ("A weekend by the lake"). Home's sample card
rotates its story through six languages (`assets/carousel.js`), one
`data-story` per language: `lake`, then `lake-zh`, `lake-es`, `lake-hi`,
`lake-ar` and `lake-tr`, all recorded from production on 2026-11-14 the way
the extension asks (`/v1/mark`, then `/v1/emoji`; Gemma 4 E4B decoder). The
note at the top of `samples.js` says how the texts were chosen. Dots after
the six tabs open a note ("Don't see your language? Emojinize works the same
in any language.") with "Try it on your own text" under it (`a.pen` in
site.css, a soft button across the note), which opens Write, so nobody takes
the six for the full list.

Home's buttons are one row: Add to Chrome (or "Emojinize is installed"),
Watch the trailer, and Try it out, which opens Write. The last two are quiet
pills alike, each with a round icon at its edge (a play button, a pencil).
`site.js` measures the row (`data-rows`): one line where all three fit, else
the first on a line of its own and the other two side by side under it, else
one column.

Home's trailer is `assets/trailer.mp4`, the 52-second film (1920x1080, 60 fps,
H.264 and AAC, 9.4 MB, its index at the front so it streams), hosted here
rather than on YouTube, which would set cookies. Watch the trailer, beside Add
to Chrome, plays it in the sample's place (`assets/trailer.js`): the sample
card and the trailer's frame share one grid cell, the switch is at once with
a small settle, and on phones and tablets the page scrolls to it. Until then
it shows `assets/trailer-poster.jpg` (a frame at 0:11) and downloads nothing.
Its control bar is the site's own, laid out like the browser's; its full
screen grows the trailer over the page and shrinks it back (the button, the x
in the window's corner, Escape, or a click beside it). The x on the frame goes
back to the sample. Nothing about the trailer is counted.

Links open in the same tab, to the site's own pages and away from it (the
Chrome Web Store, the feedback form), as most sites do; Back comes back. The
one exception is the tour, a walk-through people are in the middle of: there,
everything that leaves it (Add to Chrome, the header's Chrome Store, the store
link in the pin step, Try it now, the extension's privacy link) opens beside
it, so the tour stays as they left it, says so to screen readers ("opens in a
new tab"), and the store links let the extension turn that tab into the real
tour once it is installed. A reload keeps the tour as it was: the step,
what was done on it, and which steps were already counted (the tab's
sessionStorage: `emojinize:tour` for the preview, `emojinize-tour` for the
extension's tour from 1.1); a new tab starts at the beginning.

## Preview locally

    python3 -m http.server 8000      # from this folder, then open http://localhost:8000

Add `?preview=installed` to any address to see the page as someone who has
the extension sees it. To run the extension itself against this local copy,
build it with `EMOJINIZE_SITE=http://localhost:8000 node build.js` in
emojinize-web-extension and load its `dist/` unpacked.

## Services (`assets/config.js`)

Served from emojinize.com the site uses the production Workers; served from
localhost, the dev ones (which accept `http://localhost:8000`).

- **Write**, for visitors without the extension: the inference gateway
  (emojinize-server `gateway/`) with `WEB_TOKEN`, the gateway's token for this
  site. It is public, like the extension's: what it buys is a budget of its
  own (20 requests per address a minute, one text of at most 10,000
  characters, its words sent in requests of 256), and deleting the gateway's
  `WEB_TOKEN` secret turns the demo off without touching the extension. Empty
  here, pressing Emojinize says the demo opens soon. With the gateway's
  `TURNSTILE_SECRET` set, the writer first gets a pass: Cloudflare Turnstile
  (`TURNSTILE_SITE_KEY`, the feedback form's widget) checks for a person, and
  `POST /v1/session` answers with a pass for half an hour from that address,
  kept in the page's memory (`write.js` getPass); locally, Cloudflare's
  always-passing test key and test secret.
- **Feedback**: the feedback Worker (emojinize-server `feedback/`), which keeps
  messages in Cloudflare D1 and counts them for the usage dashboard; Grafana's
  "Emojinize: feedback" dashboard reads them. The form posts
  `{topic, message, source, version, env, turnstile, company}`;
  `company` is a field people never see, which bots fill in. `topic` is one of
  `broken`, `idea`, `experience` and `other` (the Worker also still takes
  `quality`, the "An emoji didn't fit" tile the form had until 2026-11-30),
  and `source` one of
  `popup`, `tour`, `prompt`, `uninstall` and `site`: the telemetry Worker's
  `FEEDBACK_VOCAB`. With `TURNSTILE_SITE_KEY` set (and the Worker's
  `TURNSTILE_SECRET`), the form also needs a Cloudflare Turnstile token. With
  `FEEDBACK_ENDPOINT` empty, the page links to the old Tally form instead.

## Where the extension takes over

The extension emojinizes nothing on this site (since 2026-11-27): its page
scripts run on every other site but stay off this one, and on Home, Feedback,
Privacy and the rest its popup says "Emojiception is forbidden: cannot
emojinize the Emojinize :)." The writer and the tour are the exceptions: there
the extension runs scripts of its own. Three attributes on `<html>`, set by a
content script at `document_start` on emojinize.com, are the whole hand-off:

- `data-emojinize-extension="<version>"`: the extension is installed. Pages
  then show what is marked `data-when="installed"` and hide `data-when="new"`
  (Home's Add to Chrome becomes "Emojinize is installed"; Watch the trailer,
  Try it out and the rest of Home stay as they are).
- `data-emojinize-writer="host"`: the extension runs the writer (its
  `write.js`). `assets/write.js` then leaves the box alone, and the extension
  drives `#writer` (`data-state` edit or result), `#text`, `#go`, `#edit`,
  `#result`, `#copies`, `#copy-annotated`, `#copy-replaced`, `#reveal`,
  `#count`, `#keys`, `#status`, `#why`, `#service`/`#service-text` and
  `#pager`/`#prev`/`#next`/`#page-of`, with the reader's own settings and
  10,000 characters.
- `data-emojinize-tour="host"`: the extension runs the tour (its
  `welcome.js`, on the real popup, right click and shortcuts). `assets/tour.js`
  then leaves it alone, and the extension builds each step into `#step`, lists
  the steps in `#rail`, and answers `#dots`, `#back` and `#next`. Each step's
  three title emoji are read by both tours from `#tour-deco` (JSON keyed by
  step: welcome, pin, page, select, write, display, finish), so a new row is
  changed there only.
  Only the tour's own controls are marked `data-emojinize="ui"` on that page:
  the extension emojinizes the sample story inside `#step`.
  Without the extension, `assets/tour.js` shows the preview there instead:
  what Emojinize does, tried on stand-ins for what the extension draws (the
  menu, the selection button and card, the display settings), the pin step
  saying how once it is installed, the first step suggesting the extension first
  for the hands-on tour, the last one Add to Chrome. Its store links open
  beside the tour, and on a fresh install the extension reloads every open
  tour tab, so the preview becomes the real tour.

Everything the extension should not annotate also carries
`data-emojinize="ui"` (the header, and every page's working parts). The page
pass skips it. That matters on the tour, where the page pass runs; elsewhere it
backs up the rule above for builds older than it.

## The privacy policy

This is now the policy's home. The Chrome Web Store listing's data-use
answers are read together with it (emojinize-web-extension
`site/README.md`): change this page first, then the answers and the code.
`emojinize.pages.dev/privacy.html`, the store listing's old link, redirects
here.
