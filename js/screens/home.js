// Início / Painel: destaque do dia + blocos que você escolhe e arrasta
import {
  getState, getDay, progressOf, toggle, addWater, waterGoal, setDashboard,
  shopStatus, boughtShop, latestWeight, bmi, bodySorted, streak,
} from '../store.js';
import { CATEGORIES, QUOTES, WIDGETS } from '../data/defaults.js';
import { todayKey, fmtLong, fmtTime, nowHM, greeting, fmtMl, fmtNum, fmtShort, WD3, WEEK_ORDER, MONTHS } from '../date.js';
import { esc, icon, openSheet, closeSheet } from '../ui.js';
import { ring, glass, monthGrid, legend, lineChart } from '../components.js';
import { goToDay } from './routine.js';
import { openBodySheet } from './body.js';

let editing = false;
const catName = id => CATEGORIES.find(c => c.id === id)?.name || '';

/* ---------- Frase sobre o treino de hoje ---------- */
function todayLine(day) {
  const w = day.items.find(i => i.kind === 'workout');
  if (!w) return { html: 'Hoje é dia de <b>descanso</b>. O músculo cresce enquanto você recupera.', w: null };
  const done = !!day.done[w.id];
  if (done) return { html: `Treino de hoje feito: <b>${esc(w.title)}</b>. Que orgulho!`, w, done };
  if (!w.time) return { html: `Hoje você tem <b>${esc(w.title)}</b>. Defina o horário quando souber.`, w };
  if (w.time >= nowHM()) return { html: `Hoje você tem <b>${esc(w.title)}</b> às ${fmtTime(w.time)}.`, w };
  return { html: `Hoje você tinha <b>${esc(w.title)}</b> às ${fmtTime(w.time)}. Já foi?`, w };
}

function hero(day, p) {
  const state = getState();
  const t = todayLine(day);
  const s = streak();
  return `
  <section class="hero2${p.pct === 100 ? ' complete' : ''}" aria-label="Seu dia">
    <span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>
    <span class="spark" style="top:18px;right:${p.pct === 100 ? 46 : 38}%">${icon('sparkle')}</span>
    <span class="spark" style="bottom:22px;left:52%;animation-delay:1.2s">${icon('sparkle')}</span>
    <div>
      <p class="eyebrow">${esc(fmtLong(new Date()))}</p>
      <h1>${esc(greeting(state.profile.name))}</h1>
      <p class="today-line">${t.html}</p>
      <div class="hero-actions">
        ${t.w && !t.done ? `<button class="btn btn-primary" type="button" data-toggle="${esc(t.w.id)}">${icon('check', 2.4)} Treino feito</button>` : ''}
        <a class="btn btn-glass" href="#rotina">Ver rotina</a>
        ${s >= 2 ? `<span class="btn btn-glass" style="cursor:default">${s} dias bons seguidos</span>` : ''}
      </div>
    </div>
    <div class="hero-ring">
      ${ring(p.pct)}
      <div class="hero-ring-txt"><b>${p.pct === 100 ? 'Dia completo!' : p.pct >= 70 ? 'Dia bom garantido' : 'Progresso de hoje'}</b>
        <span>${p.done} de ${p.total} concluídos${p.pending ? ` · faltam ${p.pending}` : ''}</span></div>
    </div>
  </section>`;
}

/* ---------- Blocos ---------- */
const W = {
  agua(day) {
    const goal = waterGoal(), ml = day.waterMl || 0, pct = goal ? ml / goal * 100 : 0;
    const left = Math.max(0, goal - ml);
    return `
      <div class="w-title"><span class="ic">${icon('drop')}</span>Água</div>
      <div class="water2">
        ${glass(pct)}
        <div>
          <div class="water-num"><b>${fmtMl(ml)}</b> <span>de ${fmtMl(goal)}</span></div>
          <p class="water-left${left ? '' : ' ok'}">${left ? `Faltam ${fmtMl(left)}` : 'Meta do dia alcançada!'}</p>
          <div class="water-btns">
            <button type="button" data-water="200">+200</button>
            <button type="button" data-water="300">+300</button>
            <button type="button" data-water="500">+500</button>
            <button type="button" class="minus" data-water="-200" aria-label="Tirar 200 ml">−</button>
          </div>
        </div>
      </div>`;
  },
  checklist(day) {
    const p = progressOf(day);
    const pend = day.items.filter(i => !day.done[i.id] && i.kind !== 'water').slice(0, 5);
    return `
      <div class="w-title"><span class="ic">${icon('list')}</span>Checklist de hoje <span style="margin-left:auto;color:var(--ink)">${p.done}/${p.total}</span></div>
      ${pend.length ? `<ul class="mini-list">${pend.map(i => `
        <li><label class="row" data-row="${esc(i.id)}"><input type="checkbox" data-id="${esc(i.id)}">
          <span class="box">${icon('check')}</span><span class="txt"><b>${esc(i.title)}</b></span>${i.time ? `<time>${fmtTime(i.time)}</time>` : ''}</label></li>`).join('')}</ul>`
        : '<p class="muted" style="margin:0">Tudo marcado por hoje.</p>'}
      <p class="mini-foot"><a href="#rotina">Ver rotina completa</a></p>`;
  },
  proximos(day) {
    const now = nowHM();
    const pend = day.items.filter(i => !day.done[i.id] && i.kind !== 'water');
    let list = pend.filter(i => i.time && i.time >= now).slice(0, 4);
    if (!list.length) list = pend.filter(i => !i.time).slice(0, 4);
    return `
      <div class="w-title"><span class="ic">${icon('sun')}</span>Próximos</div>
      ${list.length ? `<ul class="next" style="padding:0">${list.map(i => `
        <li><time>${i.time ? fmtTime(i.time) : '•'}</time><div><div class="t">${esc(i.title)}</div><div class="c">${esc(catName(i.cat))}</div></div></li>`).join('')}</ul>`
        : '<p class="muted" style="margin:0">Nada pendente. Aproveite!</p>'}`;
  },
  calendario() {
    const d = new Date();
    return `
      <div class="w-title"><span class="ic">${icon('calendar')}</span>${MONTHS[d.getMonth()]} <a class="link" href="#calendario">Abrir</a></div>
      ${monthGrid(d.getFullYear(), d.getMonth(), { mini: true })}
      ${legend()}`;
  },
  compras() {
    const items = getState().shopping.map(it => ({ it, st: shopStatus(it) })).filter(x => x.st.s !== 'ok')
      .sort((a, b) => (a.st.s === 'buy' ? 0 : 1) - (b.st.s === 'buy' ? 0 : 1));
    return `
      <div class="w-title"><span class="ic">${icon('cart')}</span>Compras <a class="link" href="#compras">Lista</a></div>
      ${items.length ? `<div>${items.slice(0, 4).map(({ it, st }) => `
        <div class="shop-item ${st.s}" style="padding:10px 0">
          <div class="nm"><b>${esc(it.name)}</b><small>${st.s === 'buy' ? 'Repor agora' : `Acaba em ${st.left} ${st.left === 1 ? 'dia' : 'dias'}`}</small></div>
          <button class="act" type="button" data-bought="${esc(it.id)}">Comprei</button></div>`).join('')}</div>`
        : `<p class="muted" style="margin:0">${getState().shopping.length ? 'Nada para repor agora.' : 'Cadastre produtos e o app avisa quando repor.'}</p>`}`;
  },
  corpo() {
    const w = latestWeight(), b = bmi();
    const pts = bodySorted().filter(x => x.weight).slice(-8).map(x => ({ v: x.weight, label: fmtShort(x.date) }));
    return `
      <div class="w-title"><span class="ic">${icon('body')}</span>Corpo <button class="link" type="button" data-body>Registrar</button></div>
      ${w ? `<div class="bmi-val"><b style="font-size:30px">${fmtNum(w, 1)}</b><span class="muted">kg${b ? ` · IMC ${fmtNum(b.value, 1)}` : ''}</span></div>
        <div class="chart">${lineChart(pts)}</div>`
        : '<p class="muted" style="margin:0">Registre peso e medidas quando quiser. É opcional e só você vê.</p>'}`;
  },
  semana() {
    const habits = getState().habits.filter(h => h.kind === 'workout');
    const dow = new Date().getDay();
    return `
      <div class="w-title"><span class="ic">${icon('bolt')}</span>Semana de treinos <a class="link" href="#treinos">Editar</a></div>
      <ul class="next" style="padding:0">${WEEK_ORDER.map(d => {
        const h = habits.find(x => x.days.includes(d));
        return `<li style="padding:8px 0${d === dow ? ';font-weight:600' : ''}"><time style="color:${d === dow ? 'var(--pink)' : 'var(--ink-3)'}">${WD3[d]}</time>
          <div class="t">${h ? esc(h.title) : 'Descanso'}</div><span class="c" style="margin-left:auto">${h?.time ? fmtTime(h.time) : ''}</span></li>`;
      }).join('')}</ul>`;
  },
  frase() {
    const doy = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    return `
      <div class="w-title"><span class="ic">${icon('sparkle')}</span>Frase do dia</div>
      <p style="margin:auto 0;font-size:20px;font-weight:300;line-height:1.4">${esc(QUOTES[doy % QUOTES.length])}</p>`;
  },
};

/* ---------- Tela ---------- */
export function home(el) {
  const key = todayKey();
  const day = getDay(key);
  const p = progressOf(day);
  const list = getState().dashboard.filter(id => W[id]);
  const hidden = Object.keys(WIDGETS).filter(id => !list.includes(id));

  el.innerHTML = `
    ${hero(day, p)}
    <div class="dash-head">
      <h2>${editing ? 'Arraste os blocos para organizar' : 'Seu painel'}</h2>
      <button class="btn ${editing ? 'btn-primary' : 'btn-glass'}" type="button" data-edit style="min-height:40px;font-size:14px">
        ${editing ? icon('check', 2.4) + ' Pronto' : icon('grid') + ' Personalizar'}</button>
    </div>
    <div class="dash${editing ? ' editing' : ''}" id="dash">
      ${list.map((id, i) => `
        <section class="wg" data-w="${id}" ${editing ? 'draggable="true"' : ''} aria-label="${WIDGETS[id].name}">
          <div class="w-tools">
            <button type="button" data-mv="-1" data-id="${id}" aria-label="Mover ${WIDGETS[id].name} para antes" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
            <button type="button" data-mv="1" data-id="${id}" aria-label="Mover ${WIDGETS[id].name} para depois" ${i === list.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
            <button type="button" class="rm" data-rm="${id}" aria-label="Remover ${WIDGETS[id].name}">${icon('x')}</button>
          </div>
          ${W[id](day)}
        </section>`).join('')}
      ${editing && hidden.length ? `<button class="add-tile" type="button" data-add>+ Adicionar bloco</button>` : ''}
    </div>`;

  // Ações
  el.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => toggle(key, b.dataset.toggle)));
  el.querySelectorAll('[data-water]').forEach(b => b.addEventListener('click', () => addWater(key, +b.dataset.water)));
  el.querySelectorAll('input[data-id]').forEach(i => i.addEventListener('change', () => toggle(key, i.dataset.id)));
  el.querySelectorAll('[data-bought]').forEach(b => b.addEventListener('click', () => boughtShop(b.dataset.bought)));
  el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => goToDay(b.dataset.goto)));
  el.querySelector('[data-body]')?.addEventListener('click', () => openBodySheet());
  el.querySelector('[data-edit]').addEventListener('click', () => { editing = !editing; home(el); });

  if (!editing) return;
  const save = l => setDashboard(l);
  el.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', () => {
    const l = [...list], i = l.indexOf(b.dataset.id), j = i + +b.dataset.mv;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; save(l);
  }));
  el.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => save(list.filter(x => x !== b.dataset.rm))));
  el.querySelector('[data-add]')?.addEventListener('click', () => openSheet(`
    <h2 id="sheet-title">Adicionar bloco</h2>
    <div class="add-list">${hidden.map(id => `
      <button type="button" data-pick="${id}"><span class="cat-ic">${icon({ agua: 'drop', checklist: 'list', proximos: 'sun', calendario: 'calendar', compras: 'cart', corpo: 'body', semana: 'bolt', frase: 'sparkle' }[id])}</span>
        <span><b>${WIDGETS[id].name}</b><small>${WIDGETS[id].desc}</small></span></button>`).join('')}</div>
    <div class="sheet-actions"><button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button></div>`,
    s => s.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { closeSheet(); save([...list, b.dataset.pick]); }))));

  // Arrastar e soltar (computador)
  const dash = el.querySelector('#dash');
  let dragId = null;
  dash.querySelectorAll('.wg').forEach(w => {
    w.addEventListener('dragstart', e => { dragId = w.dataset.w; w.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    w.addEventListener('dragend', () => { w.classList.remove('dragging'); dash.querySelectorAll('.drop-before').forEach(x => x.classList.remove('drop-before')); });
    w.addEventListener('dragover', e => { e.preventDefault(); dash.querySelectorAll('.drop-before').forEach(x => x.classList.remove('drop-before')); if (w.dataset.w !== dragId) w.classList.add('drop-before'); });
    w.addEventListener('drop', e => {
      e.preventDefault();
      const target = w.dataset.w;
      if (!dragId || dragId === target) return;
      const l = list.filter(x => x !== dragId);
      l.splice(l.indexOf(target), 0, dragId);
      save(l);
    });
  });
}

export function resetHomeView() { editing = false; }
