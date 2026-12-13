// Corpo e fotos: idade, altura, peso, IMC, medidas e fotos de evolução (tudo opcional e privado)
import { getState, setProfile, saveBody, deleteBody, bodySorted, latestWeight, bmi, listPhotos, addPhoto, deletePhoto, isCloud } from '../store.js';
import { todayKey, fmtShort, fmtNum } from '../date.js';
import { esc, icon, openSheet, closeSheet, toast } from '../ui.js';
import { lineChart } from '../components.js';

const MEAS = [['weight', 'Peso', 'kg'], ['waist', 'Cintura', 'cm'], ['hip', 'Quadril', 'cm'], ['thigh', 'Coxa', 'cm'], ['arm', 'Braço', 'cm']];
let metric = 'weight';
let photos = null;

export function body(el) {
  const s = getState();
  const b = bmi(), w = latestWeight();
  const hist = bodySorted();
  const pts = hist.filter(x => x[metric]).map(x => ({ v: x[metric], label: fmtShort(x.date) }));
  const unit = MEAS.find(m => m[0] === metric)[2];
  // IMC: posição na barra (escala de 15 a 35)
  const pos = b ? Math.max(0, Math.min(100, (b.value - 15) / 20 * 100)) : 0;

  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">Opcional e privado</p><h1>Corpo e fotos</h1></div>
      <button class="btn btn-primary" type="button" data-new style="min-height:44px">${icon('plus', 2.4)} Registrar</button>
    </header>

    <div class="body-wrap">
      <div class="stack">
        <section class="card">
          <div class="w-title" ><span class="ic">${icon('body')}</span>Meus dados</div>
          <div class="kv">
            <label class="field"><span>Idade</span><input class="input" id="age" type="number" inputmode="numeric" min="10" max="100" value="${s.profile.age ?? ''}" placeholder="anos"></label>
            <label class="field"><span>Altura</span><input class="input" id="height" type="number" inputmode="numeric" min="100" max="230" value="${s.profile.height ?? ''}" placeholder="cm"></label>
          </div>
        </section>

        <section class="card bmi">
          <div class="w-title"><span class="ic">${icon('scale')}</span>IMC</div>
          ${b ? `
            <div class="bmi-val"><b>${fmtNum(b.value, 1)}</b><span class="muted">${b.band}</span></div>
            <div class="bmi-bar"><i style="left:${pos}%"></i></div>
            <div class="bmi-scale"><span>15</span><span>18,5</span><span>25</span><span>30</span><span>35</span></div>
            <p class="muted small" style="margin:4px 0 0">O IMC não diferencia músculo de gordura. Como você está ganhando massa nas pernas e glúteos, olhe junto com as medidas e as fotos.</p>`
          : `<p class="muted" style="margin:0">${s.profile.height ? 'Registre seu peso' : w ? 'Preencha sua altura' : 'Preencha sua altura e registre seu peso'} para calcular.</p>`}
        </section>

        <section class="card">
          <div class="w-title"><span class="ic">${icon('chart')}</span>Evolução</div>
          <div class="chips" style="margin-bottom:12px">${MEAS.map(m => `<button type="button" class="chip" data-m="${m[0]}" aria-pressed="${m[0] === metric}">${m[1]}</button>`).join('')}</div>
          <div class="chart">${pts.length ? lineChart(pts, unit) : '<p class="muted small" style="margin:0">Nenhum registro ainda.</p>'}</div>
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="w-title"><span class="ic">${icon('camera')}</span>Fotos de evolução</div>
          <div class="photos" id="photos"><p class="muted small">Carregando…</p></div>
          <p class="privacy">${icon('heart')}<span>${isCloud() ? 'Só a sua conta vê estas fotos.' : 'Na prévia, as fotos ficam só até fechar a página.'} Dica: mesmo lugar, mesma luz e mesma pose.</span></p>
        </section>

        <section class="card">
          <div class="w-title"><span class="ic">${icon('list')}</span>Histórico</div>
          ${hist.length ? `<ul class="hist">${[...hist].reverse().slice(0, 12).map(h => `
            <li><button type="button" data-edit="${esc(h.id)}"><span>${fmtShort(h.date)}</span>
              <small>${MEAS.filter(m => h[m[0]]).map(m => `${m[1]} ${fmtNum(h[m[0]], 1)} ${m[2]}`).join(' · ')}</small></button></li>`).join('')}</ul>`
          : '<p class="muted small" style="margin:8px 0 0">Seus registros aparecem aqui.</p>'}
        </section>
      </div>
    </div>`;

  const save = (k, v) => { const n = +v; setProfile({ [k]: n > 0 ? n : null }); };
  el.querySelector('#age').addEventListener('change', e => save('age', e.target.value));
  el.querySelector('#height').addEventListener('change', e => save('height', e.target.value));
  el.querySelector('[data-new]').addEventListener('click', () => openBodySheet());
  el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openBodySheet(b.dataset.edit)));
  el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { metric = b.dataset.m; body(el); }));
  renderPhotos(el);
}

async function renderPhotos(el) {
  const box = el.querySelector('#photos');
  try { photos = await listPhotos(); }
  catch { box.innerHTML = '<p class="muted small">Não foi possível carregar as fotos agora.</p>'; return; }
  if (!el.contains(box)) return;
  if (!photos.length) {
    box.outerHTML = `<label class="photo-empty" id="photos"><span class="ring-ic">${icon('camera')}</span>
      <span><b>Sua primeira foto</b><small>Tire agora ou escolha da galeria. Ela serve de ponto de partida.</small></span>
      <input type="file" accept="image/*" hidden id="pf"></label>`;
  } else box.innerHTML = `
    <label class="photo-add"><span class="ring-ic">${icon('plus', 2.4)}</span>Nova foto<input type="file" accept="image/*" hidden id="pf"></label>
    ${photos.map(p => `<button type="button" data-ph="${esc(p.id)}" aria-label="Foto de ${fmtShort(p.date)}"><img src="${esc(p.data)}" alt=""><span>${fmtShort(p.date)}</span></button>`).join('')}`;
  const root = el.querySelector('#photos');
  root.querySelector('#pf').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    toast('Preparando a foto…');
    try {
      const data = await compress(f);
      await addPhoto({ data, date: todayKey(), note: '' });
      toast('Foto salva');
    } catch { toast('Não foi possível salvar esta foto'); }
  });
  root.querySelectorAll('[data-ph]').forEach(b => b.addEventListener('click', () => {
    const p = photos.find(x => x.id === b.dataset.ph);
    openSheet(`
      <h2 id="sheet-title">${fmtShort(p.date)}</h2>
      <div class="viewer"><img src="${esc(p.data)}" alt="Foto de evolução"></div>
      <div class="sheet-actions">
        <button class="btn btn-danger btn-block" type="button" data-del>Excluir foto</button>
        <button class="btn btn-ghost btn-block" type="button" data-close>Fechar</button>
      </div>`, s => {
      const del = s.querySelector('[data-del]');
      del.addEventListener('click', async () => {
        if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Toque de novo para excluir'; return; }
        await deletePhoto(p.id); closeSheet(); toast('Foto excluída');
      });
    });
  }));
}

// Reduz a foto (lado maior 1080 px, JPEG) para caber no plano gratuito
async function compress(file) {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file);
  });
  const max = 1080, r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  let q = .78, out = c.toDataURL('image/jpeg', q);
  while (out.length > 700000 && q > .4) { q -= .08; out = c.toDataURL('image/jpeg', q); }
  return out;
}

export function openBodySheet(id) {
  const h = id ? getState().body.find(x => x.id === id) : { date: todayKey() };
  if (!h) return;
  openSheet(`
    <h2 id="sheet-title">${id ? 'Editar registro' : 'Novo registro'}</h2>
    <form id="bf" novalidate>
      <label class="field"><span>Data</span><input class="input" type="date" name="date" value="${esc(h.date)}" max="${todayKey()}"></label>
      <div class="kv">${MEAS.map(m => `
        <label class="field"><span>${m[1]} <small>(${m[2]})</small></span>
          <input class="input" name="${m[0]}" type="number" inputmode="decimal" step="0.1" min="0" value="${h[m[0]] ?? ''}"></label>`).join('')}</div>
      <p class="muted small" style="margin:0">Preencha só o que quiser. Tudo é opcional.</p>
      <div class="sheet-actions">
        <button class="btn btn-primary btn-block" type="submit">Salvar</button>
        ${id ? '<button class="btn btn-danger btn-block" type="button" data-del>Excluir registro</button>' : ''}
        <button class="btn btn-ghost btn-block" type="button" data-close>Cancelar</button>
      </div>
    </form>`, s => {
    const del = s.querySelector('[data-del]');
    del?.addEventListener('click', () => {
      if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Toque de novo para excluir'; return; }
      deleteBody(id); closeSheet(); toast('Registro excluído');
    });
    s.querySelector('#bf').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const entry = { date: String(f.get('date') || todayKey()) };
      if (id) entry.id = id;
      let any = false;
      MEAS.forEach(([k]) => { const v = parseFloat(String(f.get(k)).replace(',', '.')); if (v > 0) { entry[k] = Math.round(v * 10) / 10; any = true; } });
      if (!any) { toast('Preencha pelo menos um valor'); return; }
      saveBody(entry); closeSheet(); toast('Registro salvo');
    });
  });
}
