// Lista de compras com reposição: você diz quanto tempo cada produto dura e o app avisa
import { getState, saveShop, boughtShop, needShop, deleteShop, shopStatus } from '../store.js';
import { SHOP_CATS, SHOP_SUGGESTIONS } from '../data/defaults.js';
import { todayKey, fmtShort } from '../date.js';
import { esc, icon, openSheet, closeSheet, toast } from '../ui.js';

const DUR = [7, 15, 30, 45, 60, 90];

function itemRow(it) {
  const st = shopStatus(it);
  const cat = SHOP_CATS.find(c => c.id === it.cat)?.name || '';
  let sub, pct = null;
  if (st.s === 'buy') sub = it.need ? 'Marcado para comprar' : 'Hora de repor';
  else if (st.left != null) { sub = `Acaba em ${st.left} ${st.left === 1 ? 'dia' : 'dias'}`; pct = Math.max(4, st.left / it.lastsDays * 100); }
  else sub = it.lastBought ? `Comprado em ${fmtShort(it.lastBought)}` : 'Sem previsão';
  return `
    <div class="shop-item ${st.s}">
      <button class="nm" type="button" data-edit="${esc(it.id)}" aria-label="Editar ${esc(it.name)}">
        <b>${esc(it.name)}</b><small>${esc(cat)} · ${sub}</small>
        ${pct != null ? `<span class="meter"><i style="width:${pct}%"></i></span>` : ''}
      </button>
      ${st.s === 'ok'
        ? `<button class="act" type="button" data-need="${esc(it.id)}">Acabando</button>`
        : `<button class="act" type="button" data-bought="${esc(it.id)}">Comprei</button>`}
    </div>`;
}

export function shopping(el) {
  const list = getState().shopping;
  const groups = { buy: [], soon: [], ok: [] };
  list.forEach(it => groups[shopStatus(it).s].push(it));
  groups.soon.sort((a, b) => shopStatus(a).left - shopStatus(b).left);
  groups.ok.sort((a, b) => (shopStatus(a).left ?? 999) - (shopStatus(b).left ?? 999));
  const names = new Set(list.map(i => i.name.toLowerCase()));
  const sugg = SHOP_SUGGESTIONS.filter(s => !names.has(s.name.toLowerCase()));

  const sec = (title, arr, n) => arr.length ? `
    <div class="shop-group"><h3>${title}${n ? ` <span class="n">${arr.length}</span>` : ''}</h3>
      <section class="card" style="padding:0">${arr.map(itemRow).join('')}</section></div>` : '';

  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">${groups.buy.length ? `${groups.buy.length} ${groups.buy.length === 1 ? 'item para comprar' : 'itens para comprar'}` : 'Tudo abastecido'}</p><h1>Compras</h1></div>
      <button class="icon-btn" type="button" data-new aria-label="Adicionar produto">${icon('plus', 2.4)}</button>
    </header>

    ${list.length ? '' : `<section class="card empty"><b>Sua lista está vazia</b>Adicione o que você costuma comprar e quanto tempo dura. O app avisa quando estiver na hora de repor.</section>`}
    ${sec('Comprar agora', groups.buy, true)}
    ${sec('Acabando em breve', groups.soon)}
    ${sec('Em casa', groups.ok)}

    ${sugg.length ? `<div class="shop-group"><h3>Sugestões rápidas</h3>
      <div class="sugg">${sugg.map((s, i) => `<button type="button" data-sugg="${i}">+ ${esc(s.name)}</button>`).join('')}</div></div>` : ''}
    <button class="btn btn-primary fab" type="button" data-new>${icon('plus', 2.4)} Novo produto</button>`;

  el.querySelectorAll('[data-new]').forEach(b => b.addEventListener('click', () => openShopSheet()));
  el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openShopSheet(b.dataset.edit)));
  el.querySelectorAll('[data-bought]').forEach(b => b.addEventListener('click', () => { boughtShop(b.dataset.bought); toast('Anotado! Contagem reiniciada'); }));
  el.querySelectorAll('[data-need]').forEach(b => b.addEventListener('click', () => { needShop(b.dataset.need); toast('Foi para "Comprar agora"'); }));
  el.querySelectorAll('[data-sugg]').forEach(b => b.addEventListener('click', () => openShopSheet(null, sugg[+b.dataset.sugg])));
}

export function openShopSheet(id, preset) {
  const it = id ? getState().shopping.find(x => x.id === id) : { name: '', cat: 'mercado', lastsDays: 30, lastBought: todayKey(), note: '', ...preset };
  if (!it) return;
  let cat = it.cat;
  openSheet(`
    <h2 id="sheet-title">${id ? 'Editar produto' : 'Novo produto'}</h2>
    <form id="sf" novalidate>
      <label class="field"><span>Produto</span><input class="input" name="name" value="${esc(it.name)}" maxlength="50" ${id || it.name ? '' : 'autofocus'} placeholder="Ex.: protetor solar"></label>
      <div class="field"><span>Categoria</span><div class="chips" data-g="cat">
        ${SHOP_CATS.map(c => `<button type="button" class="chip cat-chip" data-v="${c.id}" aria-pressed="${c.id === cat}">${c.name}</button>`).join('')}</div></div>
      <label class="field"><span>Quanto tempo dura? <small>(dias)</small></span>
        <input class="input" name="lastsDays" type="number" inputmode="numeric" min="0" max="730" value="${it.lastsDays || ''}" placeholder="Deixe vazio se não souber">
        <div class="quick">${DUR.map(d => `<button type="button" data-dur="${d}">${d} dias</button>`).join('')}</div>
      </label>
      <label class="field"><span>Última compra</span><input class="input" name="lastBought" type="date" value="${esc(it.lastBought || '')}" max="${todayKey()}"></label>
      <label class="field"><span>Observação <small>(opcional)</small></span><input class="input" name="note" value="${esc(it.note || '')}" maxlength="80" placeholder="Marca, tamanho…"></label>
      <div class="sheet-actions">
        <button class="btn btn-primary btn-block" type="submit">Salvar</button>
        ${id ? '<button class="btn btn-danger btn-block" type="button" data-del>Excluir produto</button>' : ''}
        <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
      </div>
    </form>`, s => {
    s.querySelector('[data-g=cat]').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.v;
      s.querySelectorAll('[data-g=cat] .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === cat));
    });
    s.querySelectorAll('[data-dur]').forEach(b => b.addEventListener('click', () => { s.querySelector('[name=lastsDays]').value = b.dataset.dur; }));
    const del = s.querySelector('[data-del]');
    del?.addEventListener('click', () => {
      if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Toque de novo para excluir'; return; }
      deleteShop(id); closeSheet(); toast('Produto excluído');
    });
    s.querySelector('#sf').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const name = String(f.get('name') || '').trim();
      if (!name) { toast('Dê um nome ao produto'); return; }
      saveShop({ ...(id ? { id } : {}), name, cat, lastsDays: Math.max(0, +f.get('lastsDays') || 0), lastBought: String(f.get('lastBought') || ''), note: String(f.get('note') || '').trim() });
      closeSheet(); toast(id ? 'Produto atualizado' : 'Produto adicionado');
    });
  });
}
