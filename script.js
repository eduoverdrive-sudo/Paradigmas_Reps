// ============================================================================
// Comparativo Giannini — logica de selecao e renderizacao
// ============================================================================
const SPEC_FIELDS = [
  ["nivel", "Nível"],
  ["preco", "Preço Médio", "currency"],
  ["subcategoria", "Formato"],
  ["tampo", "Tampo"],
  ["fundoLateral", "Fundo/Laterais"],
  ["acabamento", "Acabamento"],
  ["caseIncluso", "Case/Bag"],
  ["garantia", "Garantia"],
  ["tipoCorda", "Tipo de Corda"],
  ["ncordas", "Nº de Cordas"],
  ["diferencial", "Diferencial"],
  ["nota", "Nota", "rating"],
];

// Cordas tem atributos proprios e nao dependem de comparativo montado na planilha
const STRING_CATEGORY = "Encordoamento";
const STRING_SPEC_FIELDS = [
  ["preco", "Preço Médio", "currency"],
  ["tipoInstrumento", "Instrumento"],
  ["linha", "Linha/Série"],
  ["protetivo", "Protetivo"],
  ["alma", "Alma"],
  ["materialRevestimento", "Revestimento"],
  ["tipoEnrolamento", "Enrolamento"],
  ["diferencial", "Diferencial"],
];
const isString = (p) => !!p && p.categoria === STRING_CATEGORY;

const MAX_COMPETITORS = 5;
let PRODUCTS = [];
let COMPARISONS = {};
let competitorCount = 0;

const el = (id) => document.getElementById(id);

function formatValue(product, key, type) {
  const v = product[key];
  if (v === "" || v === null || v === undefined) return "—";
  if (type === "currency") return "R$ " + Number(v).toLocaleString("pt-BR");
  if (type === "rating") return Number(v).toFixed(1) + " / 5";
  return v;
}

function groupByCategoria(products) {
  const map = new Map();
  products.forEach((p) => {
    const key = isString(p) ? `${p.categoria} — ${p.tipoInstrumento}` : p.categoria;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  });
  return map;
}

function populateSelect(select, products, { placeholder }) {
  select.innerHTML = "";
  const optNone = document.createElement("option");
  optNone.value = "";
  optNone.textContent = placeholder;
  select.appendChild(optNone);

  const grouped = groupByCategoria(products);
  grouped.forEach((items, categoria) => {
    const group = document.createElement("optgroup");
    group.label = categoria;
    items.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.rotulo;
      opt.textContent = `${p.marca} — ${p.modelo}` + (isString(p) && p.linha ? ` (${p.linha})` : "");
      group.appendChild(opt);
    });
    select.appendChild(group);
  });
}

function currentCategoriaFilter() {
  return el("categoria-filter").value;
}

function filteredProducts() {
  const cat = currentCategoriaFilter();
  if (!cat || cat === "Todas") return PRODUCTS;
  return PRODUCTS.filter((p) => p.categoria === cat);
}

function refreshSelectOptions() {
  const products = filteredProducts();
  const gianniniSelect = el("giannini-select");
  const prevGiannini = gianniniSelect.value;
  populateSelect(gianniniSelect, products.filter((p) => p.marca === "Giannini" && (COMPARISONS[p.rotulo] || isString(p))), {
    placeholder: "Selecione um modelo Giannini…",
  });
  if ([...gianniniSelect.options].some((o) => o.value === prevGiannini)) gianniniSelect.value = prevGiannini;
  const reference = findByRotulo(gianniniSelect.value);
  let pool = products.filter((p) => p.marca !== "Giannini");
  if (isString(reference)) pool = stringCompetitors(reference);
  else if (reference) pool = pool.filter((p) => !isString(p));
  document.querySelectorAll(".competitor-select").forEach((sel) => {
    const prev = sel.value;
    populateSelect(sel, pool, {
      placeholder: "Selecione um concorrente…",
    });
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  });
}

function addCompetitorSlot() {
  if (competitorCount >= MAX_COMPETITORS) return;
  competitorCount += 1;
  const container = el("competitor-controls");
  const idx = container.children.length + 1;

  const group = document.createElement("div");
  group.className = "control-group";
  group.innerHTML = `
    <label>Concorrente ${idx}</label>
    <select class="competitor-select"></select>
    ${idx > 1 ? '<button type="button" class="remove-competitor">remover</button>' : ""}
  `;
  container.appendChild(group);

  const select = group.querySelector("select");
  select.addEventListener("change", render);
  const removeBtn = group.querySelector(".remove-competitor");
  if (removeBtn) {
    removeBtn.addEventListener("click", () => {
      group.remove();
      competitorCount -= 1;
      relabelCompetitors();
      updateAddButtonState();
      render();
    });
  }

  refreshSelectOptions();
  updateAddButtonState();
}

function resetCompetitorSlots() {
  el("competitor-controls").innerHTML = "";
  competitorCount = 0;
}

// cordas de outras marcas para o mesmo instrumento
function stringCompetitors(reference) {
  return PRODUCTS.filter(
    (p) => p.marca !== "Giannini" && isString(p) && p.tipoInstrumento === reference.tipoInstrumento
  );
}

// um por marca: mesmo "Protetivo" primeiro, depois o preco mais proximo
function suggestStringCompetitors(reference) {
  const score = (p) =>
    (p.protetivo === reference.protetivo ? 0 : 100000) + Math.abs(Number(p.preco) - Number(reference.preco));
  const best = new Map();
  stringCompetitors(reference).forEach((p) => {
    if (!best.has(p.marca) || score(p) < score(best.get(p.marca))) best.set(p.marca, p);
  });
  return [...best.values()].sort((a, b) => score(a) - score(b)).map((p) => p.rotulo);
}

function applyCuratedComparison(gianniniRotulo) {
  const reference = findByRotulo(gianniniRotulo);
  let curated = COMPARISONS[gianniniRotulo];
  if ((!curated || !curated.length) && isString(reference)) curated = suggestStringCompetitors(reference);
  if (!curated) return;
  resetCompetitorSlots();
  if (!curated.length) addCompetitorSlot();
  curated.slice(0, MAX_COMPETITORS).forEach((rotulo) => {
    addCompetitorSlot();
    const selects = document.querySelectorAll(".competitor-select");
    selects[selects.length - 1].value = rotulo;
  });
}

function relabelCompetitors() {
  const groups = el("competitor-controls").querySelectorAll(".control-group");
  groups.forEach((g, i) => {
    g.querySelector("label").textContent = `Concorrente ${i + 1}`;
  });
}

function updateAddButtonState() {
  const btn = el("add-competitor");
  const atMax = competitorCount >= MAX_COMPETITORS;
  btn.disabled = atMax;
  el("add-hint").textContent = atMax
    ? `Máximo de ${MAX_COMPETITORS} concorrentes por comparação.`
    : `${competitorCount} de ${MAX_COMPETITORS} concorrentes selecionados.`;
}

function findByRotulo(rotulo) {
  return PRODUCTS.find((p) => p.rotulo === rotulo);
}

function buildCard(product, referenceProduct) {
  const card = document.createElement("article");
  card.className = "card" + (product === referenceProduct ? " is-reference" : "");

  const photo = document.createElement("div");
  photo.className = "card-photo";
  const img = document.createElement("img");
  img.src = product.imagem;
  img.alt = `${product.marca} ${product.modelo}`;
  img.loading = "lazy";
  img.onerror = () => { img.style.display = "none"; };
  photo.appendChild(img);
  card.appendChild(photo);

  const head = document.createElement("div");
  head.className = "card-head";
  head.innerHTML = `
    <span class="card-tag">${product === referenceProduct ? "Referência Giannini" : "Concorrente"}</span>
    <h3>${product.modelo}</h3>
    <div class="modelo-marca">${product.marca} · ${isString(product) ? product.tipoInstrumento : product.categoria}</div>
  `;
  card.appendChild(head);

  (isString(referenceProduct) ? STRING_SPEC_FIELDS : SPEC_FIELDS).forEach(([key, label, type]) => {
    const row = document.createElement("div");
    row.className = "spec-row";
    const refVal = referenceProduct ? referenceProduct[key] : null;
    const isDiff =
      referenceProduct &&
      product !== referenceProduct &&
      refVal !== "" &&
      refVal !== undefined &&
      String(product[key]) !== String(refVal);
    row.innerHTML = `
      <span class="spec-label">${label}</span>
      <span class="spec-value${isDiff ? " diff" : ""}">${formatValue(product, key, type)}</span>
    `;
    card.appendChild(row);
  });

  if (product.link) {
    const a = document.createElement("a");
    a.className = "card-link";
    a.href = product.link;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Ver produto ↗";
    card.appendChild(a);
  }

  return card;
}

function render() {
  const comparisonEl = el("comparison");
  comparisonEl.innerHTML = "";

  const giannini = findByRotulo(el("giannini-select").value);
  const competitorSelects = [...document.querySelectorAll(".competitor-select")];
  const competitors = competitorSelects
    .map((s) => findByRotulo(s.value))
    .filter(Boolean);

  el("empty-state").classList.toggle("hidden", !!giannini);
  if (!giannini) return;

  comparisonEl.appendChild(buildCard(giannini, giannini));
  competitors.forEach((c) => comparisonEl.appendChild(buildCard(c, giannini)));
}

async function init() {
  const [prodRes, compRes] = await Promise.all([fetch("data.json"), fetch("comparisons.json")]);
  PRODUCTS = await prodRes.json();
  COMPARISONS = await compRes.json();

  const categorias = [...new Set(PRODUCTS.map((p) => p.categoria))].sort();
  const catSelect = el("categoria-filter");
  catSelect.innerHTML = '<option value="Todas">Todas as categorias</option>';
  categorias.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    catSelect.appendChild(opt);
  });

  addCompetitorSlot(); // primeiro slot de concorrente
  refreshSelectOptions();
  updateAddButtonState();

  const sortKey = (d) => String(d).split("/").reverse().join("");
  const dates = PRODUCTS.map((p) => p.atualizado).filter(Boolean)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  if (dates.length) el("last-updated").textContent = dates[dates.length - 1];

  catSelect.addEventListener("change", () => { refreshSelectOptions(); render(); });
  el("giannini-select").addEventListener("change", (e) => {
    applyCuratedComparison(e.target.value);
    refreshSelectOptions();
    updateAddButtonState();
    render();
  });
  el("add-competitor").addEventListener("click", addCompetitorSlot);

  render();
}

init();
