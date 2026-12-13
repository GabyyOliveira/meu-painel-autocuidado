// Dieta: plano da nutricionista (importado do Excel ou digitado), com substituições e receitas
import { getState, setDiet, updateDiet, setSetting, mealDone, toggleMeal, setSwap, syncMealsToRoutine, addShopItems, getDay, norm } from '../store.js';
import { todayKey, WD3, WEEKDAYS, WEEK_ORDER, fmtTime } from '../date.js';
import { esc, icon, openSheet, closeSheet, toast } from '../ui.js';
import { guessTime, subsFor } from '../diet-import.js';

let dow = null;
const DEFAULT_MEALS = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Jantar'];
const slug = t => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function disliked(text) {
  const n = norm(text);
  return (getState().settings.dislikes || []).find(d => d && n.includes(norm(d)));
}

export function diet(el) {
  const plan = getState().diet;
  const today = new Date().getDay();
  dow ??= today;
  if (!plan) return emptyView(el);

  const key = todayKey();
  if (dow === today) getDay(key);
  const dayLog = getState().days[key] || {};
  const dayPlan = plan.days[dow] || {};
  const isToday = dow === today;

  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">${esc(plan.title || 'Plano alimentar')}</p><h1>Dieta</h1></div>
      <button class="icon-btn" type="button" data-menu aria-label="Opções do plano">${icon('more')}</button>
    </header>

    <div class="chips day-chips" role="tablist" aria-label="Dia da semana" style="margin-bottom:16px">
      ${WEEK_ORDER.map(d => `<button type="button" class="chip" role="tab" data-dow="${d}" aria-pressed="${d === dow}">${WD3[d]}${d === today ? ' ·' : ''}</button>`).join('')}
    </div>

    <div class="stack">
      ${plan.meals.map(m => {
        const items = dayPlan[m.id] || [];
        const done = isToday && mealDone(key, m);
        return `
        <section class="card meal${done ? ' done' : ''}">
          <div class="meal-head">
            ${isToday ? `<label class="row" style="padding:0;min-height:0;flex:none"><input type="checkbox" data-done="${esc(m.id)}" ${done ? 'checked' : ''} aria-label="Marcar ${esc(m.name)} como feita"><span class="box">${icon('check')}</span></label>` : ''}
            <div style="flex:1"><h2>${esc(m.name)}</h2>${m.time ? `<small class="muted">${fmtTime(m.time)}</small>` : ''}</div>
            <button class="link" type="button" data-edit="${esc(m.id)}">Editar</button>
          </div>
          ${items.length ? `<ul class="foods">${items.map((it, i) => {
            const sw = isToday ? dayLog.swaps?.[`${m.id}|${i}`] : null;
            const g = subsFor(plan, m.id, it);
            const dis = !sw && disliked(it);
            return `<li><button type="button" data-food="${esc(m.id)}|${i}">
              <span class="ft">${sw ? `<b>${esc(sw)}</b><s>${esc(it)}</s>` : `<b>${esc(it)}</b>`}</span>
              <span class="tags">${sw ? '<span class="pill">trocado</span>' : ''}${dis ? '<span class="pill warn">você não curte</span>' : ''}${g && g.alts.length + 1 > 1 ? `<span class="swap-ic" aria-label="tem substituições">${icon('right')}</span>` : ''}</span>
            </button></li>`;
          }).join('')}</ul>` : `<p class="muted small" style="margin:6px 0 0">Nada cadastrado para ${WEEKDAYS[dow].toLowerCase()}.</p>`}
        </section>`;
      }).join('')}
    </div>

    ${plan.recipes?.length ? `<div class="section-title"><h2>Receitas</h2></div>
      <div class="stack">${plan.recipes.map(r => `
        <details class="card recipe"><summary><b>${esc(r.name)}</b>${icon('down')}</summary>
          ${r.ingredients.length ? `<h3>Ingredientes</h3><ul>${r.ingredients.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          ${r.steps ? `<h3>Modo de preparo</h3><p style="white-space:pre-line">${esc(r.steps)}</p>` : ''}
        </details>`).join('')}</div>` : ''}

    ${plan.notes ? `<details class="card recipe" style="margin-top:14px"><summary><b>Observações do plano</b>${icon('down')}</summary><p style="white-space:pre-line">${esc(plan.notes)}</p></details>` : ''}
    <p class="muted small" style="margin:16px 6px 0">Toque em um alimento para ver as substituições que a nutricionista permitiu.</p>`;

  el.querySelectorAll('[data-dow]').forEach(b => b.addEventListener('click', () => { dow = +b.dataset.dow; diet(el); }));
  el.querySelectorAll('[data-done]').forEach(i => i.addEventListener('change', () => toggleMeal(key, plan.meals.find(m => m.id === i.dataset.done))));
  el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editMeal(b.dataset.edit)));
  el.querySelectorAll('[data-food]').forEach(b => b.addEventListener('click', () => { const [mid, i] = b.dataset.food.split('|'); foodSheet(mid, +i, isToday); }));
  el.querySelector('[data-menu]').addEventListener('click', menu);
}

/* ---------- Sem plano ainda ---------- */
function emptyView(el) {
  el.innerHTML = `
    <header class="top"><div><p class="eyebrow">Plano alimentar</p><h1>Dieta</h1></div></header>
    <section class="hero2" style="grid-template-columns:1fr">
      <span class="blob b1"></span><span class="blob b2"></span>
      <div>
        <p class="today-line" style="margin:0">Traga o plano da sua <b>nutricionista</b> para o app.</p>
        <p class="muted" style="margin:8px 0 0">Importe o Excel ou digite as refeições. Depois você vê o cardápio de cada dia, as substituições e marca o que comeu.</p>
      </div>
    </section>
    <div class="stack" style="margin-top:14px">
      <label class="card choice"><span class="cat-ic">${icon('list')}</span><span><b>Importar arquivo Excel</b><small>Funciona com o modelo do app e com planilhas no formato do seu plano (refeições em colunas e substituições em blocos)</small></span>
        <input type="file" id="xf" accept=".xlsx,.xls,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
      <a class="card choice" href="modelo-plano-alimentar.xlsx" download><span class="cat-ic">${icon('down')}</span><span><b>Baixar modelo padrão</b><small>Uma planilha simples para você ou sua nutricionista preencherem</small></span></a>
      <button class="card choice" type="button" data-manual><span class="cat-ic">${icon('pencil')}</span><span><b>Montar à mão</b><small>Começa com café, lanches, almoço e jantar. Você preenche os alimentos de cada dia.</small></span></button>
    </div>`;
  el.querySelector('#xf').addEventListener('change', e => importFile(e.target.files[0]));
  el.querySelector('[data-manual]').addEventListener('click', () => {
    setDiet({ title: 'Meu plano alimentar', notes: '', source: 'manual', meals: DEFAULT_MEALS.map(n => ({ id: slug(n), name: n, time: guessTime(n) })), days: {}, subs: {}, recipes: [] });
    toast('Plano criado. Toque em Editar em cada refeição.');
  });
}

/* ---------- Importação ---------- */
async function importFile(file) {
  if (!file) return;
  toast('Lendo a planilha…');
  let res;
  try {
    const { parseWorkbook } = await import('../diet-import.js');
    res = await parseWorkbook(new Uint8Array(await file.arrayBuffer()));
  } catch (e) { console.warn(e); toast('Não consegui ler este arquivo'); return; }
  const { plan, shopping, stats } = res;
  if (!stats.meals || !stats.days) { toast('Não encontrei o cardápio nesta planilha. Tente o modelo padrão.'); return; }
  plan.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || plan.title;
  plan.source = file.name;
  const had = !!getState().diet;
  openSheet(`
    <h2 id="sheet-title">Encontrei seu plano</h2>
    <div class="stats" style="margin-bottom:16px">
      <div class="stat-card hl"><b>${stats.meals}</b><span>refeições</span></div>
      <div class="stat-card"><b>${stats.days}</b><span>dias</span></div>
      <div class="stat-card"><b>${stats.subs}</b><span>grupos de substituição</span></div>
      <div class="stat-card"><b>${stats.recipes}</b><span>receitas</span></div>
    </div>
    <p class="small muted" style="margin:0 0 12px">Refeições: ${plan.meals.map(m => esc(m.name)).join(', ')}.</p>
    <label class="check-line"><input type="checkbox" id="opt-sync" checked> <span>Usar estas refeições no meu checklist diário</span></label>
    ${shopping.length ? `<label class="check-line"><input type="checkbox" id="opt-shop"> <span>Adicionar a lista de compras do arquivo (${shopping.length} itens) à aba Compras</span></label>` : ''}
    ${had ? '<p class="small" style="color:#C0264F;margin:10px 0 0">Isto substitui o plano alimentar atual.</p>' : ''}
    <div class="sheet-actions">
      <button class="btn btn-primary btn-block" type="button" data-ok>Importar plano</button>
      <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
    </div>`, s => s.querySelector('[data-ok]').addEventListener('click', () => {
      const sync = s.querySelector('#opt-sync').checked, shop = s.querySelector('#opt-shop')?.checked;
      setDiet(plan);
      if (sync) syncMealsToRoutine();
      if (shop) addShopItems(shopping.map(x => ({ name: x.name, note: x.qty, cat: 'mercado' })));
      closeSheet(); toast('Plano importado');
    }));
}

/* ---------- Alimento: substituições e troca do dia ---------- */
function foodSheet(mealId, idx, isToday) {
  const plan = getState().diet;
  const meal = plan.meals.find(m => m.id === mealId);
  const item = plan.days[dow]?.[mealId]?.[idx];
  if (!item) return;
  const g = subsFor(plan, mealId, item);
  const key = todayKey();
  const cur = getState().days[key]?.swaps?.[`${mealId}|${idx}`];
  const opts = g ? [g.main, ...g.alts] : [];
  const dis = disliked(item);
  openSheet(`
    <h2 id="sheet-title">${esc(item)}</h2>
    <p class="muted small" style="margin:-8px 0 14px">${esc(meal.name)}${dis ? ' · você comentou que não curte este alimento' : ''}</p>
    ${opts.length ? `
      <p class="small" style="margin:0 0 8px;font-weight:600">${isToday ? 'Trocar por, hoje:' : 'Pode trocar por:'}</p>
      <div class="add-list">${opts.map((o, i) => `<button type="button" ${isToday ? `data-alt="${i}"` : 'disabled style="cursor:default"'} ${cur === o ? 'aria-pressed="true"' : ''}>
        <span class="cat-ic">${icon(cur === o ? 'check' : 'bowl')}</span><span><b>${esc(o)}</b>${i === 0 ? '<small>opção principal do plano</small>' : ''}</span></button>`).join('')}</div>
      ${isToday && cur ? '<button class="btn btn-soft btn-block" type="button" data-undo style="margin-top:10px">Voltar ao alimento do cardápio</button>' : ''}`
      : '<p class="muted">O plano não traz substituições para este alimento.</p>'}
    <div class="sheet-actions"><button class="btn btn-ghost btn-block" type="button" data-close>Fechar</button></div>`, s => {
    s.querySelectorAll('[data-alt]').forEach(b => b.addEventListener('click', () => { setSwap(key, mealId, idx, opts[+b.dataset.alt]); closeSheet(); toast('Troca anotada para hoje'); }));
    s.querySelector('[data-undo]')?.addEventListener('click', () => { setSwap(key, mealId, idx, null); closeSheet(); });
  });
}

/* ---------- Editar uma refeição ---------- */
function editMeal(mealId) {
  const plan = getState().diet;
  const meal = plan.meals.find(m => m.id === mealId);
  const items = plan.days[dow]?.[mealId] || [];
  let copyTo = new Set();
  openSheet(`
    <h2 id="sheet-title">${esc(meal.name)} · ${WEEKDAYS[dow]}</h2>
    <form id="mf" novalidate>
      <div class="kv">
        <label class="field"><span>Nome da refeição</span><input class="input" name="name" value="${esc(meal.name)}" maxlength="40"></label>
        <label class="field"><span>Horário</span><input class="input" name="time" type="time" value="${esc(meal.time || '')}"></label>
      </div>
      <label class="field"><span>Alimentos <small>(um por linha)</small></span>
        <textarea class="input plain" name="items" rows="6" placeholder="Ex.: Arroz (4 colheres de sopa)">${esc(items.join('\n'))}</textarea></label>
      <div class="field"><span>Copiar estes alimentos também para</span>
        <div class="chips" data-g="copy">${WEEK_ORDER.filter(d => d !== dow).map(d => `<button type="button" class="chip" data-v="${d}" aria-pressed="false">${WD3[d]}</button>`).join('')}</div></div>
      <div class="sheet-actions">
        <button class="btn btn-primary btn-block" type="submit">Salvar</button>
        <button class="btn btn-danger btn-block" type="button" data-del>Excluir esta refeição do plano</button>
        <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
      </div>
    </form>`, s => {
    s.querySelector('[data-g=copy]').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return; const d = +b.dataset.v;
      copyTo.has(d) ? copyTo.delete(d) : copyTo.add(d); b.setAttribute('aria-pressed', copyTo.has(d));
    });
    const del = s.querySelector('[data-del]');
    del.addEventListener('click', () => {
      if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Toque de novo para excluir'; return; }
      updateDiet(p => { p.meals = p.meals.filter(m => m.id !== mealId); Object.values(p.days).forEach(d => delete d[mealId]); });
      closeSheet(); toast('Refeição excluída');
    });
    s.querySelector('#mf').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const list = String(f.get('items') || '').split('\n').map(x => x.trim()).filter(Boolean);
      updateDiet(p => {
        const m = p.meals.find(x => x.id === mealId);
        m.name = String(f.get('name') || m.name).trim() || m.name;
        m.time = String(f.get('time') || '');
        [dow, ...copyTo].forEach(d => { p.days[d] ??= {}; p.days[d][mealId] = [...list]; });
      });
      closeSheet(); toast('Refeição salva');
    });
  });
}

/* ---------- Menu do plano ---------- */
function menu() {
  openSheet(`
    <h2 id="sheet-title">Plano alimentar</h2>
    <div class="add-list">
      <label class="choice-row"><span class="cat-ic">${icon('list')}</span><span><b>Importar outro arquivo</b><small>Substitui o plano atual</small></span>
        <input type="file" id="xf2" accept=".xlsx,.xls,.ods" hidden></label>
      <a class="choice-row" href="modelo-plano-alimentar.xlsx" download><span class="cat-ic">${icon('down')}</span><span><b>Baixar modelo padrão</b><small>Planilha para preencher</small></span></a>
      <button type="button" data-addmeal><span class="cat-ic">${icon('plus')}</span><span><b>Adicionar refeição</b><small>Ex.: ceia, pré-treino</small></span></button>
      <button type="button" data-sync><span class="cat-ic">${icon('check')}</span><span><b>Usar as refeições no checklist</b><small>Atualiza os itens de alimentação da sua rotina</small></span></button>
      <button type="button" data-dislikes><span class="cat-ic">${icon('heart')}</span><span><b>Alimentos que não curto</b><small>${esc((getState().settings.dislikes || []).join(', ') || 'Nenhum')}</small></span></button>
      <button type="button" data-remove><span class="cat-ic" style="color:#C0264F">${icon('x')}</span><span><b>Apagar plano</b><small>Remove o plano alimentar do app</small></span></button>
    </div>
    <div class="sheet-actions"><button class="btn btn-ghost btn-block" type="button" data-close>Fechar</button></div>`, s => {
    s.querySelector('#xf2').addEventListener('change', e => { closeSheet(); importFile(e.target.files[0]); });
    s.querySelector('[data-sync]').addEventListener('click', () => { syncMealsToRoutine(); closeSheet(); toast('Checklist atualizado com as refeições do plano'); });
    s.querySelector('[data-addmeal]').addEventListener('click', () => {
      updateDiet(p => { const n = 'Nova refeição'; p.meals.push({ id: slug(n) + '-' + Date.now().toString(36), name: n, time: '' }); });
      closeSheet(); toast('Refeição adicionada. Toque em Editar para nomear.');
    });
    s.querySelector('[data-dislikes]').addEventListener('click', () => {
      openSheet(`<h2 id="sheet-title">Alimentos que não curto</h2>
        <form id="df"><label class="field"><span>Separe por vírgula</span><input class="input" name="d" value="${esc((getState().settings.dislikes || []).join(', '))}"></label>
        <p class="muted small" style="margin:0">O app não muda o plano: só marca esses itens e mostra as substituições.</p>
        <div class="sheet-actions"><button class="btn btn-primary btn-block" type="submit">Salvar</button></div></form>`, s2 =>
        s2.querySelector('#df').addEventListener('submit', e => {
          e.preventDefault();
          const v = String(new FormData(e.target).get('d') || '').split(',').map(x => x.trim()).filter(Boolean);
          setSetting('dislikes', v); closeSheet();
        }));
    });
    const rm = s.querySelector('[data-remove]');
    rm.addEventListener('click', () => {
      if (!rm.dataset.armed) { rm.dataset.armed = '1'; rm.querySelector('b').textContent = 'Toque de novo para apagar'; return; }
      setDiet(null); closeSheet(); toast('Plano apagado');
    });
  });
}
