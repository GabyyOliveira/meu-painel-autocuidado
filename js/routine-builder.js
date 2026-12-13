// Monta uma rotina semanal a partir das suas respostas.
// Tudo o que sai daqui vira hábitos comuns, que você edita depois em "Minha rotina".

const toMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const toHM = n => { n = Math.max(0, Math.min(23 * 60 + 59, Math.round(n / 5) * 5)); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };

export const ACTIVITY_SUGGESTIONS = ['Musculação', 'Muay Thai', 'Beach vôlei', 'Caminhada', 'Corrida', 'Pilates', 'Yoga', 'Natação', 'Dança'];

export const MORNING = [['oracoes', 'Orações'], ['banho', 'Banho'], ['higiene', 'Higiene pessoal'], ['skin-m', 'Skincare da manhã'], ['arrumar', 'Me arrumar para trabalhar']];
export const CARE = [['hidratacao', 'Hidratação corporal'], ['pausa', 'Pausas para água e alongar'], ['alongar', 'Alongamento nos dias sem treino'], ['skin-n', 'Skincare da noite']];
export const NIGHT = [['organizar', 'Organizar o ambiente'], ['preparar', 'Preparar o dia seguinte'], ['higiene-n', 'Higiene pessoal da noite']];

export function defaultConfig(habits = []) {
  const acts = habits.filter(h => h.kind === 'workout').map(h => ({
    title: h.title, note: h.note || '', days: [...h.days], mode: h.time ? 'fixo' : 'manha', time: h.time || '', duration: h.duration || 60,
  }));
  return {
    wakeWeek: '06:30', wakeWeekend: '08:00', sleepWeek: '22:30', sleepWeekend: '23:00',
    workDays: [1, 2, 3, 4, 5], workStart: '09:00', workEnd: '18:00', lunch: '12:00',
    activities: acts,
    morning: MORNING.map(m => m[0]), care: CARE.map(c => c[0]), night: NIGHT.map(n => n[0]),
    hairDay: 6, exfoliateDay: 6, morningSnack: false,
  };
}

export function generate(cfg, dietMeals = null) {
  const out = new Map();
  let last = '00:00', seq = 0;
  const add = (d, h) => {
    const k = [h.cat, h.title, h.time || '', h.note || '', h.kind || ''].join('|');
    if (h.time) last = h.time;
    if (!out.has(k)) out.set(k, { ...h, days: [], _k: (h.time || last) + String(seq++).padStart(4, '0') });
    out.get(k).days.push(d);
  };

  for (let d = 0; d < 7; d++) {
    last = '00:00';
    const work = cfg.workDays.includes(d);
    const W = toMin(work ? cfg.wakeWeek : cfg.wakeWeekend);
    const S = toMin(work ? cfg.sleepWeek : cfg.sleepWeekend);
    const start = toMin(cfg.workStart), end = toMin(cfg.workEnd);

    // Atividades do dia, com horário escolhido pelo app quando você não definiu
    const acts = cfg.activities.filter(a => a.days.includes(d)).map(a => {
      let t;
      if (a.mode === 'fixo' && a.time) t = toMin(a.time);
      else if (a.mode === 'manha') t = W + 30;
      else if (a.mode === 'tarde') t = work ? end + 30 : 15 * 60;
      else t = work ? Math.max(end + 60, 19 * 60) : 18 * 60;
      return { ...a, t, endT: t + (a.duration || 60) };
    }).sort((a, b) => a.t - b.t);
    const morningAct = acts.find(a => a.t < 11 * 60);
    if (morningAct && morningAct.t < W + 45) { morningAct.t = W + 45; morningAct.endT = morningAct.t + (morningAct.duration || 60); }
    const eveningAct = acts.find(a => a.t >= 16 * 60);

    add(d, { cat: 'manha', title: 'Acordar', time: toHM(W) });
    // Itens da manhã em sequência; em dia de treino cedo, banho e cuidados vêm depois do treino
    let mt = W + 5;
    const after = morningAct ? morningAct.endT + 5 : null;
    MORNING.forEach(([id, title]) => {
      if (!cfg.morning.includes(id)) return;
      if (id === 'arrumar') { if (work) add(d, { cat: 'manha', title, time: toHM(start - 15) }); return; }
      if (id === 'oracoes' || after == null) { add(d, { cat: 'manha', title, time: toHM(mt) }); mt += 10; }
      else add(d, { cat: 'manha', title, time: toHM(after + (id === 'banho' ? 0 : id === 'higiene' ? 10 : 15)) });
    });

    acts.forEach(a => add(d, { cat: 'treino', kind: 'workout', title: a.title, note: a.note || '', time: toHM(a.t), duration: a.duration || 60 }));
    if (!acts.length && cfg.care.includes('alongar')) add(d, { cat: 'treino', title: 'Alongamento ou mobilidade', note: '10 minutos', time: toHM(work ? end + 30 : 17 * 60) });

    // Refeições
    const names = dietMeals?.length ? dietMeals.map(m => m.name) : ['Café da manhã', ...(cfg.morningSnack ? ['Lanche da manhã'] : []), 'Almoço', 'Lanche da tarde', 'Jantar'];
    if (morningAct) add(d, { cat: 'alimentacao', title: 'Pré-treino leve', note: 'Uma fruta ou algo leve', time: toHM(morningAct.t - 45) });
    names.forEach(n => {
      const k = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      let t = null, note = '';
      if (/cafe|desjejum/.test(k)) { t = morningAct ? morningAct.endT + 20 : W + 45; if (morningAct) note = 'Depois do treino'; }
      else if (/lanche da manha|colacao/.test(k)) t = 10 * 60;
      else if (/almoco/.test(k)) t = toMin(cfg.lunch);
      else if (/lanche/.test(k)) { t = 16 * 60; if (eveningAct && eveningAct.t <= 20 * 60) { t = Math.min(t, eveningAct.t - 90); note = `Antes do ${eveningAct.title}`; } }
      else if (/jantar/.test(k)) { t = 19 * 60; if (eveningAct && eveningAct.endT > 18 * 60 + 30) { t = eveningAct.endT + 30; note = 'Depois do treino'; } t = Math.min(t, S - 90); }
      else if (/ceia/.test(k)) t = S - 60;
      const known = dietMeals?.find(m => m.name === n);
      if (t == null && known?.time) t = toMin(known.time);
      add(d, { cat: 'alimentacao', title: n, note, time: t != null ? toHM(t) : '' });
    });
    add(d, { cat: 'alimentacao', title: 'Água', kind: 'water' });

    // Autocuidado
    if (cfg.care.includes('pausa') && work) add(d, { cat: 'autocuidado', title: 'Pausa: água e alongar', time: toHM(Math.round((toMin(cfg.lunch) + end) / 2)) });
    if (cfg.hairDay != null && cfg.hairDay !== '' && d === +cfg.hairDay) add(d, { cat: 'autocuidado', kind: 'hair', title: 'Cronograma capilar', time: toHM(work ? end + 90 : W + 180) });
    if (cfg.exfoliateDay != null && cfg.exfoliateDay !== '' && d === +cfg.exfoliateDay) add(d, { cat: 'autocuidado', title: 'Esfoliação', note: 'Rosto e corpo', time: toHM(work ? end + 75 : W + 165) });

    // Noite, de trás para frente a partir da hora de dormir
    const nightIds = { organizar: 60, preparar: 50, 'higiene-n': 40 };
    NIGHT.forEach(([id, title]) => { if (cfg.night.includes(id)) add(d, { cat: 'noite', title, time: toHM(S - nightIds[id]) }); });
    if (cfg.care.includes('hidratacao')) add(d, { cat: 'autocuidado', title: 'Hidratação corporal', time: toHM(S - 30) });
    if (cfg.care.includes('skin-n')) add(d, { cat: 'noite', title: 'Skincare da noite', note: 'Limpeza e hidratante', time: toHM(S - 20) });
    add(d, { cat: 'noite', title: 'Dormir', time: toHM(S) });
  }

  return [...out.values()].sort((a, b) => a._k.localeCompare(b._k)).map(({ _k, ...h }, i) => ({ ...h, id: 'r' + i.toString(36) + Date.now().toString(36), days: h.days.sort() }));
}
