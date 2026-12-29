/* ============================================================
   SILICON RELICS — markup
   Every piece of catalogue markup, as strings, from window.SR.
   Shared by app.js (in the browser, for filters, search and the
   card dialog) and by tools/build-data.mjs (which pre-renders
   index.html and writes the entry pages with the same code), so
   the page a crawler reads and the page a visitor sees are one.
   ============================================================ */

(function (root) {
  "use strict";

  root.SRRender = function (SR) {
    const GH = "https://github.com/" + SR.site.owner + "/";
    const R = SR.repos;
    const W = SR.workshop.items.map(w => Object.assign({ sec: "workshop" }, w));
    const PL = SR.platforms;
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const plural = (n, one, many) => n + " " + (n === 1 ? one : (many || one + "s"));

    /* ---------- vocabulary ---------- */
    const SECTIONS = [
      ["recomp", "Console games on PC"], ["ports", "Ports"], ["homebrew", "Homebrew"],
      ["tools", "Emulators & tools"], ["research", "Research"], ["docs", "Documentation"], ["workshop", "Workshop"]];
    const SEC_ORDER = SECTIONS.map(s => s[0]);
    const KIND = {
      kit: "Toolkit", "recomp-port": "Recompiled port", "interpreted-port": "Interpreted port", "source-port": "Source port", reimplementation: "Reimplementation",
      homebrew: "Homebrew", emulator: "Emulator", tool: "Tool", research: "Platform research", "re-notes": "Reverse engineering",
      "doc-title": "Write-up", "doc-index": "Index", "doc-platformnotes": "Checklist",
    };
    const STATUS = {
      complete: "Restored", playable: "Playable", "in-game": "In-game", boots: "Boots", analysis: "Under study",
      documented: "Catalogued", living: "Growing", ongoing: "In progress", archived: "Archived",
    };
    const ABBR = id => id.replace(/^[as](?=\d)/, "").toUpperCase().slice(0, 5);
    const CAP = 26; // timeline columns taller than this are cut

    /* ---------- derived ---------- */
    const machines = (() => {
      const ids = [...new Set(R.map(r => r.p).concat(W.map(w => w.p)))];
      const tail = ["multi", "original"];
      return ids.filter(k => !tail.includes(k))
        .sort((a, b) => (PL[a].y || 0) - (PL[b].y || 0) || PL[a].n.localeCompare(PL[b].n))
        .concat(tail.filter(k => ids.includes(k)));
    })();
    const portsOf = kit => R.filter(r => /^(recomp|interpreted)-port$/.test(r.c) && r.k === kit).sort((a, b) => a.cr.localeCompare(b.cr));
    const bornHere = new Set(R.filter(r => r.c === "kit").map(k => (portsOf(k.r)[0] || {}).r).filter(Boolean));
    const kitsOf = new Set(R.filter(r => r.c === "kit").map(r => r.r));
    const byId = new Map(R.map(r => [r.r, r]).concat(W.map(w => [w.id, w])));
    const pName = id => (PL[id] ? PL[id].n : id);
    const page = (r, base) => (base || "") + "p/" + r + "/";

    /* A screenshot's alternative text: the entry's own (overrides.json,
       workshop.json), or one made from the file name. */
    function alt(o, i) {
      if (o.al && o.al[i]) return o.al[i];
      const what = String(o.shots[i]).split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/^\d+-/, "").replace(/[-_]+/g, " ");
      return `${o.t} on ${o.tp || pName(o.p)}: ${what}`;
    }

    /* ---------- masthead, figures, timeline ---------- */
    const realMachines = machines.filter(m => m !== "multi" && m !== "original");
    function intro() {
      const years = realMachines.map(m => PL[m].y).filter(Boolean);
      return `A catalogue of <b>${R.length}</b> public repositories and <b>${W.length}</b> pieces still in the workshop, ` +
        `across <b>${realMachines.length}</b> machines from ${Math.min(...years)} to ${Math.max(...years)}: console games ` +
        `brought to PC, ports to consoles they never ran on, emulators, homebrew, and the documentation of what is on the discs. ` +
        `The bar under each object says how far it has come.`;
    }
    function figures() {
      const kits = R.filter(r => r.c === "kit").length;
      const ports = R.filter(r => /port|reimpl/.test(r.c));
      const playing = ports.filter(r => r.s === "playable" || r.s === "complete").length;
      const emus = R.filter(r => r.c === "emulator").length;
      const docs = R.filter(r => r.sec === "docs").length;
      return [
        [R.length, "public repositories"], [realMachines.length, "machines"], [kits, "console toolkits"],
        [playing + " / " + ports.length, "ports that play"], [emus, "emulators"], [docs, "write-ups"],
      ].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join("");
    }
    function timeline() {
      return `<div class="tl-grid">${machines.map(m => {
        const w = R.filter(r => r.p === m && r.sec !== "docs").length;
        const k = W.filter(x => x.p === m).length;
        const d = R.filter(r => r.p === m && r.sec === "docs").length;
        const n = w + k + d, H = Math.max(3, Math.round(Math.min(n, CAP) / CAP * 124));
        const px = x => (n ? Math.max(x ? 2 : 0, Math.round(x / n * H)) : 0);
        const P = PL[m];
        return `<a class="tl-col" href="#room-${m}" data-room="${m}" title="${esc(P.n)}: ${plural(w, "work")}, ${k} in the workshop, ${plural(d, "write-up")}">` +
          `<em>${n}</em><span class="stk${n > CAP ? " cut" : ""}" style="height:${H}px">` +
          (w ? `<i class="w" style="height:${px(w)}px"></i>` : "") +
          (k ? `<i class="k" style="height:${px(k)}px"></i>` : "") +
          (d ? `<i class="d" style="height:${px(d)}px"></i>` : "") +
          `</span><span class="lab">${P.y || "—"} ${esc(P.n)}</span></a>`;
      }).join("")}</div>`;
    }
    const tlCap = `Columns over ${CAP} are cut and keep their real count on top`;
    function lately() {
      return R.slice().sort((a, b) => b.cr.localeCompare(a.cr)).slice(0, 6).map(r =>
        `<a href="${page(r.r)}" data-open="${esc(r.r)}"><span class="d">${r.cr.slice(0, 10)}</span><b>${esc(r.t)}</b><span class="m">${esc(KIND[r.c])} · ${esc(pName(r.p))}</span></a>`).join("");
    }
    const kofi = () => (SR.site.kofi
      ? `If this work is useful to you, you can support it on <a href="${esc(SR.site.kofi)}" target="_blank" rel="noopener">Ko-fi</a>.` : "");

    /* ---------- filters ---------- */
    function matches(o, state) {
      if (state.f !== "all" && o.sec !== state.f) return false;
      if (!state.q) return true;
      const hay = [o.t, o.r || "", o.g, o.k || "", pName(o.p), PL[o.p] ? PL[o.p].mk : "", KIND[o.c] || ""].join(" ").toLowerCase();
      return state.q.split(/\s+/).every(w => hay.includes(w));
    }
    function chips(state) {
      const n = k => (k === "all" ? R.length + W.length : k === "workshop" ? W.length : R.filter(r => r.sec === k).length);
      return [["all", "Everything"]].concat(SECTIONS).map(([k, l]) =>
        `<button type="button" class="chip" data-f="${k}" aria-pressed="${state.f === k}">${l}<span class="n">${n(k)}</span></button>`).join("");
    }

    /* ---------- labels ---------- */
    const bar = v => `<div class="bar-t"><i style="width:${v}%"></i></div>`;

    function repoLabel(r, acc) {
      const shot = r.shots && r.shots[0];
      const tags = [];
      if (r.c === "kit") { const n = portsOf(r.r).length; tags.push(n ? plural(n, "port") + " built on it" : "a whole library at once"); }
      if (r.k && r.c !== "kit") tags.push("on " + r.k);
      const born = bornHere.has(r.r);
      return `<a class="label" href="${page(r.r)}" data-open="${esc(r.r)}">` +
        (shot ? `<span class="shot${r.px ? " px" : ""}"><img src="${esc(shot)}" alt="${esc(alt(r, 0))}" loading="lazy"></span>` : "") +
        (r.v >= 100 ? `<span class="stamp">RESTORED</span>` : "") +
        (r.icon && !shot ? `<img class="ico" src="${esc(r.icon)}" alt="" loading="lazy">` : "") +
        `<span class="acc">${acc}</span><span class="kind">${esc(KIND[r.c])}</span>` +
        `<h3>${esc(r.t)}</h3><p>${esc(r.g)}</p>` +
        (tags.length || born ? `<span class="tags">${born ? `<span class="tag born">Born here</span>` : ""}${tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</span>` : "") +
        (r.s === "archived"
          ? `<span class="rest"><span class="row"><span>Archived · ${esc(r.m || "")}</span></span></span></a>`
          : `<span class="rest">${bar(r.v)}<span class="row"><span>${esc(STATUS[r.s] || r.s)} · ${esc(r.m || "")}</span><b>${r.v}%</b></span></span></a>`);
    }
    function workLabel(w, acc) {
      const sealed = w.p === "original";
      const shot = w.shots && w.shots[0];
      const inner =
        (shot ? `<span class="shot px"><img src="${esc(shot)}" alt="${esc(alt(w, 0))}" loading="lazy"></span>` : "") +
        (w.v >= 100 ? `<span class="stamp">RESTORED</span>` : "") +
        `<span class="acc">${acc}</span><span class="kind">${sealed ? "Original game · in the making" : "In the workshop · not yet published"}</span>` +
        `<h3>${esc(w.t)}</h3><p>${esc(w.g)}</p>` +
        `<span class="rest">${bar(w.v)}<span class="row"><span>${w.s === "complete" ? "Restored" : "In progress"} · as of ${w.asof || SR.workshop.asof}</span><b>${w.v}%</b></span></span>`;
      return sealed ? `<div class="label sealed">${inner}</div>`
        : `<button type="button" class="label wk" data-open="${esc(w.id)}">${inner}</button>`;
    }
    function docRow(d, folded) {
      const extra = d.c !== "doc-title" ? ` <small>${KIND[d.c]}</small>` : d.y ? ` <small>${d.y}</small>` : "";
      return `<a href="${page(d.r)}" data-open="${esc(d.r)}"${folded ? ' class="x"' : ""}><span>${esc(d.t)}${extra}</span><b>${d.v}%</b></a>`;
    }
    const era = y => (!y ? "Undated" : y < 1990 ? "Before 1990" : y < 2000 ? "The 1990s" : y < 2010 ? "The 2000s" : "2010 and later");

    /* ---------- rooms ---------- */
    /* state: { f: section filter, q: search words, open: { machine: shelf unfolded } } */
    function rooms(state) {
      let html = "", shown = 0;
      const filtering = state.f !== "all" || state.q;
      machines.forEach(m => {
        const P = PL[m];
        const objs = R.filter(r => r.p === m && r.sec !== "docs" && matches(r, state)).sort((a, b) =>
          SEC_ORDER.indexOf(a.sec) - SEC_ORDER.indexOf(b.sec) || (b.c === "kit") - (a.c === "kit") ||
          (a.k && kitsOf.has(a.k) ? a.k : "").localeCompare(b.k && kitsOf.has(b.k) ? b.k : "") || b.v - a.v);
        const wk = W.filter(w => w.p === m && matches(w, state)).sort((a, b) => b.v - a.v);
        const docs = R.filter(r => r.p === m && r.sec === "docs" && matches(r, state))
          .sort((a, b) => (b.c !== "doc-title") - (a.c !== "doc-title") || a.t.localeCompare(b.t));
        const n = objs.length + wk.length + docs.length;
        if (!n) return;
        shown += n;
        const parts = [objs.length && plural(objs.length, "work"), wk.length && wk.length + " in the workshop",
          docs.length && plural(docs.length, "write-up")].filter(Boolean).join(" · ");
        html += `<section class="room" id="room-${m}" aria-labelledby="h-${m}"><div class="placard">` +
          `<span class="yr">${P.y || (m === "original" ? "★" : "∞")}</span>` +
          `<div><h2 id="h-${m}">${esc(P.n)}</h2><span class="mk">${esc(P.mk || "")}</span></div><span class="ct">${parts}</span></div>`;

        let i = 0;
        const acc = w => `SR·${P.y || "0000"}·${ABBR(m)}·${w ? "W" : ""}${String(++i).padStart(3, "0")}`;
        if (objs.length || wk.length)
          html += `<div class="labels">${objs.map(r => repoLabel(r, acc())).join("")}` +
            `${wk.map(w => workLabel(w, m === "original" ? "SR·OPUS·SEALED" : acc(true))).join("")}</div>`;

        if (docs.length) {
          const open = state.open[m] || filtering;
          let rows = "";
          if (open && docs.length > 12) {
            const idx = docs.filter(d => d.c !== "doc-title");
            if (idx.length) rows += `<div class="era">Index &amp; checklist</div>` + idx.map(d => docRow(d)).join("");
            ["Before 1990", "The 1990s", "The 2000s", "2010 and later", "Undated"].forEach(e => {
              const g = docs.filter(d => d.c === "doc-title" && era(d.y) === e);
              if (g.length) rows += `<div class="era">${e} · ${g.length}</div>` + g.map(d => docRow(d)).join("");
            });
          } else rows = docs.map((d, j) => docRow(d, !open && j >= 6)).join(""); // folded rows stay in the page, hidden
          const more = docs.length > 6 && !filtering
            ? `<button type="button" class="shelf-more" data-shelf="${m}" aria-expanded="${!!open}">${open ? "Show fewer" : "Show all " + docs.length + " write-ups" + (docs.length > 12 ? ", by decade" : "")}</button>` : "";
          html += `<div class="shelf"><h3>Documentation shelf · ${docs.length}</h3><div class="shelf-grid">${rows}</div>${more}</div>`;
        }
        html += `</section>`;
      });
      return {
        html: html || `<p class="empty">Nothing in the catalogue matches. Clear the search or pick another kind.</p>`,
        count: filtering ? `${shown} of ${R.length + W.length} shown` : `${R.length + W.length} objects`,
      };
    }

    /* ---------- the card: dialog body, and pieces of the entry page ---------- */
    function meter(o) {
      const isRepo = !!o.r;
      return o.s === "archived"
        ? `<div class="meter"><div class="top"><b>Archived</b><span>${esc(o.m || "")}</span></div>${o.b ? `<p>${esc(o.b)}</p>` : ""}</div>`
        : `<div class="meter"><div class="top"><b>${o.v}%</b><span>${esc(isRepo ? (STATUS[o.s] || o.s) + " · " + (o.m || "") : "In progress · as of " + (o.asof || SR.workshop.asof))}</span></div>${bar(o.v)}` +
          (isRepo && o.b ? `<p>${esc(o.b)}</p>` : "") + `</div>`;
    }
    function gallery(o, base) {
      const pre = base || "";
      return (o.shots || []).map((s, i) =>
        `<a href="${esc(pre + s)}" target="_blank" rel="noopener"${o.px || !o.r ? ' class="px"' : ""}><img src="${esc(pre + s)}" alt="${esc(alt(o, i))}" loading="lazy"></a>`).join("");
    }
    function portsList(o, base) {
      return portsOf(o.r).map((p, j) => `<li><a href="${page(p.r, base)}" data-open="${esc(p.r)}">${esc(p.t)}</a> — ${esc(STATUS[p.s])}, ${p.v}%${j === 0 ? " · born here" : ""}</li>`).join("");
    }
    function card(id) {
      const o = byId.get(id);
      if (!o) return "";
      const isRepo = !!o.r;
      const P = PL[o.p] || { n: o.p };
      const sub = [P.n, o.y, o.mk].filter(Boolean).map(esc).join(" · ");
      let body = `<div class="dlg-top"><div><span class="kind">${isRepo ? esc(KIND[o.c]) + (o.k && o.c !== "kit" ? " · on " + esc(o.k) : "") : "In the workshop · not yet published"}</span>` +
        `<h2 id="card-title">${esc(o.t)}</h2><span class="sub">${sub}</span></div>` +
        `<button type="button" class="x" data-close>Close</button></div>`;
      body += `<p>${esc(isRepo ? o.su || o.g : o.g)}</p>`;
      if (isRepo && o.f) body += `<p class="first">${esc(o.f)}</p>`;
      if (isRepo && o.h && o.h.length) body += `<ul>${o.h.map(h => `<li>${esc(h)}</li>`).join("")}</ul>`;
      if (isRepo && o.c === "kit" && portsOf(o.r).length) body += `<ul>${portsList(o)}</ul>`;
      body += meter(o);
      const shots = gallery(o);
      if (shots) body += `<div class="gallery">${shots}</div>`;
      body += isRepo
        ? `<div class="dlg-foot"><span class="meta">${esc(o.r)} · created ${o.cr.slice(0, 10)} · last push ${o.pu}</span>` +
          `<span class="dlg-go"><a class="perma" href="${page(o.r)}">Entry page</a><a class="go" href="${GH + esc(o.r)}" target="_blank" rel="noopener">Open on GitHub ↗</a></span></div>`
        : `<div class="dlg-foot"><span class="meta">Kept off GitHub for now.</span></div>`;
      return body;
    }

    return {
      GH, R, W, PL, KIND, STATUS, esc, plural, machines, portsOf, bornHere, byId, pName, page, alt,
      intro, figures, timeline, tlCap, lately, kofi, chips, rooms, meter, gallery, portsList, card,
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
