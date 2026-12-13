// Tela Rotina: o checklist do dia, por categoria, com navegação pela semana
import { CATEGORIES } from '../data/defaults.js';
import { getState, getDay, progressOf, statusOf, toggle, addWater } from '../store.js';
import { todayKey, keyOf, fromKey, addDays, startOfWeek, fmtLong, fmtTime, fmtMl, WD1, daysLabel } from '../date.js';
import { esc, icon } from '../ui.js';
import { openHabitSheet } from './habit-sheet.js';

let selected = null;          // dia aberto (AAAA-MM-DD)
let editing = false;          // modo de edição de hábitos
const closed = new Set();     // categorias recolhidas
let popId = null;             // último item marcado (animação)

export function routine(el) {
  if (editing) return editView(el);
  const today = todayKey();
  const key = selected || today;
  const date = fromKey(key);
  const day = getDay(key);
  const p = progressOf(day);
  const locked = day.mode === 'future';

  const ws = startOfWeek(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i));

  const groups = CATEGORIES
    .map(c => ({ ...c, items: day.items.filter(i => i.cat === c.id) }))
    .filter(c => c.items.length);

  el.innerHTML = `
    <header class="top">
      <div>
        <p class="eyebrow">${esc(fmtLong(date))}</p>
        <h1>Rotina${key === today ? '' : ' <span class="soft">· ' + (day.mode === 'future' ? 'prévia' : 'histórico') + '</span>'}</h1>
      </div>
      <a class="btn btn-glass" href="#minha-rotina" style="min-height:44px;font-size:14px">${icon('pencil')} Minha rotina</a>
    </header>

    <nav class="week" aria-label="Escolher dia">
      <button class="arrow" type="button" data-shift="-7" aria-label="Semana anterior">${icon('left')}</button>
      ${week.map(d => {
        const k = keyOf(d);
        return `<button type="button" class="day-chip${k === key ? ' active' : ''}${k === today ? ' today' : ''}" data-day="${k}" aria-label="${esc(fmtLong(d))}" ${k === key ? 'aria-current="date"' : ''}>
          <span class="w">${WD1[d.getDay()]}</span><span class="n">${d.getDate()}</span><span class="dot ${statusOf(k)}"></span></button>`;
      }).join('')}
      <button class="arrow" type="button" data-shift="7" aria-label="Próxima semana">${icon('right')}</button>
    </nav>

    ${day.mode === 'empty' ? `
      <section class="card empty"><b>Sem registros neste dia</b>${key < getState().createdAt ? 'O app ainda não existia nessa data.' : 'O app não foi aberto nesse dia.'}</section>
      ${key !== today ? '<p style="text-align:center"><button class="link" type="button" data-day="' + today + '">Voltar para hoje</button></p>' : ''}
    ` : `
    <section class="progress" aria-label="Progresso do dia">
      <div class="meta"><span><b>${p.done}</b> de ${p.total} concluídos</span><b>${p.pct}%</b></div>
      <div class="bar-track"><div class="bar-fill" style="width:${p.pct}%"></div></div>
    </section>

    ${locked ? '<div class="banner">Prévia do dia. Você poderá marcar os itens quando ele chegar.</div>' : ''}
    ${day.mode === 'past' ? '<div class="banner">Esqueceu de marcar algo? Você ainda pode ajustar este dia.</div>' : ''}

    <div class="stack">
      ${groups.map(g => {
        const n = g.items.filter(i => day.done[i.id]).length;
        return `
        <section class="card cat${closed.has(g.id) ? ' closed' : ''}" data-cat="${g.id}">
          <button class="cat-head" type="button" data-fold="${g.id}" aria-expanded="${!closed.has(g.id)}">
            <span class="cat-ic">${icon(g.icon)}</span>
            <h2>${g.name}</h2>
            <span class="cat-count${n === g.items.length ? ' full' : ''}">${n}/${g.items.length}</span>
            <span class="chev">${icon('down')}</span>
          </button>
          <ul class="items">${g.items.map(i => row(i, day, locked)).join('')}</ul>
        </section>`;
      }).join('')}
    </div>
    `}`;

  // Eventos
  el.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { selected = b.dataset.day; routine(el); }));
  el.querySelectorAll('[data-shift]').forEach(b => b.addEventListener('click', () => {
    selected = keyOf(addDays(date, +b.dataset.shift)); routine(el);
  }));
  el.querySelectorAll('[data-fold]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.fold; closed.has(id) ? closed.delete(id) : closed.add(id);
    const sec = b.closest('.cat'); sec.classList.toggle('closed'); b.setAttribute('aria-expanded', !closed.has(id));
  }));
  el.querySelectorAll('input[data-id]').forEach(inp => inp.addEventListener('change', () => {
    popId = inp.dataset.id; toggle(key, inp.dataset.id);
  }));
  el.querySelectorAll('[data-water]').forEach(b => b.addEventListener('click', () => addWater(key, +b.dataset.water)));

  if (popId) { el.querySelector(`.row[data-row="${CSS.escape(popId)}"].done`)?.classList.add('pop'); popId = null; }
}

function row(i, day, locked) {
  const done = !!day.done[i.id];
  if (i.kind === 'water') {
    return `<li class="row water-row${done ? ' done' : ''}" data-row="${esc(i.id)}">
      <span class="box">${icon('check')}</span>
      <span class="txt"><b>${esc(i.title)}</b><small>${fmtMl(day.waterMl || 0)} de ${fmtMl(i.goal || 2000)}</small></span>
      ${locked ? '' : `<span class="mini-ctrl">
        <button type="button" data-water="-250" aria-label="Tirar 250 ml">−</button>
        <button type="button" class="add" data-water="250" aria-label="Adicionar 250 ml">+</button></span>`}
    </li>`;
  }
  const time = i.time ? fmtTime(i.time) : (i.kind === 'workout' ? 'a definir' : '');
  return `<li><label class="row${done ? ' done' : ''}${locked ? ' locked' : ''}" data-row="${esc(i.id)}">
    <input type="checkbox" data-id="${esc(i.id)}" ${done ? 'checked' : ''} ${locked ? 'disabled' : ''}>
    <span class="box">${icon('check')}</span>
    <span class="txt"><b>${esc(i.title)}</b>${i.note ? `<small>${esc(i.note)}</small>` : ''}</span>
    ${time ? `<time>${time}</time>` : ''}
  </label></li>`;
}

/* ---------- Modo edição ---------- */
function editView(el) {
  const habits = getState().habits;
  el.innerHTML = `
    <header class="top">
      <div>
        <p class="eyebrow">Toque em um hábito para editar</p>
        <h1>Editar hábitos</h1>
      </div>
      <button class="icon-btn" type="button" data-done aria-label="Concluir edição">${icon('check', 2.4)}</button>
    </header>
    <div class="stack">
      ${CATEGORIES.map(c => {
        const list = habits.filter(h => h.cat === c.id)
          .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
        return `<section class="card cat">
          <div class="cat-head" style="cursor:default"><span class="cat-ic">${icon(c.icon)}</span><h2>${c.name}</h2>
            <button class="link" type="button" data-add="${c.id}">+ Adicionar</button></div>
          <ul class="edit-list">${list.map(h => `
            <li><button class="edit-row" type="button" data-h="${esc(h.id)}">
              <span class="txt"><b>${esc(h.title)}</b><small>${esc(daysLabel(h.days))}${h.time ? ' · ' + fmtTime(h.time) : ''}</small></span>
              ${icon('right')}</button></li>`).join('') || '<li class="empty small">Nenhum hábito aqui.</li>'}
          </ul></section>`;
      }).join('')}
    </div>
    <button class="btn btn-primary fab" type="button" data-new>${icon('plus', 2.4)} Novo hábito</button>`;

  el.querySelector('[data-done]').addEventListener('click', () => { editing = false; routine(el); window.scrollTo(0, 0); });
  el.querySelector('[data-new]').addEventListener('click', () => openHabitSheet(null));
  el.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => openHabitSheet(null, b.dataset.add)));
  el.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => openHabitSheet(b.dataset.h)));
}

let pendingDay = null;
export function resetRoutineView() { editing = false; selected = pendingDay; pendingDay = null; }
export function goToDay(key) { pendingDay = key; if (location.hash === '#rotina') { selected = key; pendingDay = null; } location.hash = '#rotina'; }
