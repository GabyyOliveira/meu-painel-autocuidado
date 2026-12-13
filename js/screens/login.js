// Tela de entrada: só a conta autorizada consegue ver e salvar dados
import { login } from '../cloud.js';
import { esc } from '../ui.js';

const MSG = {
  denied: 'Esta conta não tem acesso a este app. Entre com a conta autorizada.',
  'auth/popup-closed-by-user': 'A janela de login foi fechada antes de terminar.',
  'auth/network-request-failed': 'Sem internet. Conecte-se para entrar pela primeira vez.',
  'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.',
};

export function loginScreen(el, error) {
  document.body.classList.add('locked');
  el.innerHTML = `
    <section class="login">
      <img src="icons/icon-192.png" alt="" width="88" height="88">
      <h1>Meu Painel<br><span class="soft">de Autocuidado</span></h1>
      <p class="muted">Sua rotina, seus hábitos e sua evolução, um dia de cada vez.</p>
      ${error ? `<div class="banner" role="alert">${esc(MSG[error] || 'Não foi possível entrar. Tente de novo.')}</div>` : ''}
      <button class="btn btn-primary btn-block" type="button" id="google">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"/><path fill="#fff" opacity=".85" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#fff" opacity=".7" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6Z"/><path fill="#fff" opacity=".85" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6Z"/></svg>
        Entrar com Google
      </button>
      <p class="muted small">Acesso pessoal e privado.</p>
    </section>`;
  const b = el.querySelector('#google');
  b.addEventListener('click', async () => {
    b.disabled = true; b.lastChild.textContent = ' Entrando…';
    try { await login(); }
    catch (e) { loginScreen(el, e.code); }
  });
}
