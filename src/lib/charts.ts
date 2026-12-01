// Gráficos do relatório gerados como SVG (texto). O mesmo SVG é exibido no app
// (react-native-svg / SvgXml) e embutido no PDF.
import { MS, ReportState, calc, nf, pc, pcs, sg, ord, N } from './model';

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

export function chMerc(S: ReportState) {
  const W = 720, H = 330, cols = [['#f28c28', '#fde3c8', '#b85d0a'], ['#a9a9a9', '#e6e6e6', '#555'], ['#2f7fd6', '#cfe2fb', '#1c5aa6']];
  const all = S.merc.flatMap(c => c.v).filter((v): v is number => v != null);
  if (!all.length) return '';
  const lo = Math.min(...all), hi = Math.max(...all), C = calc(S), pw = (W - 40) / 3, bw = 62, base = 290;
  let o = '';
  S.merc.forEach((c, k) => {
    const x0 = k * (pw + 20), [fc, tc, dk] = cols[k];
    o += `<rect x="${x0 + 10}" y="6" width="${pw - 20}" height="46" rx="8" fill="${tc}"/>`;
    const nm = c.nome, cut = nm.includes(' - ') ? nm.indexOf(' - ') : nm.lastIndexOf(' ', 18) > 0 ? nm.lastIndexOf(' ', 18) : 18;
    const parts = nm.length > 18 ? [nm.slice(0, cut), nm.slice(cut).replace(/^ - /, '')] : [nm];
    parts.forEach((p, i) => (o += T(x0 + pw / 2, parts.length > 1 ? 25 + i * 17 : 34, esc(p.trim()), `text-anchor="middle" font-size="15" font-weight="700" fill="${dk}"`)));
    c.v.forEach((v, j) => {
      const bx = x0 + (pw - 3 * bw - 16) / 2 + j * (bw + 8);
      if (v == null) return;
      const h = 140 + 60 * (hi > lo ? (v - lo) / (hi - lo) : 0.5);
      o += `<rect x="${bx}" y="${base - h}" width="${bw}" height="${h}" fill="${fc}"/>`;
      o += T(bx + bw / 2, base - h + 20, nf(v, 0), `text-anchor="middle" font-size="13" font-weight="700" fill="${k === 1 ? '#222' : '#fff'}"`);
      const g = C.g[k][j];
      if (j && g != null) o += T(bx + bw / 2, base - h - 9, pc(g, 2), 'text-anchor="middle" font-size="13" font-weight="700" fill="#222"');
      o += T(bx + bw / 2, base + 22, S.cfg.ano - 1 + j, 'text-anchor="middle" font-size="13" font-weight="700" fill="#222"');
    });
    o += `<line x1="${x0 + 8}" x2="${x0 + pw - 8}" y1="${base}" y2="${base}" stroke="#bbb"/>`;
  });
  return svg(W, H, o);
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

export function chDev(S: ReportState) {
  const r = S.cfg.ref, W = 720, H = 320, l = 40, t = 34, b = 26, pw = W - l - 8, ph = H - t - b, C = calc(S), d = C.dev.slice(0, r);
  const mx = Math.max(10, ...d.map(v => Math.abs(v || 0)));
  const stp = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(s => (mx * 1.3) / s <= 4) || 1000, lim = Math.ceil((mx * 1.3) / stp) * stp;
  const y = (v: number) => t + ph / 2 - (v / lim) * (ph / 2), gw = pw / r, bw = Math.min(48, gw * 0.58);
  let o = axisY(-lim, lim, stp, y, v => nf(v, 0), W, l);
  o += `<line x1="${l}" x2="${W - 8}" y1="${y(0)}" y2="${y(0)}" stroke="#7d8790" stroke-width="1.3"/>`;
  d.forEach((v, i) => {
    const cx = l + gw * i + gw / 2;
    o += T(cx, H - 8, MS[i], 'text-anchor="middle" font-size="11.5" fill="#3b4652"');
    if (v == null) return;
    const pos = v >= 0, c = pos ? '#169c89' : '#d65a5a', orc = S.rec.orc[i], p = orc ? v / orc : 0, yt = pos ? y(v) : y(0), h = Math.abs(y(v) - y(0));
    o += `<rect x="${cx - bw / 2}" y="${yt}" width="${bw}" height="${Math.max(h, 1)}" fill="${c}"/>`;
    const ly = pos ? y(v) - 18 : y(v) + 13;
    o += T(cx, ly, sg(v) + nf(Math.abs(v), 1) + ' MM', 'text-anchor="middle" font-size="10.5" font-weight="700" fill="#24303d"') + T(cx, ly + 11, '(' + pcs(p) + ')', 'text-anchor="middle" font-size="10" font-weight="700" fill="#24303d"');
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

export const chClima = (S: ReportState) => {
  const c = S.clima;
  return lineCh(
    [{ v: c.hist, c: '#9a9a9a', dash: true }, { v: c.ant, c: '#1f3f99', lab: c.antR.map(v => (v == null ? null : ord(v))) }, { v: c.atu, c: '#e02424', lab: c.atuR.map(v => (v == null ? null : ord(v))) }],
    MS.map(m => m.toUpperCase()),
    { yl: 'Sensação térmica média (°C)', rankLbl: true, l: 52, smooth: true, zero: true, H: 330 },
  );
};
const pctLbl = (v: N) => (v == null ? null : (v > 0 ? '+' : '') + nf(v, 1) + '%');
export const chInd = (S: ReportState) =>
  lineCh(
    [{ v: S.ind.sc, c: '#1f77b4', lab: S.ind.sc.map(pctLbl) }, { v: S.ind.br, c: '#f28c28', lab: S.ind.br.map(pctLbl) }],
    ['Mensal*', 'Interanual', 'Acum. no ano', 'Acum. 12 meses'],
    { yl: 'Variação da produção industrial (%)', fmtY: v => nf(v, 0), l: 52 },
  );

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
