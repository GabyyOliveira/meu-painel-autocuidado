// Datas sempre no horário local (nunca toISOString, que usa UTC)
export const pad = n => String(n).padStart(2, '0');
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayKey = () => keyOf(new Date());
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7)); // semana começa na segunda
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const diffDays = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5); // b − a, em dias

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WD3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WD1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const MONTHS3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// ordem de exibição: segunda → domingo
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const fmtLong = d => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtShort = k => { const d = fromKey(k); return `${d.getDate()} ${MONTHS3[d.getMonth()]}`; };
export const fmtTime = t => t ? t.replace(':', 'h').replace(/h00$/, 'h') : '';

export function daysLabel(days) {
  const s = [...days].sort().join();
  if (s === '0,1,2,3,4,5,6') return 'Todos os dias';
  if (s === '1,2,3,4,5') return 'Dias úteis';
  if (s === '0,6') return 'Fim de semana';
  return WEEK_ORDER.filter(d => days.includes(d)).map(d => WD3[d]).join(', ');
}

export function greeting(name) {
  const h = new Date().getHours();
  const g = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return name ? `${g}, ${name}` : g;
}

export const fmtNum = (n, d = 0) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtMl = ml => ml >= 1000 ? `${fmtNum(ml / 1000, ml % 1000 ? 1 : 0)} L` : `${ml} ml`;
