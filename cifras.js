"use strict";

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat("es-ES");
const one = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const listUrl = (key, value) => `index.html?${new URLSearchParams({ [key]: value })}#resultados`;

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

// Barras horizontales: cada fila es un enlace a la lista filtrada.
function hbars(id, rows, max) {
  $(id).replaceChildren(...rows.map((r) => {
    // la barra más larga deja sitio para su cifra
    const bar = el("span", { class: "fill", style: `width:${(r.value / max) * 70}%` });
    const inside = [
      el("span", { text: r.label }),
      el("span", { class: "plot" }, bar, el("span", { class: "n", text: r.text })),
    ];
    const row = r.href ? el("a", { href: r.href }, ...inside) : el("span", { class: "row" }, ...inside);
    return el("li", r.apart ? { class: "apart" } : {}, row);
  }));
}

function totals(meta) {
  const tile = (n, label) => el("li", {}, el("strong", { text: n }), el("span", { text: label }));
  $("totals").replaceChildren(
    tile(fmt.format(meta.defectos), "posibles defectos publicados"),
    tile(fmt.format(meta.ubicaciones), "lugares del texto donde aparecen"),
    tile(`${one.format(meta.persistencia.mediana)} años`, "lleva así, como mínimo, la mitad de las remisiones fechadas"),
  );
}

function types(items) {
  const counts = new Map();
  for (const i of items) counts.set(i.s, (counts.get(i.s) || 0) + 1);
  const rows = [...counts].sort((a, b) => b[1] - a[1])
    .map(([s, n]) => ({ label: SUBCATEGORIES[s] || s, value: n, text: fmt.format(n), href: listUrl("s", s) }));
  hbars("tipos", rows, rows[0].value);
}

function years(items, cutoff) {
  const counts = new Map();
  for (const i of items) if (i.d) counts.set(i.d, (counts.get(i.d) || 0) + 1);
  const first = Math.min(...counts.keys());
  const last = +cutoff.slice(0, 4);
  const all = Array.from({ length: last - first + 1 }, (_, k) => [first + k, counts.get(first + k) || 0]);
  const step = 20;
  const top = Math.ceil(Math.max(...counts.values()) / step) * step;

  const chart = $("anios");
  const tip = el("div", { class: "tip", "aria-hidden": "true" });
  tip.hidden = true;
  // las líneas se desplazan con las columnas; las cifras del eje quedan fijas a la izquierda
  for (let v = 0; v <= top; v += step) {
    chart.append(el("div", { class: "grid", style: `bottom:${(v / top) * 100}%` }));
    $("eje").append(el("span", { style: `bottom:${(v / top) * 100}%`, text: String(v) }));
  }
  const set = el("div", { class: "set" });
  for (const [year, n] of all) {
    const label = `${year}: ${n} ${n === 1 ? "remisión" : "remisiones"}`;
    const col = n
      ? el("a", { class: "col", href: listUrl("a", year), "aria-label": label },
        el("span", { class: "fill", style: `height:${(n / top) * 100}%` }))
      : el("span", { class: "col" });
    if (year % 5 === 0) col.append(el("span", { class: "year", "aria-hidden": "true", text: String(year) }));
    const show = () => {
      tip.textContent = label;
      tip.hidden = false;
      // sin salirse por los lados en las primeras y últimas columnas
      const half = tip.offsetWidth / 2;
      const x = col.offsetLeft + col.offsetWidth / 2;
      tip.style.left = `${Math.min(Math.max(x, half), chart.clientWidth - half)}px`;
      tip.style.top = `${chart.clientHeight * (1 - n / top) - 6}px`;
    };
    const hide = () => { tip.hidden = true; };
    col.addEventListener("pointerenter", show);
    col.addEventListener("pointerleave", hide);
    col.addEventListener("focus", show);
    col.addEventListener("blur", hide);
    set.append(col);
  }
  chart.append(set, tip);
  // rótulos de año cada 5, 10 o 20 años, los que quepan sin montarse
  const labels = [...set.querySelectorAll(".year")];
  const wide = Math.max(...labels.map((l) => l.offsetWidth)) + 12;
  const space = () => {
    const room = set.clientWidth / all.length;
    const every = [5, 10, 20, 25, 50].find((s) => s * room >= wide) || 50;
    for (const l of labels) l.hidden = +l.textContent % every !== 0;
  };
  space();
  new ResizeObserver(space).observe(set);
  chart.parentElement.scrollLeft = chart.parentElement.scrollWidth; // en el móvil, empezar por los años con más casos
}

function territories(list) {
  const share = (x) => (100 * x.afectadas) / x.normas;
  const rows = list.map((x) => ({
    label: x.t, value: share(x), text: `${one.format(share(x))} (${fmt.format(x.afectadas)} de ${fmt.format(x.normas)})`,
    href: x.afectadas ? listUrl("t", x.t) : null, apart: x.t === "Estado" || x.t === "Reglamentos del Estado",
  }));
  hbars("territorios", rows, Math.max(...rows.map((r) => r.value)));
}

function formatCutoff(c) {
  const date = new Date(+c.slice(0, 4), +c.slice(4, 6) - 1, +c.slice(6, 8));
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(date);
}

async function main() {
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(res.status);
    const { meta, items } = await res.json();
    totals(meta);
    types(items);
    years(items, meta.corte);
    territories(meta.territorios);
    $("corte").textContent = formatCutoff(meta.corte);
  } catch (err) {
    console.error(err);
    $("error").hidden = false;
  }
}

main();
