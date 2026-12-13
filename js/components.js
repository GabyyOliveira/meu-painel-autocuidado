// Peças visuais reaproveitadas: anel, copo d'água animado, mês em cores, gráfico de linha
import { levelOf, pctOf } from './store.js';
import { keyOf, todayKey, WD1, fmtNum } from './date.js';

let uidc = 0;

export function ring(pct, label = 'do dia') {
  const r = 50, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, pct) / 100), id = 'rg' + (++uidc);
  return `
  <div class="ring" role="img" aria-label="${pct}% ${label}">
    <svg viewBox="0 0 120 120">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FF3C75"/><stop offset=".5" stop-color="#E94A9E"/><stop offset="1" stop-color="#B05CF0"/>
      </linearGradient></defs>
      <circle class="track" cx="60" cy="60" r="${r}" fill="none" stroke-width="12"/>
      <circle class="bar" cx="60" cy="60" r="${r}" fill="none" stroke="url(#${id})" stroke-width="12" stroke-linecap="round"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" ${pct ? '' : 'stroke-opacity="0"'}/>
    </svg>
    <div class="val"><b>${pct}%</b><span>${label}</span></div>
  </div>`;
}

// Copo com água em ondas: o nível sobe conforme o que você bebe
export function glass(pct) {
  const p = Math.max(0, Math.min(100, pct));
  const id = 'gl' + (++uidc);
  const y = 112 - (p / 100) * 100; // 12 (cheio) … 112 (vazio)
  const wave = (cls, op) => `<path class="wave ${cls}" fill="url(#${id}w)" opacity="${op}" d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 T150 6 V140 H0 Z"/>`;
  return `
  <svg class="glass" viewBox="0 0 84 118" role="img" aria-label="Copo ${Math.round(p)}% cheio">
    <defs>
      <clipPath id="${id}c"><path d="M8 6 H76 L68 108 Q67 114 61 114 H23 Q17 114 16 108 Z"/></clipPath>
      <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9DDFF"/><stop offset=".6" stop-color="#7FA6FF"/><stop offset="1" stop-color="#B08CFF"/></linearGradient>
    </defs>
    <path d="M8 6 H76 L68 108 Q67 114 61 114 H23 Q17 114 16 108 Z" fill="#fff" opacity=".85"/>
    <g clip-path="url(#${id}c)">
      <g class="level" style="transform:translateY(${y}px)">
        ${wave('w2', .9)}${wave('w1', 1)}
      </g>
      ${p > 8 ? `<circle class="bub" cx="30" cy="104" r="2.5" fill="#fff"/><circle class="bub" cx="48" cy="106" r="2" fill="#fff"/><circle class="bub" cx="58" cy="102" r="1.6" fill="#fff"/>` : ''}
    </g>
    <path d="M8 6 H76 L68 108 Q67 114 61 114 H23 Q17 114 16 108 Z" fill="none" stroke="#C9C2E8" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M17 16 L22 96" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  </svg>`;
}

// Mês em cores (segunda a domingo)
export function monthGrid(year, month, { mini = false, clickable = true, labels = true } = {}) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const today = todayKey();
  let cells = '';
  if (labels) cells += [1, 2, 3, 4, 5, 6, 0].map(d => `<span class="wd">${WD1[d]}</span>`).join('');
  for (let i = 0; i < lead; i++) cells += '<span class="c blank"></span>';
  for (let d = 1; d <= days; d++) {
    const k = keyOf(new Date(year, month, d));
    const future = k > today;
    const lv = levelOf(k), pct = pctOf(k);
    const tip = future ? '' : pct == null ? 'sem registro' : `${pct}% concluído`;
    const cls = `c ${future ? 'lvf' : 'lv' + lv}${k === today ? ' today' : ''}`;
    cells += clickable && !future
      ? `<button type="button" class="${cls}" data-goto="${k}" title="${d}: ${tip}" aria-label="Dia ${d}, ${tip}">${d}</button>`
      : `<span class="${cls}" title="${d}${tip ? ': ' + tip : ''}">${d}</span>`;
  }
  return `<div class="month${mini ? ' mini' : ''}">${cells}</div>`;
}

export const legend = () => `
  <div class="legend"><span>Menos</span><i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i><span>Tudo feito</span></div>`;

// Gráfico de linha simples (peso, medidas)
export function lineChart(points, unit = 'kg') {
  if (points.length < 2) return '<p class="muted small" style="margin:0">Registre pelo menos duas vezes para ver o gráfico.</p>';
  const W = 340, H = 150, P = 18;
  const vs = points.map(p => p.v);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (max - min < 1) { min -= 1; max += 1; }
  const x = i => P + (i / (points.length - 1)) * (W - P * 2);
  const y = v => H - P - ((v - min) / (max - min)) * (H - P * 2);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const area = `${d} L${x(points.length - 1).toFixed(1)} ${H - P} L${P} ${H - P} Z`;
  const last = points[points.length - 1];
  return `
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução de ${points[0].v} para ${last.v} ${unit}">
    <defs>
      <linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#B05CF0"/><stop offset="1" stop-color="#FF3C75"/></linearGradient>
      <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF3C75" stop-opacity=".22"/><stop offset="1" stop-color="#FF3C75" stop-opacity="0"/></linearGradient>
    </defs>
    <path class="ar" d="${area}"/>
    <path class="ln" d="${d}" vector-effect="non-scaling-stroke"/>
    ${points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" fill="#fff" stroke="#FF3C75" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}
    <text x="${P}" y="${H - 4}">${points[0].label}</text>
    <text x="${W - P}" y="${H - 4}" text-anchor="end">${last.label}</text>
    <text x="${x(points.length - 1) - 6}" y="${y(last.v) - 12}" text-anchor="end" style="font-weight:600;fill:#1C1E1F">${fmtNum(last.v, 1)} ${unit}</text>
  </svg>`;
}
