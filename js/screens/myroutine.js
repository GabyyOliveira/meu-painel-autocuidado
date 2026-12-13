// Minha rotina: você vê e edita a rotina de cada dia, ou pede para o app montar
import { getState, itemsFor, replaceHabits, setSetting } from '../store.js';
import { CATEGORIES } from '../data/defaults.js';
import { WD3, WEEKDAYS, WEEK_ORDER, fmtTime, addDays } from '../date.js';
import { esc, icon, openSheet, closeSheet, toast } from '../ui.js';
import { openHabitSheet } from './habit-sheet.js';
import { defaultConfig, generate, ACTIVITY_SUGGESTIONS, MORNING, CARE, NIGHT } from '../routine-builder.js';

let dow = null;
const catOf = id => CATEGORIES.find(c => c.id === id);
const dateFor = d => { const t = new Date(); return addDays(t, (d - t.getDay() + 7) % 7); };

function timeline(items) {
  return `<ol class="timeline">${items.map(i => `
    <li><button type="button" data-h="${esc(i.id)}">
      <time>${i.time ? fmtTime(i.time) : ''}</time><span class="dot dot-${i.cat}"></span>
      <span class="txt"><b>${esc(i.title)}</b><small>${esc(catOf(i.cat)?.name || '')}${i.note ? ' · ' + esc(i.note) : ''}</small></span>
    </button></li>`).join('')}</ol>`;
}

export function myRoutine(el) {
  dow ??= new Date().getDay();
  const items = itemsFor(dateFor(dow));
  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">A rotina é sua: ajuste o que quiser</p><h1>Minha rotina</h1></div>
    </header>
    <section class="hero2 build-card">
      <span class="blob b1"></span><span class="blob b2"></span>
      <div><b>Quer que o app monte para você?</b>
        <p class="muted small" style="margin:4px 0 0">Diga seus horários e atividades. Você revisa antes de aplicar.</p></div>
      <button class="btn btn-primary" type="button" data-build>${icon('sparkle')} Montar minha rotina</button>
    </section>

    <div class="chips day-chips" role="tablist" aria-label="Dia da semana" style="margin-bottom:14px">
      ${WEEK_ORDER.map(d => `<button type="button" class="chip" data-dow="${d}" aria-pressed="${d === dow}">${WD3[d]}</button>`).join('')}
    </div>
    <section class="card" style="padding:6px 8px">
      ${items.length ? timeline(items) : '<div class="empty"><b>Nada neste dia</b>Adicione o primeiro item.</div>'}
    </section>
    <p class="muted small" style="margin:12px 6px 0">Toque num item para mudar horário, dias ou excluir. Mudanças valem de hoje em diante; o histórico fica como estava.</p>
    <button class="btn btn-primary fab" type="button" data-add>${icon('plus', 2.4)} Adicionar a ${WEEKDAYS[dow].toLowerCase()}</button>`;

  el.querySelectorAll('[data-dow]').forEach(b => b.addEventListener('click', () => { dow = +b.dataset.dow; myRoutine(el); }));
  el.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => openHabitSheet(b.dataset.h)));
  el.querySelector('[data-add]').addEventListener('click', () => openHabitSheet(null, 'manha', [dow]));
  el.querySelector('[data-build]').addEventListener('click', () => wizard());
}

/* ---------- Assistente: o app monta a rotina ---------- */
function wizard() {
  const st = getState();
  const cfg = JSON.parse(JSON.stringify(st.settings.routineConfig || defaultConfig(st.habits)));
  let step = 0, previewDow = 1, preview = null;

  const chipsDays = (name, sel) => `<div class="chips" data-days="${name}">${WEEK_ORDER.map(d => `<button type="button" class="chip" data-v="${d}" aria-pressed="${sel.includes(d)}">${WD3[d]}</button>`).join('')}</div>`;
  const toggles = (name, list, sel) => `<div class="chips" data-tg="${name}">${list.map(([id, t]) => `<button type="button" class="chip cat-chip" data-v="${id}" aria-pressed="${sel.includes(id)}">${t}</button>`).join('')}</div>`;
  const daySelect = (name, v) => `<select class="input" data-sel="${name}"><option value="">Nenhum</option>${WEEK_ORDER.map(d => `<option value="${d}" ${+v === d && v !== '' && v != null ? 'selected' : ''}>${WEEKDAYS[d]}</option>`).join('')}</select>`;

  const steps = [
    () => `
      <p class="step">Passo 1 de 4</p><h2 id="sheet-title">Seu dia</h2>
      <div class="kv">
        <label class="field"><span>Acordar (dias de trabalho)</span><input class="input" type="time" data-f="wakeWeek" value="${cfg.wakeWeek}"></label>
        <label class="field"><span>Dormir (dias de trabalho)</span><input class="input" type="time" data-f="sleepWeek" value="${cfg.sleepWeek}"></label>
        <label class="field"><span>Acordar (folga)</span><input class="input" type="time" data-f="wakeWeekend" value="${cfg.wakeWeekend}"></label>
        <label class="field"><span>Dormir (folga)</span><input class="input" type="time" data-f="sleepWeekend" value="${cfg.sleepWeekend}"></label>
      </div>
      <div class="field"><span>Dias de trabalho</span>${chipsDays('workDays', cfg.workDays)}</div>
      <div class="kv">
        <label class="field"><span>Início do trabalho</span><input class="input" type="time" data-f="workStart" value="${cfg.workStart}"></label>
        <label class="field"><span>Fim do trabalho</span><input class="input" type="time" data-f="workEnd" value="${cfg.workEnd}"></label>
        <label class="field"><span>Almoço</span><input class="input" type="time" data-f="lunch" value="${cfg.lunch}"></label>
      </div>`,
    () => `
      <p class="step">Passo 2 de 4</p><h2 id="sheet-title">Atividades da semana</h2>
      <p class="muted small" style="margin:-6px 0 14px">Para cada atividade, escolha os dias e um horário fixo, ou deixe o app encaixar de manhã, à tarde ou à noite.</p>
      <div class="stack" style="gap:12px">${cfg.activities.map((a, i) => `
        <div class="act-card" data-act="${i}">
          <div class="kv" style="grid-template-columns:minmax(0,1fr) auto">
            <label class="field"><span>Atividade</span><input class="input" data-af="title" value="${esc(a.title)}" maxlength="40"></label>
            <button class="icon-btn" type="button" data-rmact="${i}" aria-label="Remover ${esc(a.title)}" style="align-self:end;margin-bottom:16px">${icon('x')}</button>
          </div>
          <div class="field"><span>Dias</span>${chipsDays('act' + i, a.days)}</div>
          <div class="field"><span>Horário</span>
            <div class="chips" data-mode="${i}">${[['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite'], ['fixo', 'Horário fixo']].map(([v, t]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${a.mode === v}">${t}</button>`).join('')}</div>
            ${a.mode === 'fixo' ? `<input class="input" type="time" data-af="time" value="${a.time || ''}" style="margin-top:8px">` : ''}
          </div>
          <label class="field" style="margin:0"><span>Duração (min)</span><input class="input" type="number" inputmode="numeric" min="10" max="240" step="5" data-af="duration" value="${a.duration || 60}"></label>
        </div>`).join('')}</div>
      <div class="sugg" style="margin-top:14px">${ACTIVITY_SUGGESTIONS.map(t => `<button type="button" data-newact="${esc(t)}">+ ${esc(t)}</button>`).join('')}<button type="button" data-newact="">+ Outra</button></div>`,
    () => `
      <p class="step">Passo 3 de 4</p><h2 id="sheet-title">Cuidados e refeições</h2>
      <div class="field"><span>Manhã</span>${toggles('morning', MORNING, cfg.morning)}</div>
      <div class="field"><span>Autocuidado</span>${toggles('care', CARE, cfg.care)}</div>
      <div class="field"><span>Noite</span>${toggles('night', NIGHT, cfg.night)}</div>
      <div class="kv">
        <label class="field"><span>Dia do cronograma capilar</span>${daySelect('hairDay', cfg.hairDay)}</label>
        <label class="field"><span>Dia da esfoliação</span>${daySelect('exfoliateDay', cfg.exfoliateDay)}</label>
      </div>
      ${st.diet ? `<p class="banner" style="margin:0">As refeições vêm do seu plano alimentar: ${st.diet.meals.map(m => esc(m.name)).join(', ')}.</p>`
        : `<label class="check-line"><input type="checkbox" data-ck="morningSnack" ${cfg.morningSnack ? 'checked' : ''}> <span>Incluir lanche da manhã</span></label>`}`,
    () => {
      preview = generate(cfg, st.diet?.meals);
      let lt = '00:00';
      const items = preview.filter(h => h.days.includes(previewDow))
        .map((h, n) => { if (h.time) lt = h.time; return { ...h, _k: (h.time || lt) + String(n).padStart(4, '0') }; })
        .sort((a, b) => a._k.localeCompare(b._k));
      return `
      <p class="step">Passo 4 de 4</p><h2 id="sheet-title">Sua rotina montada</h2>
      <p class="muted small" style="margin:-6px 0 12px">Confira dia a dia. Depois de aplicar, você ainda pode mudar qualquer item.</p>
      <div class="chips day-chips" style="margin-bottom:10px">${WEEK_ORDER.map(d => `<button type="button" class="chip" data-pdow="${d}" aria-pressed="${d === previewDow}">${WD3[d]}</button>`).join('')}</div>
      <div class="card" style="padding:4px 6px;box-shadow:none;background:var(--surface)">${timeline(items)}</div>
      <p class="small" style="color:#8A1F55;margin:12px 0 0">Aplicar substitui a sua rotina atual. Os dias já registrados no histórico não mudam.</p>`;
    },
  ];

  const render = () => openSheet(`
    ${steps[step]()}
    <div class="sheet-actions wiz">
      <button class="btn btn-primary btn-block" type="button" data-next>${step === 3 ? 'Aplicar esta rotina' : 'Continuar'}</button>
      ${step ? '<button class="btn btn-soft btn-block" type="button" data-back>Voltar</button>' : ''}
      <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
    </div>`, bind);

  function readInputs(s) {
    s.querySelectorAll('[data-f]').forEach(i => { if (i.value) cfg[i.dataset.f] = i.value; });
    s.querySelectorAll('[data-act]').forEach(c => {
      const a = cfg.activities[+c.dataset.act];
      c.querySelectorAll('[data-af]').forEach(i => { a[i.dataset.af] = i.dataset.af === 'duration' ? Math.max(10, +i.value || 60) : i.value.trim(); });
    });
    s.querySelectorAll('[data-sel]').forEach(i => { cfg[i.dataset.sel] = i.value === '' ? '' : +i.value; });
    s.querySelectorAll('[data-ck]').forEach(i => { cfg[i.dataset.ck] = i.checked; });
  }

  function bind(s) {
    s.querySelectorAll('[data-days]').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      const n = g.dataset.days, d = +b.dataset.v;
      const arr = n === 'workDays' ? cfg.workDays : cfg.activities[+n.slice(3)].days;
      const i = arr.indexOf(d); i >= 0 ? arr.splice(i, 1) : arr.push(d);
      b.setAttribute('aria-pressed', arr.includes(d));
    }));
    s.querySelectorAll('[data-tg]').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      const arr = cfg[g.dataset.tg], v = b.dataset.v, i = arr.indexOf(v);
      i >= 0 ? arr.splice(i, 1) : arr.push(v); b.setAttribute('aria-pressed', arr.includes(v));
    }));
    s.querySelectorAll('[data-mode]').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      readInputs(s); cfg.activities[+g.dataset.mode].mode = b.dataset.v; render();
    }));
    s.querySelectorAll('[data-rmact]').forEach(b => b.addEventListener('click', () => { readInputs(s); cfg.activities.splice(+b.dataset.rmact, 1); render(); }));
    s.querySelectorAll('[data-newact]').forEach(b => b.addEventListener('click', () => {
      readInputs(s); cfg.activities.push({ title: b.dataset.newact || 'Nova atividade', note: '', days: [], mode: 'noite', time: '', duration: 60 }); render();
    }));
    s.querySelectorAll('[data-pdow]').forEach(b => b.addEventListener('click', () => { previewDow = +b.dataset.pdow; render(); }));
    s.querySelector('[data-back]')?.addEventListener('click', () => { readInputs(s); step--; render(); });
    s.querySelector('[data-next]').addEventListener('click', () => {
      readInputs(s);
      if (step === 1 && cfg.activities.some(a => !a.days.length)) { toast('Escolha os dias de cada atividade'); return; }
      if (step < 3) { step++; render(); return; }
      setSetting('routineConfig', cfg);
      replaceHabits(preview);
      closeSheet(); toast('Rotina aplicada! Ajuste o que quiser.');
    });
  }
  render();
}
