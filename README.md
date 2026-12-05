# Desai Vahi — દેસાઈ વહી

The Desai family register. 117 people, 5 generations, English and Gujarati.

**Live:** https://desai-family-tree.desaii.workers.dev/
**Password:** `DesaiVahi2026` — change it before you share (see below)

> The old GitHub Pages address, `tirth8128.github.io/Desai-family-tree/`, serves
> an earlier build with every name readable in the page source. Update or take it
> down before sharing anything.

---

## It's locked

The register is encrypted with AES-256-GCM. `index.html` contains no names, dates or numbers — only an encrypted blob. Open the page source without the password and there is nothing readable there.

Someone who gets the link but not the password sees only the password screen. `robots.txt` and a `noindex` tag keep it out of search results.

**What this protects against:** the link being forwarded outside the family, or turning up in a Google search.

**What it doesn't:** anyone you give the password to can pass it on. Treat it like a house key — fine for family, and change it if it travels further than you meant.

---

## Files

| file | what it is | goes on GitHub? |
|---|---|---|
| `index.html` | the site, register encrypted inside | yes |
| `encrypt.html` | tool to re-lock after edits | yes — harmless, it holds no data |
| `family-register.json` | **the readable copy** | **no — keep this private** |
| `photos/` | family photos | yes |
| `robots.txt` | keeps search engines out | yes |
| `.gitignore` | keeps the readable copy off GitHub | yes |
| `manifest.webmanifest` | makes it installable as an app | yes |
| `sw.js` | offline cache | yes |
| `icon-*.png`, `apple-touch-icon.png` | home screen icons | yes |
| `make-icons.mjs` | regenerates those icons | yes |
| `build.mjs` | builds `public/` for deploying | yes |
| `wrangler.toml` | Cloudflare settings | yes |

`family-register.json` is your master copy. Keep it in Google Drive or on your laptop. If you lose it, you can still get it back by opening the site with the password.

The `.gitignore` already lists `family-register.json`, so `git add .` will skip it. Don't force it in with `git add -f`.

---

## Changing anything

Adding a person, adding a photo, changing the password — same four steps:

1. Edit `family-register.json`
2. Open `encrypt.html` in your browser (double-click the file)
3. Paste the JSON, set the password, click **Lock it**
4. Copy the `const VAULT=` line it gives you, and replace that line in `index.html` on GitHub

The tool checks your edits before locking — it catches typos in parent or spouse ids, duplicate ids, and missing names.

### One person's entry

```json
{
 "id": "tirth",
 "name": "Tirth P Desai",
 "g": "male",
 "p": "parag",
 "s": "nidhi",
 "dob": "1996-10-14",
 "dod": "",
 "anniv": "",
 "photo": "photos/tirth.jpg",
 "phone": "",
 "email": "",
 "city": "Waterloo",
 "note": ""
}
```

| field | meaning |
|---|---|
| `id` | unique, no spaces — this is how people link to each other |
| `g` | `male` or `female` |
| `p` | id of **one** parent |
| `s` | id of spouse — **set it on both people** |
| `nickname` | the pet name the family actually uses — searchable, and shown under the formal name |
| `dob` | `1996-10-14`, or `--10-14` when the day is known but not the year, or just `1996` |
| `dod` | fill in for someone who has passed — adds a ✦ and softens the portrait |
| `anniv` | wedding date, **set it on both spouses** — same formats as `dob` |
| `photo` | `photos/filename.jpg` |
| `city` | shown beside the name in lists — the safe one to fill in widely |
| `address` | full address, shown only on the person's own page |
| `phone` `email` `note` | optional |

Searching matches `nickname` as well as `name`, in either script — typing
`બાપુજી` or `Chintu` finds the right person.

### Dates without a year

Most of these dates came out of the WhatsApp group, where a birthday wish gives
the day but never the year. Write those as `--10-14` — day and month, year left
open. They appear in Dates and repeat every year like any other; they just can't
show an age. Fill the year in later and the age starts showing on its own.

`anniv` goes on **both** spouses, the same way `s` does. Dates lists the couple
once, under both names. It stays quiet once one of them has passed — the
remembrance carries that day instead.

Only the eldest ancestors have `"p": null`.

### Photos

Drop the image in `photos/`, name it after the person's id, then set `"photo": "photos/tirth.jpg"`. Square crops look best; keep them under 300 KB.

A photo won't show up until you re-lock — the filename lives inside the encrypted blob.

### Names still to fill in

None left — every placeholder now has a real name. Eight ids still read `x_patel1`, `x_harshil`, `x_sarap`, `x_megha`, `x_ambar`, `x_sneha`, `x_saumil`, `x_meghachild` from when the names were unknown; leave those alone, since other people link to them. If a new placeholder ever goes in, replace the `name` when you find out and not the `id`, for the same reason.

---

## Before you add phone numbers

Encryption means the data isn't public, which is a real improvement. But the password will circulate in a WhatsApp group eventually, so it's worth asking people before publishing their phone number, address or date of birth. `city` alone gives most of the usefulness with none of the exposure.

---

## Sharing it

Send the link and the password as **two separate messages**. If the link ever gets forwarded on its own, it's useless without the password.

---

## Deploying

The site is on Cloudflare Workers. Two commands:

```
node build.mjs      # builds public/ — only the files safe to publish
npx wrangler deploy
```

**Never point Cloudflare at the repo root.** It uploads whatever directory you
give it and it does not read `.gitignore`, so the root would publish
`family-register.json`. `build.mjs` copies an explicit allowlist into `public/`
instead, and refuses to build if a private file appears in the output or if the
page references a file that isn't being shipped.

---

## Installing it as an app

The site is a PWA, so it installs onto a phone's home screen with an icon and no browser bars — and it works with no signal once opened.

**Android / Chrome:** open the link, tap the ⋮ menu, tap **Add to Home screen** (or accept the install banner if it appears).

**iPhone / Safari:** open the link, tap the Share button, scroll down, tap **Add to Home Screen**. This must be done in Safari — Chrome on iPhone can't install apps.

**Desktop Chrome or Edge:** an install icon appears at the right of the address bar.

After installing it looks and behaves like any other app. The password is asked once per session.

### After you publish changes

Phones cache the app. When you update the register, open `sw.js` and bump the version:

```js
const CACHE = "desai-vahi-v2";   // was v1
```

Deploy that alongside your `index.html` change and everyone's copy refreshes next time they open it with signal.

### Changing the icon

Edit the geometry at the top of `make-icons.mjs`, then:

```
node make-icons.mjs
```

It rewrites all four PNGs. Bump the `sw.js` version too, or phones keep the old icon.

### Why not the App Store?

Apple charges $99/year and Google $25 one-off, both with review queues, and a family register would likely be rejected as not having broad appeal. A PWA gives you the icon, the full-screen feel and offline access for nothing.
