#!/usr/bin/env node
/* ============================================================
   SILICON RELICS — site builder
   Reads content/*.json and writes everything the site serves.
   Run from the repository root:

     node tools/build-data.mjs            # build
     node tools/build-data.mjs --check    # report only, write nothing

   In:  content/github.json    gh repo list output (public repos only)
        content/catalog.json   one curated entry per repository
        content/overrides.json hand corrections, applied on top
        content/workshop.json  pieces not yet published (no repository)
   Out: data.js                window.SR, read by render.js and app.js
        index.html             the regions between <!--sr:NAME--> markers,
                               pre-rendered with render.js (the rest of the
                               file is hand-written and left alone)
        p/<repo>/index.html    one entry page per public repository
        sitemap.xml, sitemap.txt, 404.html
   ============================================================ */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import vm from "node:vm";

const ROOT = new URL("../", import.meta.url);
const at = p => new URL(p, ROOT);
const read = p => JSON.parse(readFileSync(at(p), "utf8"));
const CHECK = process.argv.includes("--check");

/* ---------- configuration ---------- */

const SITE = {
  title: "Silicon Relics",
  owner: "vs-sr-dev",
  since: "2026-03",
  updated: new Date().toISOString().slice(0, 10),
  kofi: "https://ko-fi.com/samuelevoltan",
};
/* The address the site is served from: canonical URLs, og:url, the sitemap. */
const HOME = "https://vs-sr-dev.github.io/silicon-relics/";
const KEEPER = { name: "Samuele Voltan", url: "https://github.com/vs-sr-dev" };

/* Repositories that are not showcase entries: tools of the site itself,
   and forks that hold no work of ours (skyroads-port is jag-skyroads' frozen reference). */
const EXCLUDE = new Set(["mame", "vs-sr-dev", "silicon-relics", "skyroads-port"]);

/* Machines: id → name, maker, year of release. The rooms are ordered by year. */
const PLATFORMS = {
  channelf: ["Fairchild Channel F", "Fairchild", 1976],
  apple2: ["Apple II", "Apple", 1977],
  pc: ["PC — DOS & Windows", "IBM PC & compatibles", 1981],
  coleco: ["ColecoVision / ADAM", "Coleco", 1982],
  loopy: ["Casio PV-1000 / Loopy", "Casio", 1983],
  arcade: ["Arcade", "Konami", 1984],
  smaky: ["Smaky 100", "Epsitec, Lausanne", 1984],
  a7800: ["Atari 7800", "Atari", 1986],
  pce: ["PC Engine / TurboGrafx-16", "NEC / Hudson", 1987],
  x68000: ["Sharp X68000", "Sharp", 1987],
  md: ["Mega Drive / Genesis", "Sega", 1988],
  fmtowns: ["FM Towns / Marty", "Fujitsu", 1989],
  gb: ["Game Boy / Game Boy Color", "Nintendo", 1989],
  lynx: ["Atari Lynx", "Atari / Epyx", 1989],
  gx4000: ["Amstrad GX4000", "Amstrad", 1990],
  gmaster: ["Hartung Game Master", "Hartung", 1990],
  gamegear: ["Sega Game Gear", "Sega", 1990],
  snes: ["Super Nintendo", "Nintendo", 1990],
  cdi: ["Philips CD-i", "Philips", 1991],
  vis: ["Tandy / Memorex VIS", "Tandy / Microsoft", 1992],
  watara: ["Watara Supervision", "Watara", 1992],
  a3do: ["3DO", "Panasonic / The 3DO Company", 1993],
  cd32: ["Amiga CD32 / CDTV", "Commodore", 1993],
  jaguar: ["Atari Jaguar / CD", "Atari", 1993],
  playdia: ["Bandai Playdia", "Bandai", 1994],
  ps1: ["PlayStation", "Sony", 1994],
  s32x: ["Sega 32X", "Sega", 1994],
  saturn: ["Sega Saturn", "Sega", 1994],
  n64: ["Nintendo 64", "Nintendo", 1996],
  pasogo: ["Koei PasoGo", "Koei", 1996],
  pippin: ["Bandai Pippin", "Bandai / Apple", 1996],
  gamecom: ["Tiger Game.com", "Tiger Electronics", 1997],
  dc: ["Dreamcast", "Sega", 1998],
  ngpc: ["Neo Geo Pocket Color", "SNK", 1999],
  ws: ["WonderSwan / Color", "Bandai", 1999],
  ps2: ["PlayStation 2", "Sony", 2000],
  gba: ["Game Boy Advance", "Nintendo", 2001],
  gc: ["GameCube", "Nintendo", 2001],
  keitai: ["i-appli keitai", "NTT DoCoMo", 2001],
  bpc: ["Pocket Challenge V2", "Benesse", 2002],
  zodiac: ["Tapwave Zodiac", "Tapwave", 2003],
  nds: ["Nintendo DS", "Nintendo", 2004],
  gamewave: ["ZAPiT Game Wave", "ZAPiT", 2005],
  x360: ["Xbox 360", "Microsoft", 2005],
  hyperscan: ["Mattel HyperScan", "Mattel", 2006],
  ps3: ["PlayStation 3", "Sony", 2006],
  wii: ["Wii", "Nintendo", 2006],
  android: ["Android", "Google", 2008],
  didj: ["LeapFrog Didj", "LeapFrog", 2008],
  mobigo: ["VTech MobiGo", "VTech", 2010],
  wiiu: ["Wii U", "Nintendo", 2012],
  multi: ["Many machines", "Work that spans platforms", null],
  original: ["Original work", "Not a relic: a game of its own", null],
};

/* Repository → machine, where the name prefix does not say it. A ported game
   lives in the room of the machine it comes from; a kit in its console's. */
const MACHINE = {
  wiikit: "wii", saturnkit: "saturn", ndskit: "nds", "3dokit": "a3do", ps2kit: "ps2", ps3kit: "ps3",
  fmtownskit: "fmtowns", watarakit: "watara", "7800kit": "a7800", tg16kit: "pce", wskit: "ws",
  gbkit: "gb", mdkit: "md", cd32kit: "cd32",
  casiolator: "loopy", undertow: "gamewave", ecliptic: "zodiac", flick: "hyperscan", mobigoemu: "mobigo",
  didjemu: "didj", "bpc-emu": "bpc", "pasogo-emu": "pasogo", hgmemu: "gmaster", cdipc: "cdi", cdinet: "cdi", adampc: "coleco",
  "ngpc-dreamcast-link-cable": "ngpc", chiproll: "multi", "pc-mediacatalog": "pc",
  "hyperscan-homebrew": "hyperscan", "ngpc-homebrew-notes": "ngpc", "pippin-homebrew": "pippin",
  "fcf-quest": "channelf", "fcf-bufo": "channelf", "fcf-wander": "channelf", "psx-lba": "ps1", "ds-lba": "nds", "jag-lba": "jaguar",
  "jag-monkeyisland": "jaguar", "jag-indianajonesfoa": "jaguar", "jag-skyroads": "jaguar", "jag-samnmax": "jaguar",
  "hs-lba": "hyperscan", "coleco-ff": "coleco", "gamewave-doom": "gamewave", "3do-omf2097": "a3do",
  "pc-highlander": "jaguar", "pc-rpgmaker3": "ps2", "pc-ragnarokodysseyace": "ps3", "pc-3ddotgameheroes": "ps3",
  "pc-infiniteundiscovery": "x360", "pc-mikie": "arcade", "pc-megamanxcm": "gc",
  "pc-extermination": "ps2", "pc-dynastywarriors2": "ps2",
  "pc-thequeenofduellist": "fmtowns", "pc-4ddriving": "fmtowns", "pc-abelsmt": "fmtowns",
};
const PREFIX = { "3do": "a3do", cd32: "cd32", cdi: "cdi", dc: "dc", vis: "vis", apple2: "apple2",
  android: "android", keitai: "keitai", gc: "gc", nds: "nds", ps1: "ps1", ps2: "ps2", ps3: "ps3",
  snes: "snes", wii: "wii", wiiu: "wiiu", n64: "n64", xbox360: "x360", dos: "pc", tales: "multi" };
const KIT_MACHINE = { wiikit: "wii", saturnkit: "saturn", ndskit: "nds", "3dokit": "a3do",
  ps2kit: "ps2", ps3kit: "ps3", fmtownskit: "fmtowns", cd32kit: "cd32" };

const SECTION = { kit: "recomp", "recomp-port": "recomp", "interpreted-port": "recomp", "source-port": "ports", reimplementation: "ports",
  homebrew: "homebrew", emulator: "tools", tool: "tools", research: "research", "re-notes": "research" };

/* A console game rebuilt for PC (reimplementation, target PC) sits with the other console games
   on PC, as in the profile README; one rebuilt for another console is a port. */
function sectionOf(e) {
  if (e.category.startsWith("doc")) return "docs";
  if (e.category === "reimplementation" && e.target_platform === "PC") return "recomp";
  return SECTION[e.category];
}
function machineOf(e) {
  if (e.machine) return e.machine;
  if (MACHINE[e.repo]) return MACHINE[e.repo];
  const pre = e.repo.split("-")[0];
  if (e.category.startsWith("doc")) return pre === "pc" ? "pc" : (PREFIX[pre] || "multi");
  if (e.kit && KIT_MACHINE[e.kit]) return KIT_MACHINE[e.kit];
  return PREFIX[pre] || null;
}
function familyOf(e) {
  if (!e.category.startsWith("doc")) return null;
  if (/tales/.test(e.repo)) return "tales";
  const pre = e.repo.split("-")[0];
  return pre === "dos" ? "pc" : pre;
}

/* ---------- data ---------- */

const github = read("content/github.json");
const catalog = read("content/catalog.json");
const overrides = read("content/overrides.json");
const workshop = read("content/workshop.json");

const meta = new Map(github.map(r => [r.name, r]));
const problems = [];

const entries = catalog.map(e => Object.assign({}, e, overrides[e.repo] || {}));
const known = new Set(entries.map(e => e.repo));

for (const r of github) if (!EXCLUDE.has(r.name) && !known.has(r.name))
  problems.push(`NEW   ${r.name} is public but not in content/catalog.json — catalogue it`);
for (const e of entries) if (!meta.has(e.repo))
  problems.push(`GONE  ${e.repo} is in the catalogue but not public on GitHub`);
for (const k of Object.keys(overrides)) if (!k.startsWith("_") && !known.has(k))
  problems.push(`OVR   override for unknown repository ${k}`);

const repos = entries.filter(e => meta.has(e.repo)).map(e => {
  const m = meta.get(e.repo);
  const p = machineOf(e);
  if (!p || !PLATFORMS[p]) problems.push(`MACH  ${e.repo}: no machine (${p})`);
  const shots = e.shots || [];
  if (e.alts && e.alts.length !== shots.length) problems.push(`ALT   ${e.repo}: ${e.alts.length} alts for ${shots.length} shots`);
  return {
    r: e.repo, t: e.title, c: e.category, sec: sectionOf(e),
    p, fam: familyOf(e), y: e.subject_year, mk: e.maker, k: e.kit,
    sp: e.subject_platform || null, tp: e.target_platform || null,
    g: e.tagline, su: e.summary, h: e.highlights || [], s: e.status, v: Math.max(0, Math.min(100, e.progress | 0)),
    m: e.measure, b: e.progress_basis, f: e.first || null,
    shots, al: e.alts || [], icon: e.icon || null, px: !!e.pixel, ln: e.links || [],
    cr: m.createdAt, pu: m.pushedAt.slice(0, 10), lang: m.language || null, lic: m.license || null,
  };
});

for (const w of workshop.items) {
  if (!PLATFORMS[w.p]) problems.push(`MACH  workshop ${w.id}: unknown machine ${w.p}`);
  if (w.al && w.al.length !== (w.shots || []).length) problems.push(`ALT   workshop ${w.id}: alts and shots differ`);
}

const used = new Set(repos.map(r => r.p).concat(workshop.items.map(w => w.p)));
const platforms = Object.fromEntries(Object.entries(PLATFORMS).filter(([k]) => used.has(k))
  .map(([k, [n, mk, y]]) => [k, { n, mk, y }]));

const SR = { site: SITE, platforms, repos, workshop };

/* render.js is a browser script; run it here in a context of its own. */
const ctx = {};
vm.runInNewContext(readFileSync(at("render.js"), "utf8"), ctx, { filename: "render.js" });
const V = ctx.SRRender(SR);
const { esc, KIND, STATUS, PL } = V;

/* ---------- entry pages ---------- */

const pageUrl = r => HOME + "p/" + r + "/";
const short = s => String(s || "").replace(/^PC \((.+)\)$/, "$1");
const sentence = s => (s = String(s || "").trim()) && (/[.!?]$/.test(s) ? s : s + ".");
function clip(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1).replace(/[\s,;:—–-]+\S*$/, "");
  return cut + "…";
}

/* <title>: what the object is, for which machine — the words a search uses. */
function pageTitle(r) {
  const sp = short(r.sp), tp = short(r.tp);
  const T = {
    kit: () => `${r.t}: ${r.sp} ${V.portsOf(r.r).some(p => p.c === "interpreted-port") ? "toolkit for PC ports" : "static recompilation toolkit"}`,
    "recomp-port": () => `${r.t} (${sp}) recompiled for ${tp}`,
    "interpreted-port": () => `${r.t} (${sp}) on ${tp}, from its original code`,
    "source-port": () => `${r.t} (${sp}) on ${tp}`,
    reimplementation: () => `${r.t} (${sp}) on ${tp}`,
    homebrew: () => `${r.t}: ${tp || sp} homebrew`,
    emulator: () => `${r.t}: ${r.sp} emulator`,
    "doc-title": () => `${r.t}${/\(/.test(r.t) ? "" : ` (${sp})`}: reverse-engineering write-up`,
    "doc-index": () => r.t,
    "doc-platformnotes": () => r.t,
  }[r.c];
  return T && r.sp ? T() : r.sp ? `${r.t}: ${r.sp} ${KIND[r.c].toLowerCase()}` : `${r.t}: ${KIND[r.c].toLowerCase()}`;
}
/* meta description: the tagline, then the summary's first sentence while there is room. */
function pageDescription(r) {
  let d = sentence(r.g);
  const first = (String(r.su || "").match(/^.+?[.!?](\s|$)/) || [""])[0].trim();
  if (d.length < 110 && first) d += " " + first;
  return clip(d, 160);
}

/* Entries connected to this one, from what the data already says. */
const repoNames = repos.map(r => r.r).filter(n => n.length >= 5);
const mentionRe = n => new RegExp(`(^|[^a-z0-9-])${n.replace(/[-]/g, "\\-")}(?![a-z0-9-])`, "i");
const RE = new Map(repoNames.map(n => [n, mentionRe(n)]));
const textOf = r => [r.g, r.su, r.b, r.f, ...(r.h || [])].join(" \n ");
const linksTo = r => (r.ln || []).map(l => (l.url.match(/^https:\/\/github\.com\/vs-sr-dev\/([^/#?]+)\/?$/) || [])[1]).filter(Boolean);
const mentions = new Map(repos.map(r => [r.r, new Set(repoNames.filter(n => n !== r.r && RE.get(n).test(textOf(r))).concat(linksTo(r)).filter(n => V.byId.has(n) && n !== r.r))]));

function related(r) {
  const out = new Map();
  const add = (id, why) => { if (id !== r.r && V.byId.has(id) && V.byId.get(id).r && !out.has(id)) out.set(id, why); };
  if (r.k) add(r.k, "the toolkit it is built on");
  if (r.c === "kit") V.portsOf(r.r).forEach(p => add(p.r, "built on it"));
  mentions.get(r.r).forEach(n => add(n, "named in this entry"));
  repos.forEach(o => { if (mentions.get(o.r).has(r.r)) add(o.r, "names this entry"); });
  if (r.sec === "docs" && r.fam) repos.filter(o => o.fam === r.fam && o.c !== "doc-title" && o.c !== r.c)
    .forEach(o => add(o.r, o.c === "doc-platformnotes" ? "the platform checklist" : "the index"));
  return [...out];
}
function roomSiblings(r) {
  if (r.sec === "docs") return [];
  return repos.filter(o => o.p === r.p && o.r !== r.r && o.sec !== "docs").sort((a, b) => a.t.localeCompare(b.t));
}

const ICON = readFileSync(at("index.html"), "utf8").match(/<link rel="icon"[^>]*>/)[0];
/* The fonts are served from assets/fonts/ by @font-face rules in style.css, with
   font-display: swap. No preload: measured on slow 4G, preloading them competed with the
   HTML and CSS and pushed the first paint later (2026-12-09: 708 ms without, 1160 ms with). */
/* The keeper. His page is about/ (content/about.html); sameAs lists the profiles that page links to. */
const ABOUT = HOME + "about/";
const PERSON = { "@type": "Person", "@id": HOME + "#keeper", name: KEEPER.name, url: ABOUT,
  description: "Translator and copywriter, musician and composer (Light Theory), and AI-powered retro developer.",
  knowsLanguage: ["it", "en", "fr", "ja", "bg"],
  sameAs: [KEEPER.url, SITE.kofi, "https://open.spotify.com/artist/6FvEwWalRaEaSXdTrlv9sk"] };
/* Every page's graph carries the nodes it points at by @id (the site, its keeper), so that a
   validator reading one page alone sees them typed, not as bare references. */
const WEBSITE = { "@type": "WebSite", "@id": HOME + "#website", url: HOME, name: SITE.title, inLanguage: "en",
  description: "A catalogue of static recompilations, ports, emulators, homebrew and format documentation for forgotten machines. Every object is a public repository.",
  author: { "@id": PERSON["@id"] }, publisher: { "@id": PERSON["@id"] } };
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const footer = base => `<footer class="foot">
  <p><a href="${base}about/" rel="author">${esc(KEEPER.name)}</a> · <a href="${KEEPER.url}" target="_blank" rel="noopener">@${SITE.owner}</a> · <a href="${base}">the whole catalogue</a> · last swept ${SITE.updated}</p>
  <p class="kofi">${V.kofi()}</p>
</footer>`;

function entryPage(r, titles) {
  const B = "../../";
  const url = pageUrl(r.r);
  const P = PL[r.p];
  const gh = V.GH + r.r;
  const isDoc = r.sec === "docs";
  const title = titles.get(r.r);
  const desc = pageDescription(r);
  const img = r.shots.length && !/^https?:/.test(r.shots[0]) ? HOME + r.shots[0] : null;
  const where = r.tp && r.sp && r.tp !== r.sp ? `${r.sp} → ${r.tp}` : (r.sp || P.n);
  const sub = [where, r.y, r.mk].filter(Boolean).map(esc).join(" · ");
  const kitLink = r.k && r.c !== "kit" && V.byId.has(r.k) ? ` · on <a href="../${r.k}/">${esc(r.k)}</a>` : (r.k && r.c !== "kit" ? " · on " + esc(r.k) : "");

  const work = {
    "@type": isDoc ? "TechArticle" : "SoftwareSourceCode", "@id": url + "#work",
    [isDoc ? "headline" : "name"]: r.t, description: r.su || r.g, url,
    ...(isDoc ? { sameAs: gh } : { codeRepository: gh }),
    ...(!isDoc && r.lang ? { programmingLanguage: r.lang } : {}),
    ...(r.lic ? { license: `https://choosealicense.com/licenses/${r.lic.key}/` } : {}),
    author: { "@id": PERSON["@id"] }, dateCreated: r.cr.slice(0, 10), dateModified: r.pu,
    ...(isDoc ? { datePublished: r.cr.slice(0, 10) } : {}),
    about: { "@type": "Thing", name: r.sp || P.n },
    ...(r.shots.length ? { image: r.shots.filter(s => !/^https?:/.test(s)).map(s => HOME + s) } : {}),
    isPartOf: { "@id": HOME + "#website" },
  };
  const crumbs = { "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: SITE.title, item: HOME },
    { "@type": "ListItem", position: 2, name: r.t, item: url }] };

  const rel = related(r);
  const sibs = roomSiblings(r).filter(o => !rel.some(([id]) => id === o.r));
  const li = (o, why) => `<li><a href="../${o.r}/">${esc(o.t)}</a> <small>${esc(KIND[o.c])}${o.p !== r.p ? " · " + esc(V.pName(o.p)) : ""}${why ? " · " + esc(why) : ""}</small></li>`;
  const facts = [
    ["Repository", `<a href="${gh}" target="_blank" rel="noopener">github.com/${SITE.owner}/${esc(r.r)}</a>`],
    ["Created", r.cr.slice(0, 10)], ["Last push", r.pu],
    r.lang && !isDoc ? ["Main language", esc(r.lang)] : null,
    r.lic ? ["Licence", esc(r.lic.name)] : null,
  ].filter(Boolean);
  const gallery = V.gallery(r, B);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)} | ${SITE.title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="${esc(KEEPER.name)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${SITE.title}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${img ? `<meta property="og:image" content="${esc(img)}">
<meta property="og:image:alt" content="${esc(V.alt(r, 0))}">
<meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
<meta name="color-scheme" content="light dark">
${ICON}
<link rel="stylesheet" href="${B}style.css">
${ld({ "@context": "https://schema.org", "@graph": [work, crumbs, WEBSITE, PERSON] })}
</head>
<body>
<a class="skip" href="#entry">Skip to the entry</a>
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol>
  <li><a href="${B}">${SITE.title}</a></li>
  <li><a href="${B}#room-${r.p}">${esc(P.n)}</a></li>
  <li aria-current="page">${esc(r.t)}</li>
</ol></nav>
<main id="entry" class="entry">
<header class="entry-top">
  <span class="kind">${esc(KIND[r.c])}${kitLink}</span>
  <h1>${esc(r.t)}</h1>
  <p class="sub">${sub}</p>
  <p class="byline">by <a href="${B}about/" rel="author">${esc(KEEPER.name)}</a></p>
</header>
<div class="entry-body">
<p class="lede">${esc(r.g)}</p>
<p>${esc(r.su || "")}</p>
${r.f ? `<p class="first">${esc(r.f)}</p>` : ""}
${r.h.length ? `<h2>Highlights</h2>\n<ul>${r.h.map(h => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
${r.c === "kit" && V.portsOf(r.r).length ? `<h2>Ports built on ${esc(r.t)}</h2>\n<ul>${V.portsList(r, B)}</ul>` : ""}
<h2>How far it has come</h2>
${V.meter(r)}
<p class="how"><a href="${B}#about">How the bars are measured</a>: every bar answers how close the object is to the finish line its own repository declares.</p>
${gallery ? `<h2>Screenshots</h2>\n<div class="gallery">${gallery}</div>` : ""}
<h2>Source</h2>
<p class="src"><a class="go" href="${gh}" target="_blank" rel="noopener">Open ${SITE.owner}/${esc(r.r)} on GitHub ↗</a></p>
<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
${r.ln.length ? `<ul class="links">${r.ln.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a></li>`).join("")}</ul>` : ""}
${rel.length ? `<h2>Connected entries</h2>\n<ul class="rel">${rel.map(([id, why]) => li(V.byId.get(id), why)).join("")}</ul>` : ""}
${sibs.length ? `<h2>Also in the ${esc(P.n)} room</h2>\n<ul class="rel">${sibs.map(o => li(o)).join("")}</ul>` : ""}
<p class="back"><a href="${B}#room-${r.p}">← The ${esc(P.n)} room</a> · <a href="${B}">The whole catalogue</a></p>
</div>
</main>
${footer(B)}
</div>
</body>
</html>
`.replace(/\n{2,}/g, "\n");
}

/* ---------- index.html: fill the marked regions ---------- */

function fillIndex(html) {
  const st = { f: "all", q: "", open: {} };
  const rooms = V.rooms(st);
  const site = { "@context": "https://schema.org", "@graph": [WEBSITE, PERSON] };
  const regions = {
    ld: ld(site), intro: V.intro(), figures: V.figures(), tl: V.timeline(), "tl-cap": V.tlCap, lately: V.lately(),
    chips: V.chips(st), count: rooms.count, rooms: rooms.html,
    "ws-asof": SR.workshop.asof, since: SITE.since, updated: SITE.updated, kofi: V.kofi(),
  };
  for (const [k, v] of Object.entries(regions)) {
    const re = new RegExp(`(<!--sr:${k}-->)[\\s\\S]*?(<!--/sr:${k}-->)`);
    if (!re.test(html)) throw new Error(`index.html has no <!--sr:${k}--> region`);
    html = html.replace(re, (_, a, b) => a + v + b);
  }
  return html;
}

/* ---------- sitemap, 404 ---------- */

const sitemapEntries = () => [[HOME, SITE.updated], [ABOUT, about.updated]]
  .concat(repos.slice().sort((a, b) => a.r.localeCompare(b.r)).map(r => [pageUrl(r.r), r.pu]));
function sitemap() {
  const u = ([loc, mod]) => `  <url><loc>${loc}</loc><lastmod>${mod}</lastmod></url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries().map(u).join("\n")}
</urlset>
`;
}
/* The same URLs as a plain-text sitemap (one per line, UTF-8, no dates), which Search
   Console also accepts: submitted beside sitemap.xml, it is a second way in. */
const sitemapText = () => sitemapEntries().map(([loc]) => loc).join("\n") + "\n";
/* ---------- about/ ---------- */

const about = (() => {
  const src = readFileSync(at("content/about.html"), "utf8");
  const updated = (src.match(/updated: (\d{4}-\d{2}-\d{2})/) || [])[1];
  if (!updated) throw new Error("content/about.html: no 'updated: YYYY-MM-DD' line");
  return { body: src.replace(/<!--[\s\S]*?-->\s*/, ""), updated };
})();

function aboutPage() {
  const B = "../";
  const title = "About Samuele Voltan: translator, musician, AI-powered retro developer";
  const desc = "Samuele Voltan keeps Silicon Relics: a translator and copywriter since 2012, a musician and composer as Light Theory, and an AI-powered retro developer.";
  const graph = [
    { "@type": "ProfilePage", "@id": ABOUT + "#page", url: ABOUT, name: title,
      // ProfilePage wants a full DateTime (Search Console flags a bare date as invalid)
      dateModified: about.updated + "T00:00:00Z",
      mainEntity: { "@id": PERSON["@id"] }, isPartOf: { "@id": HOME + "#website" } },
    { ...PERSON, image: HOME + "assets/about/samuele-voltan.png" }, WEBSITE,
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE.title, item: HOME },
      { "@type": "ListItem", position: 2, name: "About", item: ABOUT }] },
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)} | ${SITE.title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="${esc(KEEPER.name)}">
<link rel="canonical" href="${ABOUT}">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${SITE.title}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${ABOUT}">
<meta property="og:image" content="${HOME}assets/about/samuele-voltan.png">
<meta name="twitter:card" content="summary">
<meta name="color-scheme" content="light dark">
${ICON}
<link rel="stylesheet" href="${B}style.css">
${ld({ "@context": "https://schema.org", "@graph": graph })}
</head>
<body>
<a class="skip" href="#entry">Skip to the page</a>
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol>
  <li><a href="${B}">${SITE.title}</a></li>
  <li aria-current="page">About</li>
</ol></nav>
<main id="entry" class="entry profile">
<header class="entry-top">
  <span class="kind">About the keeper</span>
  <h1>${esc(KEEPER.name)}</h1>
  <p class="sub">Translator and copywriter · Musician and composer · AI-powered retro developer</p>
</header>
<div class="entry-body">
${about.body.trim()}
<p class="back"><a href="${B}">← The whole catalogue</a></p>
</div>
</main>
${footer(B)}
</div>
</body>
</html>
`;
}

function notFound() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<!-- Served for any missing path, at any depth: the base makes every link below resolve from the site's root. -->
<base href="/silicon-relics/">
<title>Not in the catalogue | ${SITE.title}</title>
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
${ICON}
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="wrap">
<main class="entry lost">
<header class="entry-top">
  <span class="kind">404 · not in the catalogue</span>
  <h1>Nothing on this shelf</h1>
</header>
<div class="entry-body">
<p class="lede">The page you asked for is not part of Silicon Relics, or it has moved. Every object in the catalogue has its own page, linked from its machine's room.</p>
<p class="src"><a class="go" href="./">Back to the catalogue</a></p>
</div>
</main>
${footer("./")}
</div>
</body>
</html>
`;
}

/* ---------- write ---------- */

const titles = new Map(repos.map(r => [r.r, pageTitle(r)]));
const seen = new Map();
for (const [id, t] of titles) { const k = t.toLowerCase(); if (seen.has(k)) { titles.set(id, `${t} (${id})`); titles.set(seen.get(k), `${t} (${seen.get(k)})`); } else seen.set(k, id); }
const descs = new Map();
for (const r of repos) { const d = pageDescription(r); if (descs.has(d)) problems.push(`DESC  ${r.r} and ${descs.get(d)} share a description`); descs.set(d, r.r); }

const by = {};
for (const r of repos) by[r.sec] = (by[r.sec] || 0) + 1;
console.log(`${repos.length} repositories, ${workshop.items.length} workshop pieces, ${Object.keys(platforms).length} machines`);
console.log(Object.entries(by).map(([k, v]) => `${k} ${v}`).join(" · "));
problems.forEach(p => console.log(p));

if (!CHECK) {
  const js = "/* Generated by tools/build-data.mjs — do not edit by hand.\n" +
    "   Edit content/*.json and run: node tools/build-data.mjs */\n" +
    "window.SR = " + JSON.stringify(SR) + ";\n";
  writeFileSync(at("data.js"), js);

  writeFileSync(at("index.html"), fillIndex(readFileSync(at("index.html"), "utf8")));

  mkdirSync(at("p/"), { recursive: true });
  const live = new Set(repos.map(r => r.r));
  for (const d of readdirSync(at("p/"))) if (!live.has(d)) rmSync(at("p/" + d + "/"), { recursive: true, force: true });
  for (const r of repos) {
    mkdirSync(at(`p/${r.r}/`), { recursive: true });
    writeFileSync(at(`p/${r.r}/index.html`), entryPage(r, titles));
  }
  writeFileSync(at("sitemap.xml"), sitemap());
  writeFileSync(at("sitemap.txt"), sitemapText());
  writeFileSync(at("404.html"), notFound());
  mkdirSync(at("about/"), { recursive: true });
  writeFileSync(at("about/index.html"), aboutPage());
  console.log(`data.js (${Math.round(js.length / 1024)} KB), index.html, ${repos.length} entry pages, sitemap.xml and sitemap.txt (${repos.length + 2} URLs), about/, 404.html written`);
}
