# Silicon Relics

A catalogue of every public repository on [vs-sr-dev](https://github.com/vs-sr-dev): console games on PC (recompiled, interpreted or rebuilt), ports to other consoles, emulators, homebrew, platform research and format documentation. There is one room per machine, ordered by the year it came out, plus the pieces still in the workshop that are not published yet.

Live at **https://vs-sr-dev.github.io/silicon-relics/**

The site is fully static: vanilla HTML, CSS and JS, no framework and no dependencies. One Node script turns the curated JSON in `content/` into everything that is served: the catalogue page with every room and label already in its HTML, one page per repository, and a sitemap. Everything works without JavaScript; with it, the page gains the filters, the search and the card dialog.

## Structure

| File | Role |
|---|---|
| `index.html` | The catalogue page. Hand-written, except the regions between `<!--sr:NAME-->` and `<!--/sr:NAME-->`, which the build fills (rooms, labels, figures, timeline, JSON-LD). Its `<head>` holds the Search Console verification tag: keep it there |
| `render.js` | Every piece of catalogue markup, as functions of `window.SR`. Run by the build to pre-render, and by the browser to redraw |
| `app.js` | Behaviour only: filters, search, folding shelves, the card dialog. Content changes never touch it |
| `style.css` | The museum-catalogue theme, light and dark, for the catalogue and the entry pages |
| `data.js` | **Generated.** `window.SR`, the catalogue as data |
| `p/<repo>/index.html` | **Generated.** One entry page per public repository, at `…/silicon-relics/p/<repo>/`: the full card, its canonical URL, JSON-LD, the link to GitHub, the machine's room and the connected entries |
| `about/index.html` | **Generated** from `content/about.html`: the keeper's page, with `ProfilePage` JSON-LD. The bylines and the footer link to it |
| `sitemap.xml` | **Generated.** The catalogue and every entry page, `lastmod` from the repository's last push |
| `sitemap.txt` | **Generated.** The same URLs as a plain-text sitemap, one per line: submitted in Search Console beside the XML one |
| `404.html` | **Generated.** Served by GitHub Pages for any missing path; points back to the catalogue |
| `content/github.json` | `gh repo list` metadata, public repositories only, with main language and licence |
| `content/catalog.json` | One curated entry per repository: title, tagline, summary, highlights, status, bar, and the evidence for the bar |
| `content/overrides.json` | Hand corrections applied on top of the catalogue, plus each entry's screenshots (`shots`), their alternative text (`alts`, in the same order) and icon |
| `content/about.html` | The text of the About page (body only); its `updated:` line is the page's `lastmod` in the sitemap, so change it with the text |
| `content/workshop.json` | Work not yet on GitHub, kept spoiler-free: one neutral line each and no page of its own (`al` holds the screenshots' alternative text) |
| `tools/build-data.mjs` | Builds everything generated above from `content/`; holds the machine table, the repository → machine map and the repositories left out (`EXCLUDE`: the site's own, and forks that hold no work of ours) |
| `assets/` | Optimised screenshots |
| `assets/fonts/` | The three typefaces, served from the site (Latin and Latin Extended subsets, woff2), with their SIL Open Font Licence texts. The `@font-face` rules are at the top of `style.css`: the text and mono faces use `font-display: optional` (no late reflow, no layout shift), the display face `swap`. No font is preloaded: as measured, it delayed the first paint |

## Updating

```sh
# 1. refresh the GitHub metadata (public repos only; Bash, not PowerShell)
gh repo list vs-sr-dev --limit 400 --json name,description,isPrivate,isFork,isArchived,createdAt,pushedAt,stargazerCount,primaryLanguage,licenseInfo \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=JSON.parse(s).filter(r=>!r.isPrivate).map(({isPrivate,primaryLanguage,licenseInfo,...r})=>({...r,language:primaryLanguage?primaryLanguage.name:null,license:licenseInfo&&licenseInfo.key!=="other"?{key:licenseInfo.key,name:licenseInfo.name}:null})).sort((x,y)=>x.name.localeCompare(y.name));require("fs").writeFileSync("content/github.json",JSON.stringify(a,null,1)+"\n")})'

# 2. see what changed
node tools/build-data.mjs --check
#    NEW  public but not catalogued → add an entry to content/catalog.json (or EXCLUDE it)
#    GONE catalogued but no longer public
#    MACH no machine → add the repository to MACHINE in tools/build-data.mjs
#    ALT  a screenshot list and its alternative texts differ in length
#    DESC two entry pages would share a meta description

# 3. build: data.js, the regions of index.html, p/<repo>/, sitemap.xml and sitemap.txt, 404.html
node tools/build-data.mjs

# 4. preview over HTTP (an entry page is a folder: p/<repo>/ needs a server to find its index.html)
python -m http.server 8000      # then http://localhost:8000/
```

Commit the generated files with the content: GitHub Pages serves the repository as it is. A repository that stops being public loses its page at the next build.

A status change is a small edit: change `status`, `progress` and `progress_basis` for the entry in `content/catalog.json`, or add a correction to `content/overrides.json`. When two sources about a repository disagree, the most recent note counts.

## The bars

Every bar measures how close the object is to the finish line its own repository declares, and every card says what 100 % means. Ports follow a fixed ladder (5 analysis · 15 builds · 25 first picture · 35 title · 50 in-game · 65 a long stretch plays · 80 most of the game · 90 finished with rough edges · 100 finished and verified). Whole-library kits count the cartridges that run identically. Game-driven kits weigh their subsystems and their furthest port. Emulators count the library that plays. Write-ups measure how much of the object is accounted for. The full table is on the page, under "How to read the bars".

## Search engines and crawlers

The catalogue is readable without running any script: `index.html` carries every room, label and link, and each label is a link to its entry page, so crawlers that do not execute JavaScript see the whole catalogue. Each entry page has its own `<title>` and description built from the data, a canonical URL with a trailing slash, Open Graph tags and schema.org JSON-LD (`SoftwareSourceCode`, or `TechArticle` for write-ups, with a `BreadcrumbList`). `sitemap.xml` and `sitemap.txt` are submitted in Search Console. There is no `robots.txt`: it would have to live at the root of `vs-sr-dev.github.io`, outside this repository.

## Hosting

GitHub Pages, served from the root of the `main` branch. Every path is relative, except in `404.html`: GitHub Pages serves it at any depth, so it sets `<base href="/silicon-relics/">`.
