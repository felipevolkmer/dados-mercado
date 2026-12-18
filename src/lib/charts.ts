// Gráficos do relatório gerados como SVG (texto). O mesmo SVG é exibido no app
// (react-native-svg / SvgXml) e embutido no PDF.
import { MS, ReportState, calc, nf, pcs, sg, ord, N } from './model';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const FONT = 'font-family="Inter, Arial, sans-serif"';
const T = (x: number, y: number, s: string | number, o = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${o}>${s}</text>`;
const svg = (W: number, H: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" ${FONT}>${body}</svg>`;

function axisY(lo: number, hi: number, step: number, y: (v: number) => number, fmt: (v: number) => string, W: number, l: number) {
  let o = '';
  for (let v = lo; v <= hi + 1e-9; v += step) {
    const yy = y(v);
    o += `<line x1="${l}" x2="${W - 8}" y1="${yy}" y2="${yy}" stroke="#eceff2"/>` + T(l - 6, yy + 4, fmt(v), 'text-anchor="end" font-size="10.5" fill="#8a96a3"');
  }
  return o;
}

export function chRec(S: ReportState) {
  const r = S.cfg.ref, W = 720, H = 290, l = 62, t = 20, b = 26, pw = W - l - 8, ph = H - t - b, C = calc(S);
  const vs: N[] = [];
  for (let i = 0; i < r; i++) vs.push(S.rec.orc[i], C.val[i]);
  const f = vs.filter((v): v is number => v != null);
  if (!f.length) return '';
  const lo = Math.floor((Math.min(...f) * 0.96) / 50) * 50, hi = Math.ceil((Math.max(...f) * 1.02) / 50) * 50;
  const y = (v: number) => t + ph - ((v - lo) / (hi - lo)) * ph, gw = pw / r, bw = Math.min(36, gw * 0.34);
  let o = axisY(lo, hi, 50, y, v => 'R$ ' + nf(v / 1000, 2) + ' bi', W, l);
  for (let i = 0; i < r; i++) {
    const cx = l + gw * i + gw / 2;
    ([[S.rec.orc[i], '#24476b', -1], [C.val[i], '#e58a35', 0]] as [N, string, number][]).forEach(([v, c, s]) => {
      if (v == null) return;
      const x = cx + s * bw;
      o += `<rect x="${x}" y="${y(v)}" width="${bw}" height="${t + ph - y(v)}" fill="${c}"/>` + T(x + bw / 2, y(v) - 5, nf(v / 1000, 2), 'text-anchor="middle" font-size="10.5" font-weight="700" fill="#24303d"');
    });
    o += T(cx, H - 8, MS[i], 'text-anchor="middle" font-size="11.5" fill="#3b4652"');
  }
  return svg(W, H, o);
}

/** Painel: os dois gráficos mensais (receita e clima) com a mesma largura e os meses na mesma posição. */
interface Tam { W: number; H: number }
/** Desvio da receita por mês. Com "painel", mostra os 12 meses nas mesmas colunas do gráfico de clima. */
export function chDev(S: ReportState, painel?: Tam) {
  const r = S.cfg.ref, n = painel ? 12 : r, W = painel?.W ?? 720, H = painel?.H ?? 320, l = painel ? 52 : 40, t = 34, b = 26, pw = W - l - (painel ? 14 : 8), ph = H - t - b, C = calc(S), d = C.dev.slice(0, r);
  const mx = Math.max(10, ...d.map(v => Math.abs(v || 0)));
  const stp = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(s => (mx * 1.3) / s <= 4) || 1000, lim = Math.ceil((mx * 1.3) / stp) * stp;
  const y = (v: number) => t + ph / 2 - (v / lim) * (ph / 2), gw = pw / n, bw = Math.min(48, gw * 0.58);
  let o = axisY(-lim, lim, stp, y, v => nf(v, 0), W, l);
  o += `<line x1="${l}" x2="${W - 8}" y1="${y(0)}" y2="${y(0)}" stroke="#7d8790" stroke-width="1.3"/>`;
  for (let i = r; i < n; i++) o += T(l + gw * i + gw / 2, H - 8, MS[i], 'text-anchor="middle" font-size="11.5" fill="#3b4652"');
  d.forEach((v, i) => {
    const cx = l + gw * i + gw / 2;
    o += T(cx, H - 8, MS[i], 'text-anchor="middle" font-size="11.5" fill="#3b4652"');
    if (v == null) return;
    const pos = v >= 0, c = pos ? '#169c89' : '#d65a5a', orc = S.rec.orc[i], p = orc ? v / orc : 0, yt = pos ? y(v) : y(0), h = Math.abs(y(v) - y(0));
    o += `<rect x="${cx - bw / 2}" y="${yt}" width="${bw}" height="${Math.max(h, 1)}" fill="${c}"/>`;
    const ly = pos ? y(v) - 18 : y(v) + 13;
    o += T(cx, ly, sg(v) + nf(Math.abs(v), 1) + ' mi', 'text-anchor="middle" font-size="10.5" font-weight="700" fill="#24303d"') + T(cx, ly + 11, '(' + pcs(p) + ')', 'text-anchor="middle" font-size="10" font-weight="700" fill="#24303d"');
    if (i === C.iMaxAbs) o += T(cx, pos ? ly - 13 : ly + 25, 'maior desvio', 'text-anchor="middle" font-size="10" fill="#6b7785"');
  });
  return svg(W, H, o);
}

interface Serie { v: N[]; c: string; dash?: boolean; lab?: (string | null)[] }
function lineCh(series: Serie[], labels: string[], o2: { W?: number; H?: number; l?: number; yl?: string; fmtY?: (v: number) => string; rankLbl?: boolean; smooth?: boolean; zero?: boolean } = {}) {
  const { W = 720, H = 300, l = 44, yl = '', fmtY = (v: number) => nf(v, 1), rankLbl = false, smooth = false, zero = false } = o2;
  const t = 24, b = 28, pw = W - l - 14, ph = H - t - b, f = series.flatMap(s => s.v).filter((v): v is number => v != null);
  if (!f.length) return '';
  const step = rankLbl ? 5 : 1;
  const lo = zero ? 0 : Math.floor((Math.min(...f) - (rankLbl ? 3 : 1)) / step) * step, hi = Math.ceil((Math.max(...f) + (rankLbl ? 3 : 1)) / step) * step;
  const n = labels.length, x = (i: number) => l + pw * (n === 1 ? 0.5 : (i + 0.5) / n), y = (v: number) => t + ph - ((v - lo) / (hi - lo)) * ph;
  let o = axisY(lo, hi, step, y, fmtY, W, l);
  if (lo < 0 && hi > 0) o += `<line x1="${l}" x2="${W - 8}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa5b0" stroke-width="1.2"/>`;
  if (yl) o += T(12, t + ph / 2, esc(yl), `font-size="11" fill="#555" transform="rotate(-90 12 ${t + ph / 2})" text-anchor="middle"`);
  labels.forEach((s, i) => (o += T(x(i), H - 8, esc(s), 'text-anchor="middle" font-size="11.5" font-weight="700" fill="#3b4652"')));
  const fx = (n: number) => n.toFixed(1);
  series.forEach(s => {
    const pts = s.v.map((v, i) => (v == null ? null : [x(i), y(v)] as [number, number]));
    const runs: [number, number][][] = [];
    let run: [number, number][] = [];
    pts.forEach(p => { if (p) run.push(p); else { if (run.length) runs.push(run); run = []; } });
    if (run.length) runs.push(run);
    let dpath = '';
    runs.forEach(R => {
      dpath += 'M' + fx(R[0][0]) + ' ' + fx(R[0][1]);
      for (let i = 0; i < R.length - 1; i++) {
        if (!smooth) { dpath += 'L' + fx(R[i + 1][0]) + ' ' + fx(R[i + 1][1]); continue; }
        const p0 = R[i - 1] || R[i], p1 = R[i], p2 = R[i + 1], p3 = R[i + 2] || p2, k = 0.16;
        dpath += `C${fx(p1[0] + (p2[0] - p0[0]) * k)} ${fx(p1[1] + (p2[1] - p0[1]) * k)} ${fx(p2[0] - (p3[0] - p1[0]) * k)} ${fx(p2[1] - (p3[1] - p1[1]) * k)} ${fx(p2[0])} ${fx(p2[1])}`;
      }
    });
    o += `<path d="${dpath}" fill="none" stroke="${s.c}" stroke-width="${s.dash ? 1.8 : 2.6}" stroke-linecap="round" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="7 5"' : ''}/>`;
    if (!s.dash) pts.forEach(p => { if (p) o += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff" stroke="${s.c}" stroke-width="2"/>`; });
  });
  const lab = series.filter(s => s.lab);
  labels.forEach((_, i) => {
    const vals = lab.map(s => s.v[i]);
    lab.forEach((s, k) => {
      const v = s.v[i], tx = s.lab![i];
      if (v == null || tx == null) return;
      const other = vals[1 - k], up = other == null || v >= other;
      o += T(x(i), y(v) + (up ? -10 : 19), esc(tx), `text-anchor="middle" font-size="12" font-weight="800" fill="${s.c}"`);
    });
  });
  return svg(W, H, o);
}

export const chClima = (S: ReportState, painel?: Tam) => {
  const c = S.clima;
  return lineCh(
    [{ v: c.hist, c: '#9a9a9a', dash: true }, { v: c.atu, c: '#e02424', lab: c.atuR.map(v => (v == null ? null : ord(v))) }],
    MS.map(m => m.toUpperCase()),
    { yl: 'Sensação térmica média (°C)', rankLbl: true, l: 52, smooth: true, zero: true, W: painel?.W, H: painel?.H ?? 330 },
  );
};
/** Evolução do desvio projetado entre envios (aba Histórico). */
export function chEvo(pts: { label: string; v: number }[], W: number, H: number, colors: { ink: string; mute: string; line: string; pos: string; neg: string; surf: string }) {
  if (pts.length < 2 || W < 50) return '';
  const l = 48, r = 14, t = 14, b = 24, mx = Math.max(10, ...pts.map(p => Math.abs(p.v))) * 1.2;
  const y = (v: number) => t + (H - t - b) / 2 - (v / mx) * ((H - t - b) / 2), x = (i: number) => l + (i / (pts.length - 1)) * (W - l - r);
  let o = `<line x1="${l}" x2="${W - r}" y1="${y(0)}" y2="${y(0)}" stroke="${colors.line}"/>`;
  [mx / 1.2, -mx / 1.2].forEach(v => (o += T(l - 8, y(v) + 4, sg(v) + nf(Math.abs(v), 0), `text-anchor="end" font-size="11" fill="${colors.mute}"`)));
  o += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('')}" fill="none" stroke="${colors.ink}" stroke-width="2" stroke-linejoin="round"/>`;
  const step = Math.ceil(pts.length / (W < 520 ? 4 : 8));
  pts.forEach((p, i) => {
    o += `<circle cx="${x(i)}" cy="${y(p.v)}" r="3.5" fill="${colors.surf}" stroke="${p.v < 0 ? colors.neg : colors.pos}" stroke-width="2"/>`;
    if (i % step === 0 || i === pts.length - 1) o += T(x(i), H - 6, esc(p.label), `text-anchor="middle" font-size="11" fill="${colors.mute}"`);
  });
  const lp = pts[pts.length - 1];
  o += T(x(pts.length - 1) - 8, y(lp.v) + (lp.v < 0 ? 18 : -10), (lp.v < 0 ? '-' : '+') + 'R$ ' + nf(Math.abs(lp.v), 0) + ' MM', `text-anchor="end" font-size="12" font-weight="600" fill="${colors.ink}"`);
  return svg(W, H, o);
}

/* ---------- painel da Diretoria ---------- */
/** Meio-círculo de 90% a 110% com o valor e a marca do limite (contratação). */
export function chGauge(v: number | null, inf = 100, sup = 105) {
  const W = 280, H = 172, cx = 140, cy = 144, R = 108, w = 22, lo = 90, hi = 110;
  const ang = (x: number) => Math.PI * (1 - (Math.min(hi, Math.max(lo, x)) - lo) / (hi - lo));
  const pt = (a: number, r: number) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  const arc = (a0: number, a1: number, cor: string, r = R, sw = w) => {
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${cor}" stroke-width="${sw}"/>`;
  };
  const VERM = '#d65a5a', VERDE = '#169c89';
  // fundo com as três faixas: abaixo do inferior e acima do superior em vermelho claro, faixa regulatória em verde claro
  let o = arc(Math.PI, ang(inf), '#f6dcdc') + arc(ang(inf), ang(sup), '#d3efe9') + arc(ang(sup), 0, '#f6dcdc');
  if (v != null) o += arc(Math.PI, ang(v), v < inf || v > sup ? VERM : VERDE, R, w - 8);
  for (const [lim, anchor] of [[inf, 'middle'], [sup, 'start']] as const) {
    const a = ang(lim), [x0, y0] = pt(a, R - w / 2 - 4), [x1, y1] = pt(a, R + w / 2 + 4), [tx, ty] = pt(a, R + w / 2 + 14);
    o += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#24303d" stroke-width="2.5"/>`;
    o += T(tx + (anchor === 'start' ? -4 : 0), ty, nf(lim, 0) + '%', `text-anchor="${anchor}" font-size="11" fill="#5d6b78"`);
  }
  o += T(cx, cy - 24, v == null ? '–' : nf(v, 1) + '%', `text-anchor="middle" font-size="30" font-weight="700" fill="${v == null ? '#17324d' : v < inf || v > sup ? VERM : '#17324d'}"`);
  o += T(cx, cy - 4, v == null ? '' : v < inf ? 'abaixo do limite inferior' : v > sup ? 'acima do limite superior' : 'dentro da faixa regulatória', `text-anchor="middle" font-size="11" fill="${v != null && (v < inf || v > sup) ? VERM : '#5d6b78'}"`);
  o += T(cx - R, cy + 20, nf(lo, 0) + '%', 'text-anchor="middle" font-size="11" fill="#8a96a3"') + T(cx + R, cy + 20, nf(hi, 0) + '%', 'text-anchor="middle" font-size="11" fill="#8a96a3"');
  return svg(W, H, o);
}

/** Rosca com duas partes (ex.: mercado livre x cativo). */
export function chDonut(p: number | null, cores: [string, string] = ['#f2a516', '#24476b']) {
  const W = 160, H = 160, c = 80, R = 62, w = 22;
  if (p == null) return '';
  const a = Math.min(0.999, Math.max(0.001, p / 100)) * 2 * Math.PI, x = c + R * Math.sin(a), y = c - R * Math.cos(a);
  let o = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="${cores[1]}" stroke-width="${w}"/>`;
  o += `<path d="M${c} ${c - R} A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${cores[0]}" stroke-width="${w}"/>`;
  o += T(c, c + 8, nf(p, 1) + '%', 'text-anchor="middle" font-size="22" font-weight="700" fill="#17324d"');
  return svg(W, H, o);
}

/** Linha com área (evolução entre reports). */
export function chSpark(pts: { label: string; v: number }[], o2: { cor?: string; fmt?: (v: number) => string; W?: number; H?: number; zero?: boolean } = {}) {
  const { cor = '#24476b', fmt = (v: number) => nf(v, 0), W = 560, H = 170, zero = false } = o2;
  if (pts.length < 2) return '';
  const l = 8, r = 8, t = 26, b = 24, vs = pts.map(p => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
  const x = (i: number) => l + (i / (pts.length - 1)) * (W - l - r), y = (v: number) => t + (H - t - b) * (1 - (v - lo) / (hi - lo));
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('');
  let o = `<defs><linearGradient id="g${cor.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".28"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>`;
  if (zero && lo < 0 && hi > 0) o += `<line x1="${l}" x2="${W - r}" y1="${y(0)}" y2="${y(0)}" stroke="#c5ced8" stroke-dasharray="4 4"/>`;
  o += `<path d="${d}L${x(pts.length - 1).toFixed(1)} ${H - b}L${x(0)} ${H - b}Z" fill="url(#g${cor.slice(1)})"/>`;
  o += `<path d="${d}" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round"/>`;
  const step = Math.ceil(pts.length / 6);
  pts.forEach((p, i) => {
    if (i % step === 0 || i === pts.length - 1) o += T(x(i), H - 6, esc(p.label), `text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}" font-size="11" fill="#8a96a3"`);
  });
  const lp = pts[pts.length - 1];
  o += `<circle cx="${x(pts.length - 1)}" cy="${y(lp.v)}" r="4" fill="#fff" stroke="${cor}" stroke-width="2.4"/>`;
  o += T(x(pts.length - 1) - 6, y(lp.v) - 10, esc(fmt(lp.v)), `text-anchor="end" font-size="12.5" font-weight="700" fill="${cor}"`);
  return svg(W, H, o);
}

/** Barras horizontais de projetado x realizado. */
export function chPar(itens: { l: string; v: number | null; cor: string }[], fmt: (v: number) => string) {
  const W = 360, rowH = 38, H = itens.length * rowH + 6, l = 92, r = 70;
  const mx = Math.max(1, ...itens.map(i => i.v ?? 0));
  let o = '';
  itens.forEach((it, k) => {
    const y = 6 + k * rowH, w = it.v == null ? 0 : ((W - l - r) * it.v) / mx;
    o += T(0, y + 19, esc(it.l), 'font-size="12" fill="#5d6b78"');
    o += `<rect x="${l}" y="${y + 4}" width="${W - l - r}" height="22" rx="4" fill="#f1f4f7"/><rect x="${l}" y="${y + 4}" width="${w.toFixed(1)}" height="22" rx="4" fill="${it.cor}"/>`;
    o += T(l + w + 6, y + 20, it.v == null ? '–' : esc(fmt(it.v)), 'font-size="12" font-weight="700" fill="#24303d"');
  });
  return svg(W, H, o);
}
