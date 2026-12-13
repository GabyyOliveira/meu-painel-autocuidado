// Ajustes: nome, backup (exportar/importar) e recomeçar
import { getState, setName, setSetting, autoWaterGoal, exportJSON, importJSON, resetAll, storageOk, getSyncError, isCloud } from '../store.js';
import { fmtMl } from '../date.js';
let account = { email: '', logout: null };
export function setAccount(a) { account = a; }
import { todayKey } from '../date.js';
import { esc, icon, toast } from '../ui.js';

export function settings(el) {
  const s = getState();
  const nDays = Object.keys(s.days).length;
  el.innerHTML = `
    <header class="top">
      <div><p class="eyebrow">Seu app</p><h1>Ajustes</h1></div>
      <a class="icon-btn" href="#inicio" aria-label="Voltar">${icon('back')}</a>
    </header>

    ${storageOk() ? '' : '<div class="banner">Este navegador não está deixando salvar dados. Abra o app fora do modo anônimo.</div>'}

    ${getSyncError() ? '<div class="banner">Não foi possível salvar na nuvem agora. Seus dados continuam neste aparelho e sobem quando a conexão voltar.</div>' : ''}

    <section class="card">
      <label class="field" style="margin:0"><span>Como quer ser chamada?</span>
        <input class="input" id="name" value="${esc(s.profile.name)}" maxlength="30" autocomplete="given-name">
      </label>
    </section>

    <div class="section-title"><h2>Água</h2></div>
    <section class="card">
      <label class="field" style="margin:0"><span>Meta diária <small>(ml)</small></span>
        <input class="input" id="wgoal" type="number" inputmode="numeric" step="50" min="0" max="6000" value="${s.settings.waterGoal || ''}" placeholder="Automática: ${fmtMl(autoWaterGoal())}">
        <small>Deixe vazio para calcular pelo seu peso (35 ml por kg).</small>
      </label>
    </section>

    <div class="section-title"><h2>Conta</h2></div>
    <section class="card">
      <p class="small" style="margin:0 0 4px"><b>${esc(account.email || 'Modo prévia (sem login)')}</b></p>
      <p class="muted small" style="margin:0 0 14px">Seus dados (${nDays} ${nDays === 1 ? 'dia registrado' : 'dias registrados'}) ${isCloud() ? 'ficam salvos na sua conta e aparecem em qualquer aparelho em que você entrar.' : 'ficam só neste navegador.'}</p>
      ${account.logout ? '<button class="btn btn-soft btn-block" type="button" id="out">Sair da conta</button>' : ''}
    </section>

    <div class="section-title"><h2>Backup</h2></div>
    <section class="card">
      <p class="muted small" style="margin:0 0 14px">Uma cópia extra, por segurança. Você pode restaurar quando quiser.</p>
      <div class="stack" style="gap:10px">
        <button class="btn btn-primary btn-block" type="button" id="dl">Baixar arquivo de backup</button>
        <button class="btn btn-soft btn-block" type="button" id="cp">Copiar backup</button>
        <label class="btn btn-soft btn-block" style="cursor:pointer">Importar arquivo
          <input type="file" id="file" accept="application/json,.json" hidden></label>
      </div>
      <details style="margin-top:14px">
        <summary class="small muted" style="cursor:pointer;padding:8px 0">Colar backup como texto</summary>
        <textarea class="input" id="paste" placeholder="Cole aqui o texto do backup"></textarea>
        <button class="btn btn-soft btn-block" type="button" id="imp" style="margin-top:10px">Importar texto</button>
      </details>
    </section>

    <div class="section-title"><h2>Recomeçar</h2></div>
    <section class="card">
      <p class="muted small" style="margin:0 0 14px">Apaga o histórico e volta a rotina para o modelo inicial. Faça um backup antes.</p>
      <button class="btn btn-danger btn-block" type="button" id="reset">Apagar tudo e recomeçar</button>
    </section>
    <p class="quote small">Meu Painel de Autocuidado · versão 0.5.1</p>`;

  const name = el.querySelector('#name');
  name.addEventListener('change', () => { setName(name.value); toast('Nome salvo'); });

  el.querySelector('#dl').addEventListener('click', () => {
    try {
      const blob = new Blob([exportJSON()], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `autocuidado-backup-${todayKey()}.json` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Backup baixado');
    } catch { toast('Não deu para baixar aqui. Use "Copiar backup".'); }
  });

  el.querySelector('#cp').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(exportJSON()); toast('Backup copiado'); }
    catch { toast('Não deu para copiar neste navegador'); }
  });

  el.querySelector('#out')?.addEventListener('click', () => account.logout());
  el.querySelector('#wgoal').addEventListener('change', e => { const v = Math.round((+e.target.value || 0) / 50) * 50; setSetting('waterGoal', v > 0 ? v : 0); toast('Meta de água salva'); });

  const doImport = async text => {
    try { await importJSON(text); toast('Backup importado'); }
    catch { toast('Esse arquivo não parece um backup do app'); }
  };
  el.querySelector('#file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (f) doImport(await f.text());
  });
  el.querySelector('#imp').addEventListener('click', () => doImport(el.querySelector('#paste').value));

  const reset = el.querySelector('#reset');
  reset.addEventListener('click', () => {
    if (!reset.classList.contains('armed')) {
      reset.classList.add('armed'); reset.textContent = 'Toque de novo para apagar tudo';
      setTimeout(() => { reset.classList.remove('armed'); reset.textContent = 'Apagar tudo e recomeçar'; }, 4000);
      return;
    }
    resetAll().then(() => toast('Tudo recomeçado'));
  });
}
