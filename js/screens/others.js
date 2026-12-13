// Treinos (semana editável), Refeições (prévia) e Evolução (últimos 7 dias).
// Estas telas ganham a versão completa nas etapas 3 e 4.
import { getState, getDay } from '../store.js';
import { todayKey, WEEKDAYS, WD3, WEEK_ORDER, fmtTime } from '../date.js';
import { esc, icon } from '../ui.js';
import { openHabitSheet } from './habit-sheet.js';

export function workouts(el) {
  const habits = getState().habits.filter(h => h.kind === 'workout');
  const todayDow = new Date().getDay();
  el.innerHTML = `
    <header class="top"><div><p class="eyebrow">Sua semana</p><h1>Treinos</h1></div></header>
    <section class="card" style="padding:0">
      <ul class="plan">
        ${WEEK_ORDER.map(d => {
          const list = habits.filter(h => h.days.includes(d));
          if (!list.length) return `<li class="${d === todayDow ? 'is-today' : ''}"><button type="button" disabled style="cursor:default">
            <span class="dw">${WD3[d]}</span><span class="t"><b>Descanso</b><small>Igreja, família e recuperação</small></span><span></span></button></li>`;
          return list.map(h => `<li class="${d === todayDow ? 'is-today' : ''}"><button type="button" data-h="${esc(h.id)}" aria-label="Editar ${esc(h.title)} de ${WEEKDAYS[d]}">
            <span class="dw">${WD3[d]}</span>
            <span class="t"><b>${esc(h.title)}</b><small>${esc(h.note || '')}${h.duration ? ' · ' + h.duration + ' min' : ''}</small></span>
            <span class="h${h.time ? '' : ' tbd'}">${h.time ? fmtTime(h.time) : 'a definir'}</span></button></li>`).join('');
        }).join('')}
      </ul>
    </section>
    <p class="muted small" style="margin:12px 6px 0">Toque em um treino para mudar horário ou dia.</p>

    <div class="section-title"><h2>Chegando na etapa 3</h2></div>
    <section class="card"><ul class="soon">
      <li>Ficha de exercícios A, B e C com séries e repetições</li>
      <li>Progressão por fase (adaptação → evolução)</li>
      <li>Histórico de treinos realizados</li>
    </ul></section>`;
  el.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => openHabitSheet(b.dataset.h)));
}

export function meals(el) {
  const day = getDay(todayKey());
  const list = day.items.filter(i => i.cat === 'alimentacao' && i.kind !== 'water');
  el.innerHTML = `
    <header class="top"><div><p class="eyebrow">Hoje</p><h1>Refeições</h1></div></header>
    <section class="card" style="padding:0">
      <ul class="next">${list.map(i => `
        <li><time>${i.time ? fmtTime(i.time) : '•'}</time>
          <div><div class="t">${esc(i.title)}${day.done[i.id] ? ' <span class="pill">feito</span>' : ''}</div>${i.note ? `<div class="c">${esc(i.note)}</div>` : ''}</div></li>`).join('')}
      </ul>
    </section>
    <div class="section-title"><h2>Chegando na etapa 3</h2></div>
    <section class="card"><ul class="soon">
      <li>Cardápio sugerido para cada refeição, com quantidades</li>
      <li>Opções que alternam ao longo da semana</li>
      <li>Marcar como feita direto daqui</li>
    </ul></section>`;
}

export function more(el) {
  const links = [
    ['treinos', 'bolt', 'Treinos', 'Semana de treinos e horários'],
    ['minha-rotina', 'pencil', 'Minha rotina', 'Montar e ajustar sua rotina'],
    ['dieta', 'bowl', 'Dieta', 'Plano alimentar e substituições'],
    ['corpo', 'body', 'Corpo e fotos', 'Peso, IMC, medidas e fotos'],
    ['ajustes', 'gear', 'Ajustes', 'Conta, água, backup'],
  ];
  el.innerHTML = `
    <header class="top"><div><p class="eyebrow">Tudo do app</p><h1>Mais</h1></div></header>
    <section class="card" style="padding:0"><ul class="menu-list">${links.map(([r, ic, t, d]) => `
      <li><a href="#${r}"><span class="cat-ic">${icon(ic)}</span><span style="flex:1"><b style="display:block">${t}</b><small class="muted">${d}</small></span>${icon('right').replace('<svg', '<svg class="chev2"')}</a></li>`).join('')}
    </ul></section>`;
}
