// Leitura de planos alimentares em Excel.
// Entende dois formatos:
//  1) O modelo padrão do app (uma linha por alimento: Dia | Refeição | Horário | Alimento)
//  2) Planilhas "largas", como as de nutricionista: dias nas linhas e refeições nas colunas,
//     substituições em blocos "Opção Principal / Substitutos", receitas em colunas.
import { norm } from './store.js';

const DAY = { seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6, dom: 0 };
const dayOf = v => { const k = norm(v).slice(0, 3); return k in DAY ? DAY[k] : null; };
const slug = t => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'refeicao';
const clean = v => String(v ?? '').replace(/ /g, ' ').trim();
const splitItems = v => clean(v).split(/\r?\n|\s{3,}|•/).map(x => x.trim().replace(/^[-–]\s*/, '')).filter(Boolean);

export const DEFAULT_TIMES = [
  [/cafe|desjejum/, '07:30'], [/lanche da manha|colacao/, '10:00'], [/almoco/, '12:00'],
  [/lanche da tarde|lanche$/, '16:00'], [/jantar/, '19:00'], [/ceia/, '21:30'], [/pre.?treino/, '06:15'], [/pos.?treino/, '08:15'],
];
export const guessTime = name => (DEFAULT_TIMES.find(([re]) => re.test(norm(name))) || [, ''])[1];

async function lib() { return import('./vendor/xlsx.js'); }

export async function parseWorkbook(buffer) {
  const { read, utils } = await lib();
  const wb = read(buffer, { type: 'array' });
  const sheets = wb.SheetNames.map(name => ({ name, rows: utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null, raw: false, blankrows: true }) }));

  const plan = { title: '', notes: '', meals: [], days: {}, subs: {}, recipes: [] };
  const shopping = [];
  const mealIdx = new Map(); // nome normalizado → refeição
  const ensureMeal = (name, time) => {
    const n = norm(name); if (!n) return null;
    if (!mealIdx.has(n)) { const m = { id: slug(name), name: clean(name).replace(/\s+/g, ' '), time: time || guessTime(name) }; plan.meals.push(m); mealIdx.set(n, m); }
    const m = mealIdx.get(n); if (time && !m.time) m.time = time; return m;
  };
  // Liga o nome de um bloco de substituição à refeição certa ("Lanche" → "Lanche da tarde")
  const usedForSubs = new Set();
  const findMeal = name => {
    const n = norm(name);
    let m = mealIdx.get(n);
    if (!m) m = plan.meals.find(x => !usedForSubs.has(x.id) && (norm(x.name).startsWith(n) || n.startsWith(norm(x.name))));
    if (!m) m = ensureMeal(name);
    usedForSubs.add(m.id); return m;
  };

  for (const { name: sname, rows } of sheets) {
    const header = (r, ...words) => rows.findIndex(row => row && words.every(w => row.some(c => norm(c) === w || norm(c).startsWith(w + ' '))));

    // Observações em qualquer aba
    rows.forEach(r => r?.forEach(c => { if (/^observa/.test(norm(c))) plan.notes = (plan.notes ? plan.notes + '\n' : '') + clean(c).replace(/^observa[cç][oõ]es:?\s*/i, '').replace(/\s{3,}/g, '\n'); }));

    // 1) Cardápio no modelo padrão
    let h = header(rows, 'dia', 'refeicao');
    if (h >= 0) {
      const H = rows[h].map(norm);
      const ci = w => H.findIndex(x => x.startsWith(w));
      const cDia = ci('dia'), cRef = ci('refeicao'), cHor = ci('horario'), cAli = H.findIndex(x => /alimento|item|opcao/.test(x)), cQtd = ci('quantidade');
      for (const r of rows.slice(h + 1)) {
        if (!r) continue;
        const ref = clean(r[cRef]); const ali = clean(r[cAli]); if (!ref || !ali) continue;
        const m = ensureMeal(ref, cHor >= 0 ? clean(r[cHor]).slice(0, 5) : '');
        const qtd = cQtd >= 0 ? clean(r[cQtd]) : '';
        const label = qtd && !ali.includes(qtd) ? `${ali} (${qtd})` : ali;
        const dias = norm(r[cDia]) === 'todos' || !clean(r[cDia]) ? [0, 1, 2, 3, 4, 5, 6] : [dayOf(r[cDia])].filter(d => d != null);
        dias.forEach(d => { plan.days[d] ??= {}; (plan.days[d][m.id] ??= []).push(label); });
      }
      continue;
    }

    // 2) Cardápio largo: linha de cabeçalho com "Dia" + refeições
    h = rows.findIndex(row => row && norm(row[0]) === 'dia' && row.filter(Boolean).length >= 3);
    if (h >= 0) {
      const cols = rows[h].map((c, i) => c && i > 0 ? [i, ensureMeal(c)] : null).filter(Boolean);
      for (const r of rows.slice(h + 1)) {
        const d = r ? dayOf(r[0]) : null; if (d == null) continue;
        plan.days[d] ??= {};
        cols.forEach(([i, m]) => { const items = splitItems(r[i]); if (items.length) plan.days[d][m.id] = items; });
      }
      const t = clean(rows[0]?.[0]); if (t && !plan.title) plan.title = t.charAt(0) + t.slice(1).toLowerCase();
      continue;
    }

    // 3) Substituições no modelo padrão
    h = header(rows, 'refeicao', 'opcao principal');
    if (h < 0) h = rows.findIndex(row => row && row.some(c => norm(c) === 'refeicao') && row.some(c => /substitut/.test(norm(c))));
    if (h >= 0) {
      const H = rows[h].map(norm);
      const cRef = H.indexOf('refeicao'), cMain = H.findIndex(x => /principal/.test(x)), cAlt = H.findIndex(x => /substitut/.test(x));
      let cur = null, curMeal = null;
      for (const r of rows.slice(h + 1)) {
        if (!r) continue;
        if (clean(r[cRef]) && ensureMeal(r[cRef]) !== curMeal) { curMeal = ensureMeal(r[cRef]); cur = null; }
        if (!curMeal) continue;
        if (clean(r[cMain]) && clean(r[cMain]) !== cur?.main) { cur = { main: clean(r[cMain]), alts: [] }; (plan.subs[curMeal.id] ??= []).push(cur); }
        if (cur && clean(r[cAlt])) cur.alts.push(clean(r[cAlt]));
      }
      continue;
    }

    // 4) Substituições em blocos (formato largo) + receitas
    h = rows.findIndex(row => row && row.some(c => norm(c) === 'opcao principal'));
    if (h >= 1) {
      const top = rows[h - 1] || [];
      const blocks = rows[h].map((c, i) => norm(c) === 'opcao principal' ? i : -1).filter(i => i >= 0);
      const end = rows.findIndex((row, i) => i > h && row && norm(row[0]) === 'receitas');
      const last = end > 0 ? end : rows.length;
      blocks.forEach(c => {
        const mealName = clean(top[c]) || clean(top[c - 1]); if (!mealName) return;
        const m = findMeal(mealName);
        let cur = null;
        for (const r of rows.slice(h + 1, last)) {
          if (!r) continue;
          if (clean(r[c])) { cur = { main: clean(r[c]), alts: [] }; (plan.subs[m.id] ??= []).push(cur); }
          if (cur && clean(r[c + 1])) cur.alts.push(clean(r[c + 1]));
        }
      });
      if (end > 0) parseWideRecipes(rows.slice(end + 1), plan);
      continue;
    }

    // 5) Receitas no modelo padrão
    h = header(rows, 'receita');
    if (h >= 0) {
      const H = rows[h].map(norm);
      const cN = H.indexOf('receita'), cI = H.findIndex(x => x.startsWith('ingrediente')), cM = H.findIndex(x => /preparo/.test(x));
      for (const r of rows.slice(h + 1)) {
        if (!r || !clean(r[cN])) continue;
        plan.recipes.push({ name: clean(r[cN]), ingredients: splitItems(r[cI]), steps: clean(r[cM]) });
      }
      continue;
    }

    // 6) Lista de compras (Item + Quantidade, com ou sem Categoria)
    h = rows.findIndex(row => row && row.some(c => norm(c) === 'item') && row.some(c => /quantidade/.test(norm(c))));
    if (h >= 0) {
      const H = rows[h].map(norm);
      const cI = H.indexOf('item'), cQ = H.findIndex(x => /quantidade/.test(x)), cC = H.indexOf('categoria');
      const list = [];
      for (const r of rows.slice(h + 1)) {
        if (!r || !clean(r[cI])) continue;
        list.push({ name: clean(r[cI]), qty: clean(r[cQ]), group: cC >= 0 ? clean(r[cC]) : '' });
      }
      // Fica com a lista mais completa entre as abas
      if (list.length > shopping.length) { shopping.length = 0; shopping.push(...list); }
    }
  }

  if (!plan.title) plan.title = 'Plano alimentar';
  return { plan, shopping, stats: {
    days: Object.keys(plan.days).length, meals: plan.meals.length,
    subs: Object.values(plan.subs).reduce((a, g) => a + g.length, 0), recipes: plan.recipes.length, shopping: shopping.length,
  } };
}

function parseWideRecipes(rows, plan) {
  const names = rows.find(r => r && r.filter(Boolean).length) || [];
  const idx = rows.indexOf(names);
  names.forEach((n, c) => {
    if (!clean(n)) return;
    const rec = { name: clean(n), ingredients: [], steps: '' };
    rows.slice(idx + 1).forEach(r => {
      const v = clean(r?.[c]); if (!v) return;
      if (/^ingrediente/i.test(norm(v))) rec.ingredients = splitItems(v.replace(/^ingredientes:?/i, ''));
      else if (/^modo de preparo/i.test(norm(v))) rec.steps = v.replace(/^modo de preparo:?/i, '').replace(/\s{3,}/g, '\n').replace(/^[\s•]+/gm, '').trim();
    });
    plan.recipes.push(rec);
  });
}

// Encontra as substituições de um alimento dentro da refeição
const STOP = new Set(['de', 'da', 'do', 'com', 'e', 'ou', 'em', 'sem', 'ao', 'a', 'o']);
const stem = w => w.length > 3 ? w.replace(/(oes|aes|es|s)$/, m => m === 'oes' ? 'ao' : m === 'aes' ? 'ao' : '') : w;
const tokens = t => norm(t).split(/[(\-–,]/)[0].replace(/[\d/½¼.,]+/g, ' ').split(/[\s/]+/)
  .filter(w => w && !STOP.has(w) && !/^(unidade|unid|fatia|colher|xicara|copo|porc|g|ml|kg|medio|media|grande|pequen)/.test(w)).map(stem);
export function subsFor(plan, mealId, item) {
  const groups = plan.subs?.[mealId] || [];
  const tk = tokens(item).slice(0, 2);
  if (!tk.length) return null;
  const has = x => { const n = tokens(x).join(' '); return tk.every(t => n.includes(t)); };
  return groups.find(g => [g.main, ...g.alts].some(has)) || groups.find(g => [g.main, ...g.alts].some(x => tokens(x).join(' ').includes(tk[0]))) || null;
}
