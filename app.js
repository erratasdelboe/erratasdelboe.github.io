"use strict";

const PAGE = 25;
const REPO = "https://github.com/erratasdelboe/erratasdelboe.github.io";
const SITE = "https://erratasdelboe.github.io/";
const SEVERITIES = ["alta", "media", "baja"];
const SEV_RANK = { alta: 0, media: 1, baja: 2 };

const $ = (id) => document.getElementById(id);
const strip = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const fmt = new Intl.NumberFormat("es-ES");
const title = (t) => (t || "").replace(/[.\s]+$/, "");
// «Ley 9/2017, de 8 de noviembre, de Contratos…, por la que se transponen…» -> sin la coletilla
const shortTitle = (t) => title(t).split(/, (?:por (?:la|el|lo) (?:que|cual)|con (?:el )?(?:objeto|el fin)|para )/)[0];

const state = { cats: new Set(), sev: new Set(), sub: "", amb: "", year: "", q: "", sort: "sev", shown: PAGE };
let items = [];
let view = [];

/* ---------- Utilidades de DOM ---------- */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c != null) node.append(c);
  return node;
}

function passage(text, mark) {
  if (!mark) return [text];
  return [text.slice(0, mark[0]), el("mark", { text: text.slice(mark[0], mark[1]) }), text.slice(mark[1])];
}

function boeLink(href, label, text) {
  const a = el("a", { href, target: "_blank", rel: "noopener", text });
  if (label) a.setAttribute("aria-label", label);
  return a;
}

/* ---------- Portada: pasaje marcado ---------- */
const specimens = items => {
  const pool = items.filter((i) => i.c === 3 && i.m && i.q.length < 340);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
};
let specPool = [];
let specIdx = 0;

function showSpecimen() {
  const it = specPool[specIdx % specPool.length];
  if (!it) return;
  const fig = $("specimen");
  $("sp-quote").replaceChildren(...passage(it.q, it.m));
  $("sp-note").textContent = it.e;
  const link = $("sp-link");
  link.href = it.u;
  link.textContent = `${shortTitle(it.n)}, ${title(it.p)}`;
  fig.classList.remove("sweep");
  void fig.offsetWidth; // reinicia la animación del marcador
  fig.classList.add("sweep");
}

/* ---------- Filtros ---------- */
function buildCategoryBars() {
  const counts = {};
  for (const i of items) counts[i.c] = (counts[i.c] || 0) + 1;
  const max = Math.max(...Object.values(counts));
  const wrap = $("cats");
  for (const [c, name] of Object.entries(CATEGORIES)) {
    const b = el("button", { type: "button", class: "bar", "aria-pressed": "false", "data-cat": c });
    b.append(
      el("span", { class: "name", text: name }),
      el("span", { class: "n", text: fmt.format(counts[c] || 0) }),
      el("span", { class: "track", "aria-hidden": "true" },
        el("span", { class: "fill", style: `width:${((counts[c] || 0) / max) * 100}%` })),
    );
    b.addEventListener("click", () => {
      state.cats.has(+c) ? state.cats.delete(+c) : state.cats.add(+c);
      state.sub = "";
      apply();
    });
    wrap.append(b);
  }
}

function buildSeverityChips() {
  const wrap = $("sev");
  for (const s of SEVERITIES) {
    const b = el("button", { type: "button", class: "chip", "aria-pressed": "false", "data-sev": s, text: s });
    b.addEventListener("click", () => {
      state.sev.has(s) ? state.sev.delete(s) : state.sev.add(s);
      apply();
    });
    wrap.append(b);
  }
}

const REGIONAL = "autonomicas"; // todas las comunidades a la vez
const REGULATIONS = "Reglamentos del Estado"; // Reales Decretos: no son una comunidad
const isRegion = (t) => t !== "Estado" && t !== REGULATIONS;
const inScope = (i) => !state.amb || (state.amb === REGIONAL ? isRegion(i.t) : i.t === state.amb);

function buildScopeOptions() {
  const counts = new Map();
  for (const i of items) counts.set(i.t, (counts.get(i.t) || 0) + 1);
  const state_ = counts.get("Estado") || 0;
  const option = (value, text, n) => el("option", { value, text: `${text} (${fmt.format(n)})` });
  const regions = [...counts].filter(([t]) => isRegion(t)).sort((a, b) => a[0].localeCompare(b[0], "es"));
  $("amb").replaceChildren(
    el("option", { value: "", text: "Todo" }),
    option("Estado", "Estado", state_),
    option(REGULATIONS, "Reglamentos del Estado (Reales Decretos)", counts.get(REGULATIONS) || 0),
    option(REGIONAL, "Todas las comunidades", items.length - state_ - (counts.get(REGULATIONS) || 0)),
    el("optgroup", { label: "Por comunidad" }, ...regions.map(([t, n]) => option(t, t, n))),
  );
}

function buildYearOptions() {
  const counts = new Map();
  for (const i of items) if (i.d) counts.set(i.d, (counts.get(i.d) || 0) + 1);
  $("anio").replaceChildren(
    el("option", { value: "", text: "Cualquier año" }),
    ...[...counts].sort((a, b) => a[0] - b[0]).map(([y, n]) => el("option", { value: y, text: `${y} (${fmt.format(n)})` })),
  );
}

function refreshSubOptions() {
  const sel = $("sub");
  const present = new Map();
  for (const i of items) {
    if (!inScope(i) || (state.cats.size && !state.cats.has(i.c))) continue;
    present.set(i.s, (present.get(i.s) || 0) + 1);
  }
  sel.replaceChildren(el("option", { value: "", text: "Todos" }));
  for (const [s, n] of [...present].sort((a, b) => b[1] - a[1])) {
    sel.append(el("option", { value: s, text: `${SUBCATEGORIES[s] || s} (${n})` }));
  }
  sel.value = present.has(state.sub) ? state.sub : "";
  state.sub = sel.value;
}

function matches(i, q) {
  if (!inScope(i)) return false;
  if (state.cats.size && !state.cats.has(i.c)) return false;
  if (state.sev.size && !state.sev.has(i.g)) return false;
  if (state.sub && i.s !== state.sub) return false;
  if (state.year && i.d !== +state.year) return false;
  return !q || i._hay.includes(q);
}

function compare(a, b) {
  if (state.sort === "norm") return a.n.localeCompare(b.n, "es") || a.id - b.id;
  if (state.sort === "id") return a.id - b.id;
  return (SEV_RANK[a.g] ?? 3) - (SEV_RANK[b.g] ?? 3) || a.c - b.c || a.id - b.id;
}

/* ---------- Lista ---------- */
// Incidencia ya rellena en el repositorio, para que quien sepa confirme o descarte el caso
function reviewUrl(i) {
  const body = [
    `Defecto n.º ${i.id}: ${SITE}#d${i.id}`,
    `Norma: ${title(i.n)}`,
    `Precepto: ${title(i.p)}`,
    `Texto oficial: ${i.u}`,
    "",
    `> ${i.q}`,
    "",
    "## Tu veredicto (marca uno con una x)",
    "- [ ] Se confirma",
    "- [ ] No se sostiene",
    "- [ ] Ya está corregido",
    "",
    "## Por qué (qué norma, cláusula o razón lo aclara)",
    "",
    "## Tu relación con la materia (opcional)",
    "",
  ].join("\n");
  return `${REPO}/issues/new?${new URLSearchParams({ title: `Defecto n.º ${i.id}: `, body })}`;
}

function correction(f) {
  return el("div", { class: "fix" },
    el("p", {}, `Posible corrección (${f.que}): `, el("strong", { text: f.cita })),
    el("p", {}, boeLink(f.url, null, title(f.titulo))),
    el("p", { text: "Sugerencia automática a partir del título que acompaña a la cita." }),
  );
}

function entry(i) {
  const li = el("li", { class: "entry", id: `d${i.id}` });
  li.append(
    el("h3", {}, el("span", { title: title(i.n), text: shortTitle(i.n) }), el("span", { class: "where", text: ` · ${title(i.p)}` })),
    el("blockquote", {}, el("p", {}, ...passage(i.q, i.m))),
  );

  const note = el("div", { class: "note" },
    el("p", { class: "kind", text: SUBCATEGORIES[i.s] || i.s }),
    el("p", { text: i.e }),
    i.f ? correction(i.f) : null,
    el("p", { class: "sev", text: `Gravedad ${i.g}` }),
    i.d ? el("p", { class: "sev", text: `Sin corregir al menos desde ${i.d} (cálculo automático)` }) : null,
  );
  li.append(note);

  li.append(el("p", { class: "actions" },
    el("span", { class: "num" }, "Defecto n.º ", el("a", { href: `#d${i.id}`, text: String(i.id) })),
    el("span", { class: "num", text: i.t }),
    boeLink(i.u, `Abrir en el BOE: ${title(i.n)}, ${title(i.p)}`, "Abrir en el BOE"),
    boeLink(reviewUrl(i), `Confirmar o descartar el defecto n.º ${i.id} en GitHub`, "¿Es un error o no?"),
  ));

  const body = el("div");
  if (i.v) body.append(el("h4", { text: "Cómo se comprobó" }), el("p", { text: i.v }));
  if (i.r) {
    body.append(
      el("h4", { text: "Texto relacionado" }),
      el("p", { class: "related", text: [i.r.p, i.r.n].filter(Boolean).map(title).join(" · ") }),
      el("p", { text: i.r.q }),
    );
    if (i.r.u) body.append(el("p", {}, boeLink(i.r.u, `Abrir en el BOE: ${i.r.p || i.r.n}`, "Abrir el texto relacionado")));
  }
  if (i.o.length) {
    const n = i.o.length;
    body.append(
      el("h4", { text: `El mismo defecto en ${n} ${n === 1 ? "ubicación más" : "ubicaciones más"}` }),
      el("p", { text: "Se comprobó un caso y unas pocas ubicaciones más; el resto se da por igual sin leerse una a una." }),
      el("ul", {}, ...i.o.map((o) => el("li", {}, boeLink(o.u, null, `${title(o.n)}, ${title(o.p)}`)))),
    );
  }
  if (body.childNodes.length) li.append(el("details", {}, el("summary", { text: "Ver cómo se comprobó" }), body));
  return li;
}

function render() {
  const list = $("lista");
  const slice = view.slice(0, state.shown);
  if (!view.length) {
    list.replaceChildren(el("li", { class: "empty" },
      el("p", { text: "Ningún defecto cumple esos filtros." }),
      el("p", { text: "Quita alguno de los filtros o prueba con otra búsqueda." })));
  } else {
    list.replaceChildren(...slice.map(entry));
  }
  const left = view.length - slice.length;
  const more = $("more");
  more.hidden = left <= 0;
  more.textContent = `Mostrar ${Math.min(PAGE, left)} más (quedan ${fmt.format(left)})`;
}

function updateCount() {
  const locs = view.reduce((n, i) => n + 1 + i.o.length, 0);
  $("count").textContent =
    `${fmt.format(view.length)} ${view.length === 1 ? "defecto" : "defectos"} en ${fmt.format(locs)} ${locs === 1 ? "ubicación" : "ubicaciones"}`;
  $("reset").hidden = !(state.cats.size || state.sev.size || state.sub || state.amb || state.year || state.q);
}

function syncControls() {
  for (const b of document.querySelectorAll("[data-cat]")) b.setAttribute("aria-pressed", state.cats.has(+b.dataset.cat));
  for (const b of document.querySelectorAll("[data-sev]")) b.setAttribute("aria-pressed", state.sev.has(b.dataset.sev));
  if ($("q").value !== state.q) $("q").value = state.q;
  $("sort").value = state.sort;
  $("amb").value = state.amb;
  $("anio").value = state.year;
}

function syncUrl() {
  const p = new URLSearchParams();
  if (state.cats.size) p.set("c", [...state.cats].join(","));
  if (state.sev.size) p.set("g", [...state.sev].join(","));
  if (state.sub) p.set("s", state.sub);
  if (state.amb) p.set("t", state.amb);
  if (state.year) p.set("a", state.year);
  if (state.q) p.set("q", state.q);
  if (state.sort !== "sev") p.set("o", state.sort);
  const qs = p.toString();
  history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : "") + location.hash);
}

function apply({ keepShown = false } = {}) {
  if (!keepShown) state.shown = PAGE;
  refreshSubOptions();
  const q = strip(state.q.trim());
  view = items.filter((i) => matches(i, q)).sort(compare);
  syncControls();
  syncUrl();
  updateCount();
  render();
}

function readUrl() {
  const p = new URLSearchParams(location.search);
  (p.get("c") || "").split(",").filter(Boolean).forEach((c) => CATEGORIES[c] && state.cats.add(+c));
  (p.get("g") || "").split(",").filter(Boolean).forEach((s) => SEVERITIES.includes(s) && state.sev.add(s));
  state.sub = p.get("s") || "";
  const amb = p.get("t") || "";
  state.amb = [...$("amb").options].some((o) => o.value === amb) ? amb : "";
  const year = p.get("a") || "";
  state.year = [...$("anio").options].some((o) => o.value === year) ? year : "";
  state.q = p.get("q") || "";
  state.sort = ["sev", "norm", "id"].includes(p.get("o")) ? p.get("o") : "sev";
}

function goToHash() {
  const m = /^#d(\d+)$/.exec(location.hash);
  if (!m) return;
  const at = view.findIndex((i) => i.id === +m[1]);
  if (at < 0) {
    // el defecto está fuera de los filtros activos: se quitan para poder mostrarlo
    state.cats.clear(); state.sev.clear(); state.sub = ""; state.amb = ""; state.year = ""; state.q = "";
    apply();
  }
  const idx = view.findIndex((i) => i.id === +m[1]);
  if (idx >= state.shown) {
    state.shown = idx + 1;
    render();
  }
  const target = document.getElementById(`d${m[1]}`);
  if (target) target.scrollIntoView({ block: "start" });
}

// Al llegar desde otra página, el navegador salta a la sección antes de que la lista exista y esta
// la empuja hacia abajo al pintarse: hay que volver a colocarla.
function showSection() {
  if (["#resultados", "#novedades", "#metodo", "#persistencia"].includes(location.hash)) {
    $(location.hash.slice(1)).scrollIntoView({ block: "start", behavior: "instant" });
  }
}

/* ---------- Novedades ---------- */

const NEWS_SHOWN = 6;  // entradas visibles
const NEWS_ITEMS = 8;  // defectos por entrada y sentido

function formatDay(d) {
  return formatCutoff(d.replaceAll("-", ""));
}

function newsEntry(e) {
  const box = el("article", { class: "news-entry" }, el("h3", { text: formatDay(e.fecha) }));
  if (e.inicial) {
    box.append(el("p", { text: `Primera versión de la lista: ${fmt.format(e.defectos)} posibles defectos.` }));
    return box;
  }
  box.append(el("p", { text: `${fmt.format(e.n_altas)} ${e.n_altas === 1 ? "defecto nuevo" : "defectos nuevos"} y ` +
    `${fmt.format(e.n_bajas)} ${e.n_bajas === 1 ? "retirado" : "retirados"}; en total, ${fmt.format(e.defectos)}. ` +
    `Ubicaciones nuevas: ${fmt.format(e.ubicaciones_nuevas)}; retiradas: ${fmt.format(e.ubicaciones_retiradas)}. ` +
    `Texto vigente a ${formatCutoff(e.corte)}.` }));
  const live = new Set(items.map((i) => i.id));
  if (e.altas.length) {
    const ul = el("ul");
    for (const a of e.altas.slice(0, NEWS_ITEMS)) {
      const label = `${a.n} · ${a.p} (${(SUBCATEGORIES[a.s] || a.s).toLowerCase()})`;
      ul.append(el("li", {}, live.has(a.id) ? el("a", { href: `#d${a.id}`, text: label }) : label));
    }
    if (e.n_altas > NEWS_ITEMS) ul.append(el("li", { class: "news-more", text: `… y ${fmt.format(e.n_altas - NEWS_ITEMS)} más` }));
    box.append(el("p", { class: "news-label", text: "Entran" }), ul);
  }
  if (e.bajas.length) {
    const ul = el("ul");
    for (const b of e.bajas.slice(0, NEWS_ITEMS)) ul.append(el("li", { text: `${b.n} · ${b.p} (${(SUBCATEGORIES[b.s] || b.s).toLowerCase()}): ${b.motivo}.` }));
    if (e.n_bajas > NEWS_ITEMS) ul.append(el("li", { class: "news-more", text: `… y ${fmt.format(e.n_bajas - NEWS_ITEMS)} más` }));
    box.append(el("p", { class: "news-label", text: "Salen" }), ul);
  }
  return box;
}

async function loadNews() {
  const list = $("news-list");
  try {
    const res = await fetch("novedades.json");
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    list.replaceChildren(...data.entradas.slice(0, NEWS_SHOWN).map(newsEntry));
  } catch (err) {
    list.replaceChildren(el("p", { text: "No se han podido cargar las novedades." }));
  }
}

/* ---------- Arranque ---------- */
function bind() {
  let t;
  $("q").addEventListener("input", (e) => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = e.target.value; apply(); }, 150);
  });
  $("sub").addEventListener("change", (e) => { state.sub = e.target.value; apply(); });
  $("amb").addEventListener("change", (e) => { state.amb = e.target.value; apply(); });
  $("anio").addEventListener("change", (e) => { state.year = e.target.value; apply(); });
  $("sort").addEventListener("change", (e) => { state.sort = e.target.value; apply(); });
  $("more").addEventListener("click", () => {
    state.shown += PAGE;
    apply({ keepShown: true });
  });
  $("reset").addEventListener("click", () => {
    state.cats.clear(); state.sev.clear(); state.sub = ""; state.amb = ""; state.year = ""; state.q = "";
    apply();
  });
  $("sp-next").addEventListener("click", () => { specIdx += 1; showSpecimen(); });
  window.addEventListener("hashchange", goToHash);

  // en pantallas estrechas el panel de filtros empieza plegado
  const narrow = matchMedia("(max-width: 62rem)");
  const fold = () => { $("filters").open = !narrow.matches; };
  fold();
  narrow.addEventListener("change", fold);
}

function formatCutoff(c) {
  const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  return `${+c.slice(6, 8)} de ${meses[+c.slice(4, 6) - 1]} de ${c.slice(0, 4)}`;
}

async function main() {
  bind();
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    items = data.items;
    for (const i of items) i._hay = strip([i.n, i.p, i.q, i.e, i.t].join(" "));
    document.querySelectorAll("[data-meta]").forEach((n) => {
      const value = n.dataset.meta.split(".").reduce((o, k) => o[k], data.meta);
      n.textContent = n.dataset.meta === "corte" ? formatCutoff(value) : fmt.format(value);
    });
    specPool = specimens(items);
    showSpecimen();
    buildCategoryBars();
    buildSeverityChips();
    buildScopeOptions();
    buildYearOptions();
    readUrl();
    apply();
    await loadNews();
    goToHash();
    showSection();
    document.fonts.ready.then(showSection); // las fuentes cambian la altura de las entradas
  } catch (err) {
    $("lista").replaceChildren(el("li", { class: "empty" },
      el("p", { text: "No se han podido cargar los datos." }),
      el("p", { text: "Si abriste el fichero directamente, sírvelo desde un servidor local: python -m http.server dentro de la carpeta site." })));
  }
}

main();
