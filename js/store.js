// Camada de dados: tudo passa por aqui.
// Firestore: users/{uid}/meta/state · users/{uid}/days/{AAAA-MM-DD} · users/{uid}/photos/{id}
// Uma cópia local deixa o app abrir na hora e funcionar sem internet.
import { DEFAULT_HABITS, DEFAULT_DASHBOARD } from './data/defaults.js';
import { todayKey, fromKey, keyOf, addDays, diffDays } from './date.js';
import { doc, getDoc, setDoc, deleteDoc, collection, onSnapshot, writeBatch, getDocs } from './vendor/firebase.js';

const LOCAL_KEY = 'meu-painel-autocuidado';
const VERSION = 2;
let state;
let db = null, uid = null, unsubs = [];
const listeners = new Set();
let syncError = null;

const clone = o => JSON.parse(JSON.stringify(o));
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function seed() {
  return {
    version: VERSION,
    profile: { name: 'Gabyy', age: null, height: null },
    settings: { goodDay: 70, waterGoal: 0, dislikes: ['ovo', 'integral', 'mamão', 'melão'] },   // waterGoal 0 = automático pelo peso
    habits: clone(DEFAULT_HABITS),
    dashboard: [...DEFAULT_DASHBOARD],
    body: [],        // { id, date, weight, waist, hip, thigh, arm }
    shopping: [],    // { id, name, cat, lastsDays, lastBought, need, note }
    diet: null,      // plano alimentar (ver dieta abaixo)
    days: {},        // 'AAAA-MM-DD' → { items, done, waterMl }
    createdAt: todayKey(),
  };
}

// Ajusta dados de versões anteriores
function migrate(s) {
  s.profile ??= { name: '' };
  s.profile.age ??= null; s.profile.height ??= null;
  s.settings ??= {}; s.settings.goodDay ??= 70; s.settings.waterGoal ??= 0; s.settings.dislikes ??= ['ovo', 'integral', 'mamão', 'melão'];
  s.diet ??= null;
  s.habits ??= [];
  s.dashboard ??= [...DEFAULT_DASHBOARD];
  s.body ??= [];
  s.shopping ??= [];
  s.days ??= {};
  s.createdAt ??= todayKey();
  // v1 → v2: água em copos → mililitros
  Object.values(s.days).forEach(d => { if (d.waterMl == null) d.waterMl = (d.water || 0) * 250; delete d.water; });
  s.habits.forEach(h => { if (h.kind === 'water') { delete h.goal; if (h.note === 'Copos de 250 ml') h.note = ''; } });
  s.version = VERSION;
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    state = raw ? migrate(JSON.parse(raw)) : seed();
  } catch { state = seed(); }
  return state;
}

function persistLocal() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

const notify = () => listeners.forEach(f => f());

/* ---------- Nuvem ---------- */

const META_FIELDS = ['version', 'profile', 'settings', 'habits', 'dashboard', 'body', 'shopping', 'diet', 'createdAt'];
const metaOf = s => Object.fromEntries(META_FIELDS.map(k => [k, s[k]]));
const metaRef = () => doc(db, 'users', uid, 'meta', 'state');
const dayRef = k => doc(db, 'users', uid, 'days', k);
const photoRef = id => doc(db, 'users', uid, 'photos', id);

function onWriteError(e) {
  syncError = e?.code === 'permission-denied' ? 'denied' : 'error';
  console.warn('Falha ao sincronizar', e);
  notify();
}

function pushMeta() { if (uid) setDoc(metaRef(), metaOf(state)).catch(onWriteError); }
function pushDay(k) { if (uid && state.days[k]) setDoc(dayRef(k), state.days[k]).catch(onWriteError); }

// Liga o app à conta. Na primeira vez, leva para a nuvem o que já estava no aparelho.
export async function connect(firestore, userId) {
  disconnect();
  db = firestore; uid = userId; syncError = null;

  let snap;
  try { snap = await getDoc(metaRef()); }
  catch (e) { if (e.code === 'permission-denied') { syncError = 'denied'; throw e; } snap = null; }

  if (snap && !snap.exists()) {
    const batch = writeBatch(db);
    batch.set(metaRef(), metaOf(state));
    Object.entries(state.days).forEach(([k, d]) => batch.set(dayRef(k), d));
    await batch.commit();
  } else if (snap?.exists()) {
    Object.assign(state, migrate({ ...state, ...snap.data() }));
    persistLocal();
  }

  unsubs.push(onSnapshot(metaRef(), s => {
    if (!s.exists() || s.metadata.hasPendingWrites) return;
    Object.assign(state, migrate({ ...state, ...s.data() }));
    persistLocal(); notify();
  }, onWriteError));

  unsubs.push(onSnapshot(collection(db, 'users', uid, 'days'), s => {
    if (s.metadata.hasPendingWrites) return;
    let changed = false;
    s.docChanges().forEach(c => {
      if (c.type === 'removed') delete state.days[c.doc.id];
      else { const d = c.doc.data(); if (d.waterMl == null) d.waterMl = (d.water || 0) * 250; state.days[c.doc.id] = d; }
      changed = true;
    });
    if (changed) { persistLocal(); notify(); }
  }, onWriteError));
}

export function disconnect() { unsubs.forEach(u => u()); unsubs = []; uid = null; photoCache = null; }
export const getSyncError = () => syncError;
export const isCloud = () => !!uid;

/* ---------- Leitura ---------- */

export const getState = () => state;
export const subscribe = f => { listeners.add(f); return () => listeners.delete(f); };

const HAIR = ['hidratação', 'nutrição', 'hidratação', 'reconstrução', 'nutrição'];
function titleFor(h, date) {
  if (h.kind === 'hair') return `${h.title}: ${HAIR[Math.floor((date.getDate() - 1) / 7)]}`;
  return h.title;
}

// Ordena por horário; itens sem horário herdam o horário do item anterior
export function itemsFor(date) {
  const dow = date.getDay();
  let last = '00:00';
  const goal = waterGoal();
  return state.habits
    .filter(h => h.days.includes(dow))
    .map((h, n) => {
      if (h.time) last = h.time;
      return {
        id: h.id, cat: h.cat, title: titleFor(h, date), note: h.note || '',
        time: h.time || '', kind: h.kind || '', goal: h.kind === 'water' ? goal : 0, duration: h.duration || 0,
        _k: (h.time || last) + String(n).padStart(4, '0'),
      };
    })
    .sort((a, b) => a._k.localeCompare(b._k))
    .map(({ _k, ...i }) => i);
}

// Hoje: lista viva. Passado: cópia congelada. Futuro: só prévia.
export function getDay(key) {
  const today = todayKey();
  if (key === today) {
    const prev = state.days[key] || {};
    const day = { ...prev, items: itemsFor(fromKey(key)), done: prev.done || {}, waterMl: prev.waterMl || 0 };
    const w = day.items.find(i => i.kind === 'water');
    if (w) { if (day.waterMl >= w.goal) day.done[w.id] = true; else delete day.done[w.id]; }
    const changed = JSON.stringify(prev.items) !== JSON.stringify(day.items) || JSON.stringify(prev.done) !== JSON.stringify(day.done);
    state.days[key] = day;
    if (changed) { persistLocal(); pushDay(key); }
    return { ...day, key, mode: 'today' };
  }
  if (key < today) {
    const d = state.days[key];
    return d ? { ...d, waterMl: d.waterMl || 0, key, mode: 'past' } : { items: [], done: {}, waterMl: 0, key, mode: 'empty' };
  }
  return { items: itemsFor(fromKey(key)), done: {}, waterMl: 0, key, mode: 'future' };
}

export function progressOf(day) {
  const total = day.items.length;
  const done = day.items.filter(i => day.done[i.id]).length;
  return { total, done, pending: total - done, pct: total ? Math.round(done / total * 100) : 0 };
}

// Nível de cor do dia: 0 sem registro · 1 até 49% · 2 50–69% · 3 70–99% · 4 completo
export function levelOf(key) {
  const d = state.days[key];
  if (!d || !d.items?.length || key > todayKey()) return 0;
  const { pct } = progressOf(d);
  if (pct >= 100) return 4;
  if (pct >= state.settings.goodDay) return 3;
  if (pct >= 50) return 2;
  return pct > 0 ? 1 : 0;
}
export const pctOf = key => { const d = state.days[key]; return d?.items?.length ? progressOf(d).pct : null; };
export function statusOf(key) { const l = levelOf(key); return l >= 3 ? 'good' : l > 0 ? 'some' : ''; }

export function streak() {
  let n = 0, d = new Date();
  if (levelOf(keyOf(d)) < 3) d = addDays(d, -1);
  while (levelOf(keyOf(d)) >= 3) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- Checklist ---------- */

function saveDay(key) { persistLocal(); pushDay(key); notify(); }
function saveMeta() { persistLocal(); pushMeta(); notify(); }

export function toggle(key, id) {
  const day = state.days[key];
  if (!day) return;
  if (day.done[id]) delete day.done[id]; else day.done[id] = true;
  saveDay(key);
}

export function addWater(key, ml) {
  const day = state.days[key];
  if (!day) return;
  day.waterMl = Math.max(0, Math.min(8000, (day.waterMl || 0) + ml));
  const item = day.items.find(i => i.kind === 'water');
  if (item) { if (day.waterMl >= item.goal) day.done[item.id] = true; else delete day.done[item.id]; }
  saveDay(key);
}

/* ---------- Hábitos ---------- */

export const getHabit = id => state.habits.find(h => h.id === id);
export function saveHabit(h) {
  const i = state.habits.findIndex(x => x.id === h.id);
  if (i >= 0) state.habits[i] = { ...state.habits[i], ...h };
  else state.habits.push({ ...h, id: newId('h') });
  saveMeta();
}
export function deleteHabit(id) { state.habits = state.habits.filter(h => h.id !== id); saveMeta(); }

/* ---------- Perfil, corpo e água ---------- */

export function setProfile(p) { Object.assign(state.profile, p); saveMeta(); }
export function setSetting(k, v) { state.settings[k] = v; saveMeta(); }

export const bodySorted = () => [...state.body].sort((a, b) => a.date.localeCompare(b.date));
export const latestWeight = () => { const w = bodySorted().filter(b => b.weight); return w.length ? w[w.length - 1].weight : null; };

export function bmi() {
  const w = latestWeight(), h = state.profile.height;
  if (!w || !h) return null;
  const v = w / ((h / 100) ** 2);
  const band = v < 18.5 ? 'abaixo da faixa adequada' : v < 25 ? 'faixa adequada' : v < 30 ? 'acima da faixa adequada' : 'bem acima da faixa adequada';
  return { value: Math.round(v * 10) / 10, band };
}

export function autoWaterGoal() {
  const w = latestWeight();
  if (!w) return 2000;
  return Math.min(4000, Math.max(1500, Math.round(w * 35 / 50) * 50));
}
export const waterGoal = () => state?.settings.waterGoal || autoWaterGoal();

export function saveBody(entry) {
  const i = state.body.findIndex(b => b.id === entry.id);
  if (i >= 0) state.body[i] = entry; else state.body.push({ ...entry, id: newId('b') });
  saveMeta();
}
export function deleteBody(id) { state.body = state.body.filter(b => b.id !== id); saveMeta(); }

/* ---------- Painel ---------- */

export function setDashboard(list) { state.dashboard = list; saveMeta(); }

/* ---------- Compras ---------- */

export function shopStatus(it) {
  if (it.need) return { s: 'buy', left: null };
  if (!it.lastsDays || !it.lastBought) return { s: 'ok', left: null };
  const left = it.lastsDays - diffDays(it.lastBought, todayKey());
  if (left <= 0) return { s: 'buy', left };
  if (left <= 5) return { s: 'soon', left };
  return { s: 'ok', left };
}
export function saveShop(it) {
  const i = state.shopping.findIndex(x => x.id === it.id);
  if (i >= 0) state.shopping[i] = { ...state.shopping[i], ...it };
  else state.shopping.push({ need: false, note: '', ...it, id: newId('s') });
  saveMeta();
}
export function boughtShop(id) { const it = state.shopping.find(x => x.id === id); if (!it) return; it.lastBought = todayKey(); it.need = false; saveMeta(); }
export function needShop(id, v = true) { const it = state.shopping.find(x => x.id === id); if (!it) return; it.need = v; saveMeta(); }
export function deleteShop(id) { state.shopping = state.shopping.filter(x => x.id !== id); saveMeta(); }

/* ---------- Dieta ---------- */
// diet = { title, notes, source, meals:[{id,name,time}], days:{'0'..'6':{mealId:[texto]}},
//          subs:{mealId:[{main, alts:[]}]}, recipes:[{name, ingredients:[], steps}] }
export const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function setDiet(d) { state.diet = d; saveMeta(); }
export function updateDiet(fn) { if (!state.diet) return; fn(state.diet); saveMeta(); }

// O item do checklist que corresponde a uma refeição do plano (mesmo nome), se houver
function checklistItemFor(day, meal) {
  return day.items?.find(i => i.cat === 'alimentacao' && norm(i.title) === norm(meal.name));
}
export function mealDone(key, meal) {
  const d = state.days[key]; if (!d) return false;
  const it = checklistItemFor(d, meal);
  return it ? !!d.done[it.id] : !!d.mealsDone?.[meal.id];
}
export function toggleMeal(key, meal) {
  const d = state.days[key]; if (!d) return;
  const it = checklistItemFor(d, meal);
  if (it) { if (d.done[it.id]) delete d.done[it.id]; else d.done[it.id] = true; }
  else { d.mealsDone ??= {}; d.mealsDone[meal.id] = !d.mealsDone[meal.id]; }
  saveDay(key);
}
export function setSwap(key, mealId, idx, alt) {
  const d = state.days[key]; if (!d) return;
  d.swaps ??= {};
  const k = `${mealId}|${idx}`;
  if (alt) d.swaps[k] = alt; else delete d.swaps[k];
  saveDay(key);
}

// Coloca as refeições do plano no checklist (substitui os itens de refeição atuais)
export function syncMealsToRoutine() {
  const d = state.diet; if (!d) return;
  // Mantém os horários que você já tinha para a mesma refeição; só cria o que falta
  const names = new Set(d.meals.map(m => norm(m.name)));
  const keep = h => h.cat !== 'alimentacao' || h.kind === 'water' || /marmita|pre-treino/.test(norm(h.title)) || names.has(norm(h.title));
  state.habits = state.habits.filter(keep);
  d.meals.forEach(m => {
    const covered = new Set(state.habits.filter(h => h.cat === 'alimentacao' && norm(h.title) === norm(m.name)).flatMap(h => h.days));
    const missing = [0, 1, 2, 3, 4, 5, 6].filter(x => !covered.has(x));
    if (missing.length) state.habits.push({ id: newId('h'), cat: 'alimentacao', title: m.name, time: m.time || '', days: missing });
  });
  saveMeta();
}
export function replaceHabits(list) { state.habits = list.map(h => ({ ...h, id: h.id || newId('h') })); saveMeta(); }
export function addShopItems(items) {
  const have = new Set(state.shopping.map(i => norm(i.name)));
  items.forEach(it => { if (!have.has(norm(it.name))) { state.shopping.push({ need: true, note: '', lastBought: '', lastsDays: 7, cat: 'mercado', ...it, id: newId('s') }); have.add(norm(it.name)); } });
  saveMeta();
}

/* ---------- Fotos de evolução ---------- */
// Ficam no Firestore (comprimidas, ~200 KB cada). Sem login (modo prévia), só na memória.
let photoCache = null;
const memPhotos = [];

export async function listPhotos() {
  if (!uid) return [...memPhotos].sort((a, b) => b.date.localeCompare(a.date));
  if (!photoCache) {
    const s = await getDocs(collection(db, 'users', uid, 'photos'));
    photoCache = s.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  return [...photoCache].sort((a, b) => b.date.localeCompare(a.date));
}
export async function addPhoto(p) {
  const rec = { ...p, id: newId('p') };
  if (!uid) { memPhotos.push(rec); notify(); return; }
  const { id, ...data } = rec;
  await setDoc(photoRef(id), data);
  photoCache?.push(rec); notify();
}
export async function deletePhoto(id) {
  if (!uid) { const i = memPhotos.findIndex(p => p.id === id); if (i >= 0) memPhotos.splice(i, 1); notify(); return; }
  await deleteDoc(photoRef(id));
  photoCache = photoCache?.filter(p => p.id !== id) || null; notify();
}

/* ---------- Perfil e backup ---------- */

export function setName(name) { state.profile.name = name.trim(); saveMeta(); }
export const exportJSON = () => JSON.stringify(state, null, 2);

export async function importJSON(text) {
  const obj = JSON.parse(text);
  if (!obj || !Array.isArray(obj.habits) || typeof obj.days !== 'object') throw new Error('Arquivo inválido');
  state = migrate(obj);
  persistLocal();
  if (uid) {
    const ops = [[metaRef(), metaOf(state)], ...Object.keys(state.days).map(k => [dayRef(k), state.days[k]])];
    for (let i = 0; i < ops.length; i += 400) {
      const b = writeBatch(db);
      ops.slice(i, i + 400).forEach(([ref, data]) => b.set(ref, data));
      await b.commit();
    }
  }
  notify();
}

export async function resetAll() {
  const old = Object.keys(state.days);
  state = seed();
  persistLocal();
  if (uid) {
    const all = await getDocs(collection(db, 'users', uid, 'days')).catch(() => null);
    const ids = all ? all.docs.map(d => d.id) : old;
    await Promise.all(ids.map(k => deleteDoc(dayRef(k)).catch(() => {})));
    pushMeta();
  }
  notify();
}

export const storageOk = () => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch { return false; } };
