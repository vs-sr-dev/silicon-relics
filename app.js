/* ============================================================
   SILICON RELICS — behaviour
   index.html arrives already rendered by tools/build-data.mjs:
   every room, label and link works without JavaScript. This file
   adds what needs it — the kind filters, the search, the folding
   shelves and the card dialog — redrawing with the same markup
   functions the build used (render.js). Content changes never
   touch this file.
   ============================================================ */

(function () {
  "use strict";

  const SR = window.SR;
  const V = window.SRRender(SR);
  const $ = s => document.querySelector(s);
  const state = { f: "all", q: "", open: {} };

  /* ---------- drawing ---------- */
  function renderChips() { $("#chips").innerHTML = V.chips(state); }
  function renderRooms() {
    const out = V.rooms(state);
    $("#rooms").innerHTML = out.html;
    $("#count").textContent = out.count;
  }

  /* ---------- card dialog ---------- */
  function openCard(id) {
    if (!V.byId.has(id)) return;
    $("#card-body").innerHTML = V.card(id);
    const dlg = $("#card");
    if (!dlg.open) dlg.showModal();
    $("#card-body").scrollTop = 0;
    if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
  }
  function closeCard() {
    const dlg = $("#card");
    if (dlg.open) dlg.close();
  }

  /* ---------- events ---------- */
  function wire() {
    document.addEventListener("click", e => {
      const op = e.target.closest("[data-open]");
      if (op) {
        // A modified click (new tab, new window) follows the link to the entry page.
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openCard(op.dataset.open);
        return;
      }
      if (e.target.closest("[data-close]")) { closeCard(); return; }
      const col = e.target.closest(".tl-col");
      if (col) {
        // The column is a link to its room; make sure the room is not filtered away first.
        if (state.f !== "all" || state.q) { state.f = "all"; state.q = ""; $("#q").value = ""; renderChips(); renderRooms(); }
        return;
      }
      const chip = e.target.closest(".chip");
      if (chip) { state.f = chip.dataset.f; renderChips(); renderRooms(); return; }
      const sh = e.target.closest("[data-shelf]");
      if (sh) {
        const m = sh.dataset.shelf;
        state.open[m] = !state.open[m];
        renderRooms();
        if (!state.open[m]) { const el = document.getElementById("room-" + m); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView(); }
      }
    });
    const dlg = $("#card");
    dlg.addEventListener("click", e => { if (e.target === dlg) closeCard(); });
    dlg.addEventListener("close", () => {
      if (V.byId.has(location.hash.slice(1))) history.replaceState(null, "", location.pathname + location.search);
    });
    let t;
    $("#q").addEventListener("input", e => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = e.target.value.trim().toLowerCase(); renderRooms(); }, 120);
    });
    window.addEventListener("hashchange", fromHash);
  }
  function fromHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (V.byId.has(h)) openCard(h);
  }

  wire();
  fromHash();
})();
