// Deal Beacon — rendering, search, filters and sorting.
// All state lives in the URL query string (?q=&cat=&store=&min=&sort=&lows=1)
// so a filtered view is a shareable link and the page works with no storage.

import { DEALS, CATEGORIES, STORES, CHECKED_NOTE } from "./deals.js";

const VERDICT_LABEL = {
  "new-low": "New low",
  strong: "Strong price",
  routine: "Routine sale",
};

const money = (n) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pctOff = (d) => Math.round((1 - d.sale / d.was) * 100);
const saved = (d) => d.was - d.sale;

function readState() {
  const p = new URLSearchParams(location.search);
  return {
    q: (p.get("q") || "").trim().toLowerCase(),
    cat: p.get("cat") || "All",
    store: p.get("store") || "All",
    min: Number(p.get("min") || 0),
    sort: p.get("sort") || "discount",
    lows: p.get("lows") === "1",
  };
}

function writeState(s) {
  const p = new URLSearchParams();
  if (s.q) p.set("q", s.q);
  if (s.cat !== "All") p.set("cat", s.cat);
  if (s.store !== "All") p.set("store", s.store);
  if (s.min) p.set("min", String(s.min));
  if (s.sort !== "discount") p.set("sort", s.sort);
  if (s.lows) p.set("lows", "1");
  const next = p.toString();
  history.replaceState(null, "", next ? "?" + next : location.pathname);
}

function applyFilters(list, s) {
  let out = list.filter((d) => {
    if (s.lows && d.verdict !== "new-low") return false;
    if (s.cat !== "All" && d.category !== s.cat) return false;
    if (s.store !== "All" && d.store !== s.store) return false;
    if (pctOff(d) < s.min) return false;
    if (s.q) {
      const hay = (d.name + " " + d.store + " " + d.category).toLowerCase();
      if (!s.q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const by = {
    discount: (a, b) => pctOff(b) - pctOff(a) || saved(b) - saved(a),
    savings: (a, b) => saved(b) - saved(a),
    priceAsc: (a, b) => a.sale - b.sale,
    priceDesc: (a, b) => b.sale - a.sale,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return out.sort(by[s.sort] || by.discount);
}

function cardHtml(d) {
  const off = pctOff(d);
  return `<article class="card" data-id="${d.id}">
    <div class="card-top">
      <span class="badge verdict-${d.verdict}">${VERDICT_LABEL[d.verdict]}</span>
      <span class="badge off">-${off}%</span>
    </div>
    <h2>${d.name}</h2>
    <p class="meta">${d.store} · ${d.category}</p>
    <p class="price"><span class="sale">${money(d.sale)}</span>
      <span class="was">${money(d.was)}</span></p>
    <p class="save">You save ${money(saved(d))}</p>
    <p class="evidence">${d.evidence}</p>
    <p class="checked">Checked ${d.checked} · ${d.source}</p>
    <a class="cta" href="${d.link}" target="_blank" rel="noopener">View at ${d.store} ↗</a>
  </article>`;
}

function render() {
  const s = readState();
  const list = applyFilters(DEALS, s);
  const grid = document.getElementById("grid");
  const count = document.getElementById("count");
  const empty = document.getElementById("empty");
  grid.innerHTML = list.map(cardHtml).join("");
  count.textContent =
    list.length === DEALS.length
      ? `Showing all ${DEALS.length} deals`
      : `Showing ${list.length} of ${DEALS.length} deals`;
  empty.hidden = list.length !== 0;

  // Keep the controls in sync with the URL state.
  document.getElementById("q").value = s.q;
  document.getElementById("cat").value = s.cat;
  document.getElementById("store").value = s.store;
  document.getElementById("min").value = String(s.min);
  document.getElementById("sort").value = s.sort;
  document.getElementById("lows").checked = s.lows;
  document.querySelectorAll("#chips button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.cat === s.cat));
  });
}

function bindControls() {
  const state = () => readState();
  const update = (patch) => {
    const s = { ...state(), ...patch };
    writeState(s);
    render();
  };
  document.getElementById("q").addEventListener("input", (e) => update({ q: e.target.value.trim().toLowerCase() }));
  document.getElementById("cat").addEventListener("change", (e) => update({ cat: e.target.value }));
  document.getElementById("store").addEventListener("change", (e) => update({ store: e.target.value }));
  document.getElementById("min").addEventListener("change", (e) => update({ min: Number(e.target.value) }));
  document.getElementById("sort").addEventListener("change", (e) => update({ sort: e.target.value }));
  document.getElementById("lows").addEventListener("change", (e) => update({ lows: e.target.checked }));
  document.getElementById("chips").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-cat]");
    if (b) update({ cat: b.dataset.cat });
  });
  document.getElementById("reset").addEventListener("click", () => {
    writeState({ q: "", cat: "All", store: "All", min: 0, sort: "discount", lows: false });
    render();
  });
}

function buildControls() {
  const cat = document.getElementById("cat");
  for (const c of CATEGORIES) {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = c;
    cat.appendChild(o);
  }
  const store = document.getElementById("store");
  for (const st of STORES) {
    const o = document.createElement("option");
    o.value = st;
    o.textContent = st;
    store.appendChild(o);
  }
  const chips = document.getElementById("chips");
  const all = document.createElement("button");
  all.type = "button";
  all.dataset.cat = "All";
  all.textContent = "All categories";
  chips.appendChild(all);
  for (const c of CATEGORIES) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.cat = c;
    b.textContent = c;
    chips.appendChild(b);
  }
  document.getElementById("note").textContent = CHECKED_NOTE;
  const best = DEALS.filter((d) => d.verdict === "new-low").length;
  const maxOff = Math.max(...DEALS.map(pctOff));
  document.getElementById("stats").textContent =
    `${DEALS.length} verified deals · ${STORES.length} stores · ${best} new lows · up to ${maxOff}% off`;
}

buildControls();
bindControls();
render();
