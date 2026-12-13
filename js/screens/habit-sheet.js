// Formulário para criar, editar e excluir um hábito (abre de baixo para cima)
import { CATEGORIES } from '../data/defaults.js';
import { getHabit, saveHabit, deleteHabit } from '../store.js';
import { WD3, WEEK_ORDER } from '../date.js';
import { esc, openSheet, closeSheet, toast } from '../ui.js';

export function openHabitSheet(id, presetCat, presetDays) {
  const h = id ? getHabit(id) : { title: '', note: '', cat: presetCat || 'manha', time: '', days: presetDays || [0, 1, 2, 3, 4, 5, 6] };
  if (!h) return;
  const isWater = h.kind === 'water';
  let cat = h.cat;
  let days = new Set(h.days);

  const html = `
    <h2 id="sheet-title">${id ? 'Editar hábito' : 'Novo hábito'}</h2>
    <form id="hf" novalidate>
      <label class="field"><span>Nome</span>
        <input class="input" name="title" value="${esc(h.title)}" maxlength="60" required ${id ? '' : 'autofocus'}>
      </label>
      <label class="field"><span>Detalhe <small>(opcional)</small></span>
        <input class="input" name="note" value="${esc(h.note || '')}" maxlength="80" placeholder="Ex.: limpeza e hidratante">
      </label>
      ${isWater ? '<p class="muted small" style="margin:-6px 0 16px">A meta de água é calculada pelo seu peso. Você pode mudar em Ajustes.</p>' : ''}
      <div class="field"><span>Categoria</span>
        <div class="chips" data-group="cat">
          ${CATEGORIES.map(c => `<button type="button" class="chip cat-chip" data-v="${c.id}" aria-pressed="${c.id === cat}">${c.name}</button>`).join('')}
        </div>
      </div>
      <label class="field"><span>Horário <small>(opcional)</small></span>
        <input class="input" name="time" type="time" value="${esc(h.time || '')}">
      </label>
      <div class="field"><span>Dias da semana</span>
        <div class="chips" data-group="days">
          ${WEEK_ORDER.map(d => `<button type="button" class="chip" data-v="${d}" aria-pressed="${days.has(d)}">${WD3[d]}</button>`).join('')}
        </div>
        <div class="quick">
          <button type="button" data-preset="0,1,2,3,4,5,6">Todos os dias</button>
          <button type="button" data-preset="1,2,3,4,5">Dias úteis</button>
          <button type="button" data-preset="0,6">Fim de semana</button>
        </div>
      </div>
      <div class="sheet-actions">
        <button class="btn btn-primary btn-block" type="submit">Salvar</button>
        ${id ? '<button class="btn btn-danger btn-block" type="button" data-del>Excluir hábito</button>' : ''}
        <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
      </div>
    </form>`;

  openSheet(html, s => {
    const paint = () => {
      s.querySelectorAll('[data-group=cat] .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cat));
      s.querySelectorAll('[data-group=days] .chip').forEach(b => b.setAttribute('aria-pressed', days.has(+b.dataset.v)));
    };
    s.querySelector('[data-group=cat]').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.v; paint();
    });
    s.querySelector('[data-group=days]').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      const d = +b.dataset.v; days.has(d) ? days.delete(d) : days.add(d); paint();
    });
    s.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      days = new Set(b.dataset.preset.split(',').map(Number)); paint();
    }));

    const del = s.querySelector('[data-del]');
    del?.addEventListener('click', () => {
      if (!del.classList.contains('armed')) {
        del.classList.add('armed'); del.textContent = 'Toque de novo para excluir';
        setTimeout(() => { del.classList.remove('armed'); del.textContent = 'Excluir hábito'; }, 3500);
        return;
      }
      deleteHabit(id); closeSheet(); toast('Hábito excluído');
    });

    s.querySelector('#hf').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const title = String(f.get('title') || '').trim();
      if (!title) { toast('Dê um nome ao hábito'); e.target.title.focus(); return; }
      if (!days.size) { toast('Escolha pelo menos um dia'); return; }
      const out = { title, note: String(f.get('note') || '').trim(), cat, time: String(f.get('time') || ''), days: [...days].sort() };
      if (id) out.id = id;
      saveHabit(out);
      closeSheet();
      toast(id ? 'Hábito atualizado' : 'Hábito criado');
    });
  });
}
