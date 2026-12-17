// "All work" — triage view. Reads data/*.json; every filter, count and group is computed from it.
const STATUS = { todo: "To do", in_progress: "In progress", client_review: "Client review", blocked: "Blocked", done: "Done" };
const PRI = { urgent: 3, high: 2, normal: 1, low: 0 };
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const GROUPS = [
  { id: "late", title: "Late", hint: "Past due, not done" },
  { id: "blocked", title: "Blocked", hint: "Stuck, needs someone to unblock" },
  { id: "today", title: "Due today" },
  { id: "week", title: "Next 7 days" },
  { id: "later", title: "Later" },
  { id: "done", title: "Done" },
];
const FOCUS = {
  late: { label: "Late", test: (i) => i.bucket === "late" },
  blocked: { label: "Blocked", test: (i) => i.status === "blocked" },
  today: { label: "Due today", test: (i) => i.bucket === "today" },
  review: { label: "With client", test: (i) => i.status === "client_review" },
};
const CAP = 20; // rows shown per group before "Show all"

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const utc = (iso) => Date.UTC(...iso.split("-").map((n, k) => (k === 1 ? n - 1 : +n)));
const S = { all: [], today: "", people: [], clients: [], owner: "all", client: "all", q: "", focus: null, open: {}, mode: "normal" };

function enrich(items, today) {
  return items.map((i) => {
    const days = Math.round((utc(i.due) - utc(today)) / 864e5);
    const bucket = i.status === "done" ? "done" : days < 0 ? "late" : i.status === "blocked" ? "blocked" : days === 0 ? "today" : days <= 7 ? "week" : "later";
    return { ...i, days, bucket };
  });
}
function dueText(i) {
  const d = new Date(utc(i.due));
  const date = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  if (i.status === "done") return ["", date];
  if (i.days < 0) return [`${-i.days} day${i.days === -1 ? "" : "s"} late`, date];
  if (i.days === 0) return ["Today", date];
  if (i.days === 1) return ["Tomorrow", date];
  if (i.days <= 7) return [DAYS[d.getUTCDay()], date];
  return [date, ""];
}
const name = (ini) => S.people.find((p) => p.initials === ini)?.name || ini;

function base() { // filters that are not the focus tile, so tile counts follow owner/client/search
  const q = S.q.trim().toLowerCase();
  return S.all.filter((i) =>
    (S.owner === "all" || i.owners.includes(S.owner)) &&
    (S.client === "all" || i.client === S.client) &&
    (!q || [i.title, i.id, i.brand, i.client, i.type].some((s) => s.toLowerCase().includes(q))));
}
const byUrgency = (a, b) => PRI[b.priority] - PRI[a.priority] || a.days - b.days || a.id.localeCompare(b.id);

function row(i) {
  const [main, sub] = dueText(i);
  const pri = i.priority === "urgent" || i.priority === "high" ? `<span class="pri ${i.priority}">${i.priority === "urgent" ? "Urgent" : "High"}</span>` : "";
  return `<li class="row ${i.status === "done" ? "done-row" : ""}">
    <div class="title">${esc(i.title)}</div>
    <span class="chip ${i.status === "blocked" ? "blocked" : ""}">${STATUS[i.status]}</span>
    <div class="owners">${i.owners.map((o) => `<span class="av" title="${esc(name(o))}">${esc(o)}</span>`).join("")}</div>
    <div class="meta">${pri}${esc(i.client)} / ${esc(i.brand)} · ${esc(i.type)} · ${esc(i.id)}</div>
    <div class="due"><b>${esc(main)}</b> ${esc(sub)}</div></li>`;
}
function group(g, items, inner) {
  const rows = S.open[g.id] ? items : items.slice(0, CAP);
  const more = items.length > CAP && !S.open[g.id] ? `<button class="btn more" data-more="${g.id}" type="button">Show all ${items.length}</button>` : "";
  return `<section class="group g-${g.id}"><h2>${g.title} <small>${items.length}${g.hint ? " · " + g.hint : ""}</small></h2><ul class="rows">${rows.map(row).join("")}</ul>${more}</section>`;
}

function render() {
  const set = base();
  const counts = Object.fromEntries(Object.entries(FOCUS).map(([k, f]) => [k, set.filter(f.test).length]));
  $("tiles").innerHTML = Object.entries(FOCUS).map(([k, f]) =>
    `<button class="tile t-${k === "review" ? "review" : k === "blocked" ? "block" : k} ${counts[k] ? "" : "zero"}" data-focus="${k}" aria-pressed="${S.focus === k}"><b>${counts[k]}</b><span>${f.label}</span></button>`).join("");

  const shown = S.focus ? set.filter(FOCUS[S.focus].test) : set;
  const clients = new Set(S.all.map((i) => i.client)).size;
  $("subtitle").textContent = S.all.length ? `${S.all.length} jobs across ${clients} clients · today is ${dueText({ due: S.today, days: 0, status: "x" })[1]}` : "No jobs to show";
  $("f-clear").hidden = S.owner === "all" && S.client === "all" && !S.q && !S.focus;

  let html = "";
  if (!S.all.length) {
    html = `<div class="empty-box"><h2>No work yet</h2><p>Jobs added to the tracker will show up here, grouped by what needs you first.</p></div>`;
  } else if (!shown.length) {
    html = `<div class="empty-box"><h2>Nothing matches</h2><p>Try a different owner or client, or clear the filters.</p></div>`;
  } else {
    html = GROUPS.map((g) => {
      const items = shown.filter((i) => i.bucket === g.id).sort(byUrgency);
      if (!items.length) return "";
      if (g.id === "done") return `<details class="group g-done" ${S.open.doneBox ? "open" : ""}><summary>Done (${items.length})</summary><ul class="rows">${items.slice(0, S.open.done ? 1e9 : CAP).map(row).join("")}</ul>${items.length > CAP && !S.open.done ? `<button class="btn more" data-more="done" type="button">Show all ${items.length}</button>` : ""}</details>`;
      return group(g, items);
    }).join("");
  }
  $("list").innerHTML = html;
  document.querySelectorAll("#data-state button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.s === S.mode));
  document.querySelectorAll("#client-links .nav-link").forEach((b) => b.classList.toggle("is-active", b.dataset.c === S.client));
}

function fillFilters() {
  const owners = [...new Set(S.all.flatMap((i) => i.owners))];
  $("f-owner").innerHTML = `<option value="all">Everyone</option>` + owners.map((o) => `<option value="${esc(o)}">${esc(name(o))}</option>`).join("");
  const cl = [...new Set(S.all.map((i) => i.client))];
  $("f-client").innerHTML = `<option value="all">All clients</option>` + cl.map((c) => `<option>${esc(c)}</option>`).join("");
  $("client-links").innerHTML = cl.map((c) => `<button class="nav-link" data-c="${esc(c)}" type="button">${esc(c)}</button>`).join("");
  $("f-owner").value = S.owner; $("f-client").value = S.client;
}

function setClient(c) { S.client = c; $("f-client").value = c; render(); }

async function load() {
  S.mode = new URLSearchParams(location.search).get("state") || "normal";
  $("list").innerHTML = `<p class="subtitle">Loading…</p>`;
  try {
    const [w, p] = await Promise.all([fetch("data/work-items.json"), fetch("data/people-and-clients.json")]);
    if (!w.ok || !p.ok) throw new Error("bad response");
    const work = await w.json(), meta = await p.json();
    S.today = work.today; S.people = meta.people; S.clients = meta.clients;
    let items = work.items;
    if (S.mode === "empty") items = [];
    if (S.mode === "overloaded") items = Array.from({ length: 5 }, (_, n) => items.map((i) => ({ ...i, id: n ? `${i.id}-${n + 1}` : i.id }))).flat();
    S.all = enrich(items, S.today);
    S.owner = S.client = "all"; S.q = ""; S.focus = null; S.open = {};
    fillFilters(); render();
  } catch (e) {
    $("list").innerHTML = `<div class="empty-box"><h2>Couldn't load the work</h2><p>Serve this folder over http (for example <code>python3 -m http.server</code>) and reload.</p></div>`;
  }
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.focus) { S.focus = S.focus === t.dataset.focus ? null : t.dataset.focus; render(); }
  else if (t.dataset.more) { S.open[t.dataset.more] = true; render(); }
  else if (t.dataset.c) setClient(S.client === t.dataset.c ? "all" : t.dataset.c);
  else if (t.dataset.s) { history.replaceState(null, "", t.dataset.s === "normal" ? location.pathname : `?state=${t.dataset.s}`); load(); }
  else if (t.id === "f-clear") { S.owner = S.client = "all"; S.q = ""; S.focus = null; $("f-owner").value = $("f-client").value = "all"; $("f-q").value = ""; render(); }
});
$("f-owner").onchange = (e) => { S.owner = e.target.value; render(); };
$("f-client").onchange = (e) => setClient(e.target.value);
$("f-q").oninput = (e) => { S.q = e.target.value; render(); };

const modes = ["auto", "light", "dark"];
let theme = "auto"; try { theme = localStorage.getItem("theme") || "auto"; } catch {}
function applyTheme() { theme === "auto" ? document.documentElement.removeAttribute("data-theme") : document.documentElement.dataset.theme = theme; $("theme").textContent = `Theme: ${theme}`; }
$("theme").onclick = () => { theme = modes[(modes.indexOf(theme) + 1) % 3]; try { localStorage.setItem("theme", theme); } catch {} applyTheme(); };
applyTheme(); load();