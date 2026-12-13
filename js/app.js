// Ponto de entrada: login, dados, navegação e redesenho da tela
import { load, subscribe, connect, disconnect } from './store.js';
import { todayKey } from './date.js';
import { hydrateIcons, closeSheet } from './ui.js';
import { home, resetHomeView } from './screens/home.js';
import { routine, resetRoutineView } from './screens/routine.js';
import { workouts, more } from './screens/others.js';
import { diet } from './screens/diet.js';
import { myRoutine } from './screens/myroutine.js';
import { calendar } from './screens/calendar.js';
import { shopping } from './screens/shopping.js';
import { body } from './screens/body.js';
import { settings, setAccount } from './screens/settings.js';

const ROUTES = {
  inicio: home, rotina: routine, calendario: calendar, compras: shopping, corpo: body,
  treinos: workouts, dieta: diet, refeicoes: diet, 'minha-rotina': myRoutine, mais: more, ajustes: settings,
};
const WIDE = new Set(['inicio', 'calendario', 'corpo']);
const view = document.getElementById('view');
let current = null;
let signedIn = false;
let pendingError = null;

// Login real só no endereço publicado. Em outros lugares (prévia), o app roda sem conta.
const LIVE = /(^|\.)github\.io$|\.web\.app$|\.firebaseapp\.com$/.test(location.hostname);

function route() { const r = location.hash.slice(1); return ROUTES[r] ? r : 'inicio'; }

function render() {
  if (!signedIn) return;
  const r = route();
  view.classList.toggle('narrow', !WIDE.has(r));
  ROUTES[r](view);
  const tab = r === 'corpo' ? 'calendario' : r === 'minha-rotina' ? 'rotina' : ['treinos', 'refeicoes', 'dieta', 'ajustes'].includes(r) ? 'mais' : r;
  document.querySelectorAll('.tabbar a').forEach(a => a.dataset.route === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.querySelectorAll('.sidebar a[data-route]').forEach(a => a.dataset.route === r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}

function go() {
  if (!signedIn) return;
  const r = route();
  if (r !== current) {
    closeSheet();
    if (r === 'rotina') resetRoutineView();
    if (r === 'inicio') resetHomeView();
    current = r; window.scrollTo(0, 0);
  }
  render();
}

function enter() {
  signedIn = true;
  document.body.classList.remove('locked');
  go();
}

load();
hydrateIcons();
subscribe(render);
window.addEventListener('hashchange', go);

if (LIVE) {
  const [{ db, onUser, logout }, { loginScreen }] = await Promise.all([import('./cloud.js'), import('./screens/login.js')]);
  onUser(async user => {
    if (!user) {
      signedIn = false; current = null; disconnect(); closeSheet();
      document.getElementById('who').textContent = 'Ajustes';
      loginScreen(view, pendingError); pendingError = null;
      return;
    }
    try { await connect(db, user.uid); }
    catch (e) { if (e.code === 'permission-denied') { pendingError = 'denied'; await logout(); return; } }
    setAccount({ email: user.email, logout });
    document.getElementById('who').textContent = user.email;
    enter();
  });
} else {
  const tag = document.createElement('div');
  tag.className = 'demo-tag'; tag.textContent = 'Prévia · dados só neste navegador';
  document.body.append(tag);
  enter();
}

// Se o app ficar aberto e virar o dia, atualiza ao voltar para ele
let lastDay = todayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayKey() !== lastDay) { lastDay = todayKey(); render(); }
});

if ('serviceWorker' in navigator && location.protocol === 'https:' && LIVE) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
