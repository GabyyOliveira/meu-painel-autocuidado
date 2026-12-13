// Evolução: calendário em cores pelo checklist, visão do mês e do ano, e números do mês
import { getState, levelOf, pctOf, streak, latestWeight, bmi } from '../store.js';
import { keyOf, todayKey, MONTHS, fmtNum } from '../date.js';
import { icon } from '../ui.js';
import { monthGrid, legend } from '../components.js';
import { goToDay } from './routine.js';

let view = 'mes';
let cursor = null; // { y, m }

function monthStats(y, m) {
  const s = getState();
  const today = todayKey();
  const n = new Date(y, m + 1, 0).getDate();
  let reg = 0, sum = 0, full = 0, good = 0, wDone = 0, wPlan = 0;
  for (let d = 1; d <= n; d++) {
    const k = keyOf(new Date(y, m, d));
    if (k > today) break;
    const p = pctOf(k);
    if (p != null) { reg++; sum += p; if (p === 100) full++; }
    if (levelOf(k) >= 3) good++;
    const day = s.days[k];
    day?.items?.filter(i => i.kind === 'workout').forEach(i => { wPlan++; if (day.done[i.id]) wDone++; });
  }
  return { avg: reg ? Math.round(sum / reg) : 0, full, good, wDone, wPlan };
}

export function calendar(el) {
  const now = new Date();
  cursor ??= { y: now.getFullYear(), m: now.getMonth() };
  const { y, m } = cursor;
  const st = monthStats(y, m);
  const w = latestWeight(), b = bmi();

  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">Sua evolução</p><h1>Calendário</h1></div>
      <div class="seg" role="group" aria-label="Visão">
        <button type="button" data-v="mes" aria-pressed="${view === 'mes'}">Mês</button>
        <button type="button" data-v="ano" aria-pressed="${view === 'ano'}">Ano</button>
      </div>
    </header>

    <div class="cal-wrap">
      <section class="card">
        <div class="cal-nav">
          <button class="icon-btn" type="button" data-shift="-1" aria-label="${view === 'mes' ? 'Mês' : 'Ano'} anterior">${icon('left')}</button>
          <h2>${view === 'mes' ? `${MONTHS[m]} ${y}` : y}</h2>
          <button class="icon-btn" type="button" data-shift="1" aria-label="Próximo ${view === 'mes' ? 'mês' : 'ano'}">${icon('right')}</button>
        </div>
        ${view === 'mes' ? monthGrid(y, m) : `<div class="year">${MONTHS.map((name, i) => `
          <div><h3>${name}</h3>${monthGrid(y, i, { labels: false })}</div>`).join('')}</div>`}
        <div style="margin-top:16px">${legend()}</div>
        <p class="muted small" style="margin:10px 0 0">Toque em um dia para ver o checklist dele.</p>
      </section>

      <div class="stack">
        <div class="stats">
          <div class="stat-card hl"><b>${streak()}</b><span>dias bons seguidos</span></div>
          <div class="stat-card"><b>${st.good}</b><span>dias bons no mês</span></div>
          <div class="stat-card"><b>${st.full}</b><span>dias completos</span></div>
          <div class="stat-card"><b>${st.avg}%</b><span>média do mês</span></div>
        </div>
        <section class="card">
          <div class="w-title" style="margin-bottom:8px"><span class="ic">${icon('bolt')}</span>Treinos em ${MONTHS[m].toLowerCase()}</div>
          <div class="progress" style="margin:0">
            <div class="meta"><span><b>${st.wDone}</b> de ${st.wPlan} treinos feitos</span><b>${st.wPlan ? Math.round(st.wDone / st.wPlan * 100) : 0}%</b></div>
            <div class="bar-track" style="background:var(--lv0)"><div class="bar-fill" style="width:${st.wPlan ? st.wDone / st.wPlan * 100 : 0}%"></div></div>
          </div>
        </section>
        <a class="card" href="#corpo">
          <div class="w-title"><span class="ic">${icon('body')}</span>Corpo e fotos <span style="margin-left:auto">${icon('right')}</span></div>
          <p class="muted" style="margin:8px 0 0">${w ? `${fmtNum(w, 1)} kg${b ? ` · IMC ${fmtNum(b.value, 1)}` : ''}` : 'Peso, medidas e fotos de evolução'}</p>
        </a>
      </div>
    </div>`;

  el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { view = b.dataset.v; calendar(el); }));
  el.querySelectorAll('[data-shift]').forEach(b => b.addEventListener('click', () => {
    const d = +b.dataset.shift;
    if (view === 'ano') cursor = { y: y + d, m };
    else { const nd = new Date(y, m + d, 1); cursor = { y: nd.getFullYear(), m: nd.getMonth() }; }
    calendar(el);
  }));
  el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => goToDay(b.dataset.goto)));
}
