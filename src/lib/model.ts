// Modelo de dados, cálculos e textos automáticos do Report Mercado.

export const MS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export type N = number | null;

export interface Cenario { nome: string; ate: string; v: N[] }
export interface MapaImg { l: string; src: string }
export interface ReportState {
  cfg: { titulo: string; ano: number; ref: number; data: string; orcEm: string; un: string; classif: string; fEcon: string; fClima: string };
  merc: Cenario[];
  rec: { orc: N[]; real: N[]; proj: N[] };
  clima: { n: number; ini: number; hist: N[]; ant: N[]; antR: N[]; atu: N[]; atuR: N[] };
  ind: { mes: string; sc: N[]; br: N[]; link: string; ctx: string };
  anom: { titulo: string; premissa: string; fonte: string; imgs: MapaImg[] };
  txt: { carga: string; fech: string };
  edits: Record<string, string>;
}

const nul = (n: number): N[] => Array.from({ length: n }, () => null);

/** Dados de exemplo FICTÍCIOS, só para demonstrar o app. */
export function sample(): ReportState {
  return {
    cfg: { titulo: 'Report Mercado', ano: 2026, ref: 10, data: '2026-12-01', orcEm: 'novembro de 2025', un: 'GWh', classif: 'Interno', fEcon: '4Intelligence', fClima: 'Climatempo' },
    merc: [
      { nome: 'Orçamento aprovado - 2025', ate: '', v: [21480, 21830, 22310] },
      { nome: 'Cenário anterior', ate: 'setembro/26', v: [21480, 21690, 22150] },
      { nome: 'Cenário atual', ate: 'outubro/26', v: [21480, 21560, 21890] },
    ],
    rec: {
      orc: [905, 930, 888, 850, 801, 784, 767, 850, 846, 867, 865, 902],
      real: [898.2, 911.5, 905.3, 893.6, 799.4, 751.8, 779.2, 846.1, 838.7, 829.5, null, null],
      proj: [null, null, null, null, null, null, null, null, null, null, 851.3, 889.6],
    },
    clima: {
      n: 27, ini: 2000,
      hist: [28.8, 28.5, 27.3, 24.2, 20.4, 17.2, 16.9, 18.3, 20.6, 22.3, 24.8, 27.5],
      ant: [28.6, 30.4, 28.8, 24.1, 20.2, 15.6, 16.2, 17.4, 21.1, 21.8, 24.9, 28.3], antR: [12, 2, 5, 17, 9, 23, 14, 21, 11, 24, 15, 8],
      atu: [29.1, 29.0, 28.1, 25.0, 19.6, 16.5, 17.9, 18.8, 19.4, 20.9, null, null], atuR: [9, 13, 8, 6, 16, 19, 6, 13, 20, 25, null, null],
    },
    ind: {
      mes: 'setembro/2026', sc: [-0.6, -3.2, -1.1, -0.9], br: [-0.4, -1.8, 0.6, 0.3],
      link: '',
      ctx: 'há efeitos negativos quanto à atividade econômica para 2027 com as expectativas de mercado sendo revisadas para baixo',
    },
    anom: {
      titulo: 'Anomalia climática de novembro/2026 a janeiro/2027',
      premissa: 'a premissa de clima mais ameno, especialmente nos meses de dezembro/2026 e janeiro/2027, que se traduzem em menor mercado faturado para o primeiro bimestre de 2027',
      fonte: 'Fonte: Climatempo. Valores em azul indicam temperaturas abaixo da média histórica.',
      imgs: [{ l: 'Novembro', src: '' }, { l: 'Dezembro', src: '' }, { l: 'Janeiro', src: '' }],
    },
    txt: {
      carga: '2026-11-30',
      fech: 'Com os dados da carga diária disponíveis até {carga} entende-se que o cenário enviado no início desse mês ({cenario} realizado) segue sendo a melhor projeção para os anos de {ano} e {ano1}. Nos próximos dias a DR terá acesso aos dados do faturamento realizado do mês de {proxmes} e atualizaremos esse report.',
    },
    edits: {},
  };
}

/* ---------- formatação ---------- */
export const nf = (v: unknown, d = 1) => (v == null || v === '' || isNaN(Number(v)) ? '–' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const sg = (v: number) => (v > 0 ? '+' : v < 0 ? '-' : '');
export const pc = (v: number, d = 1) => nf(v * 100, d) + '%';
export const pcs = (v: number, d = 1) => sg(v) + nf(Math.abs(v * 100), d) + '%';
export const pcAbs = (v: number, d = 1) => nf(Math.abs(v * 100), d) + '%';
export const mm = (v: number, d = 0) => sg(v) + 'R$ ' + nf(Math.abs(v), d) + ' MM';
export const ord = (n: N) => (n == null ? '–' : n + 'ª');
export const yy = (y: number) => String(y).slice(-2);
export const fmtD = (d?: string) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '–');
const sum = (a: N[]) => a.reduce<number>((s, x) => s + (Number(x) || 0), 0);

/** Lê número no formato brasileiro ("1.234,5", "30.304", "-4,5%"). */
export function parseNum(s: string): N {
  s = String(s).replace(/R\$|%|\s|ª|º/g, '');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return isNaN(n) ? null : n;
}

/* ---------- cálculos ---------- */
export interface Calc {
  g: (number | null)[][]; val: N[]; dev: N[]; totOrc: number; totProj: number; desv: number; desvPct: number; acc: number; ytd: number; iMax: number; iMaxAbs: number;
}
export function calc(S: ReportState): Calc {
  const { merc, rec } = S, r = S.cfg.ref;
  const g = merc.map(c => c.v.map((v, j) => (j && v && c.v[j - 1] ? v / (c.v[j - 1] as number) - 1 : null)));
  const val = rec.orc.map((_, i) => (i < r ? rec.real[i] : rec.proj[i]));
  const dev = rec.orc.map((o, i) => (i < r && val[i] != null && o != null ? (val[i] as number) - o : null));
  const totOrc = sum(rec.orc), totProj = sum(val), desv = totProj - totOrc, desvPct = totOrc ? desv / totOrc : 0;
  const ytd = sum(dev.slice(0, r));
  let iMax = -1, iMaxAbs = -1;
  dev.forEach((d, i) => {
    if (d != null && d > 0 && (iMax < 0 || d > (dev[iMax] as number))) iMax = i;
    if (d != null && (iMaxAbs < 0 || Math.abs(d) > Math.abs(dev[iMaxAbs] as number))) iMaxAbs = i;
  });
  return { g, val, dev, totOrc, totProj, desv, desvPct, acc: 1 - Math.abs(desvPct), ytd, iMax, iMaxAbs };
}

export type SecId = 'parametros' | 'mercado' | 'receita' | 'clima' | 'industria' | 'anomalia' | 'textos';
/** Quantos valores faltam em cada seção (-1 em anomalia = sem mapas). */
export function missing(S: ReportState): Record<SecId, number> {
  const r = S.cfg.ref, C = calc(S);
  const m: Record<SecId, number> = { parametros: 0, mercado: 0, receita: 0, clima: 0, industria: 0, anomalia: 0, textos: 0 };
  S.merc.forEach(c => c.v.forEach(v => { if (v == null) m.mercado++; }));
  S.rec.orc.forEach((o, i) => { if (o == null) m.receita++; if (C.val[i] == null) m.receita++; });
  for (let i = 0; i < r; i++) if (S.clima.atu[i] == null || S.clima.atuR[i] == null) m.clima++;
  S.ind.sc.concat(S.ind.br).forEach(v => { if (v == null) m.industria++; });
  if (!S.anom.imgs.some(i => i.src)) m.anomalia = -1;
  return m;
}

/* ---------- textos automáticos ---------- */
export const PKEYS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'] as const;
export type PKey = typeof PKEYS[number];

export function paragraphs(S: ReportState): Record<PKey, string> {
  const { cfg, merc, clima, ind, anom, txt } = S, C = calc(S), Y = +cfg.ano, r = +cfg.ref, u = cfg.un, [c0, c1, c2] = merc;
  const cresc = (g: number | null) => ((g ?? 0) >= 0 ? 'crescimento' : 'queda');
  const P = {} as Record<PKey, string>;
  P.p1 = `No orçamento aprovado, em ${cfg.orcEm}, para o ano de ${Y}, foi projetado um mercado de ${nf(c0.v[1], 0)} ${u}, ${cresc(C.g[0][1])} de ${pcAbs(C.g[0][1] ?? 0)} em relação ao ano anterior. Com os dados realizados até ${c1.ate}, esse montante foi revisado para ${nf(c1.v[1], 0)} ${u}, ${cresc(C.g[1][1])} de ${pcAbs(C.g[1][1] ?? 0)} em relação ao ano anterior. Com os dados realizados até ${c2.ate}, houve nova revisão, para ${nf(c2.v[1], 0)} ${u}, com ${cresc(C.g[2][1])} de ${pcAbs(C.g[2][1] ?? 0)} em relação ao ano anterior:`;
  const rest = MF.slice(r).map(m => `${m}/${Y}`);
  const restTxt = rest.length
    ? ` considerando também ${rest.length > 1 ? 'os meses de ' + rest.slice(0, -1).join(', ') + ' e ' + rest[rest.length - 1] : 'o mês de ' + rest[0]} ${rest.length > 1 ? 'revistos' : 'revisto'} com as novas premissas disponíveis tanto para as variáveis econômicas quanto para as variáveis climáticas¹`
    : '';
  P.p2 = `Importante destacar que os ajustes das projeções de mercado consistem na realização do mês atual e nova projeção para os demais meses, ou seja, quando da revisão de ${MF[r - 1]}/${Y}, o efeito é ${MF[r - 1]}/${Y} realizado${restTxt}.`;
  const nMeses = ['', '', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze'][r];
  P.p3 = `Em termos de receita tarifária, que é o efeito sobre o fluxo de caixa da companhia, a assertividade da projeção de mercado para ${Y} é de ${pc(C.acc)}, considerando desvio de ${pcs(C.desvPct)}, equivalente a ${mm(C.desv)} no ano de ${Y} (realizado de ${mm(C.ytd)} até ${MF[r - 1]}). Esse desvio é a diferença entre a receita tarifária de R$ ${nf(C.totOrc / 1000, 3)} Bi (cenário orçamento aprovado) e a receita tarifária projetada para o ano, já considerando o realizado até ${MF[r - 1]}, de R$ ${nf(C.totProj / 1000, 3)} Bi. Os gráficos abaixo destacam a previsão de receita tarifária em abertura mensal comparando com o valor efetivamente realizado para ${r === 1 ? 'o primeiro mês' : 'os ' + nMeses + ' primeiros meses'} do ano de ${Y}, bem como evidenciam os desvios para cada um dos meses:`;
  let p4 = 'A explicação para os desvios de projeção no curto prazo normalmente tem relação com o clima ou a quantidade de dias faturados.';
  if (C.iMax >= 0) {
    const i = C.iMax, ci = i ? i - 1 : 11, cy = i ? Y : Y - 1, rk = i ? clima.atuR[ci] : clima.antR[11];
    p4 += ` O gráfico abaixo explicita que a sensação térmica observada no estado de Santa Catarina foi a ${ord(rk)} maior do histórico no mês de ${MF[ci]}/${cy}, com reflexo direto sobre o mercado faturado do mês de ${MF[i]}/${Y} (desvio positivo de R$ ${nf(C.dev[i], 1)} MM).`;
  }
  if (r >= 2) {
    const a = r - 2, b = r - 1, ra = clima.atuR[a], rb = clima.atuR[b], Nn = +clima.n, h = Nn / 2;
    if (ra != null && rb != null) {
      const q = ra > h && rb > h ? 'amena' : ra <= h && rb <= h ? 'elevada' : 'distinta';
      p4 += ` ${C.iMax >= 0 ? 'Por outro lado, ' : ''}${MF[a]}/${Y} e ${MF[b]}/${Y} apresentaram sensação térmica ${q} para o período, sendo, respectivamente, a ${ord(ra)} e ${ord(rb)} maior do histórico de ${Nn} anos (${clima.ini}-${Y})${q === 'amena' ? `, ou seja, a ${ord(Nn - ra + 1)} e ${ord(Nn - rb + 1)} mais amena` : ''}.`;
    }
  }
  P.p4 = p4;
  const mesDe = (s: string) => MF.find(m => s.toLowerCase().startsWith(m)) || s;
  P.p5 = `Para o ano de ${Y + 1} também houve revisão do cenário de ${mesDe(c1.ate)} para ${mesDe(c2.ate)}, incorporando ${anom.premissa}:`;
  const sc = ind.sc[1] ?? 0, br = ind.br[1] ?? 0;
  P.p6 = `Além disso, ${ind.ctx}. O dado mais recente da produção industrial catarinense de ${ind.mes.split('/')[0]} é de ${sc > 0 ? '+' : ''}${nf(sc, 1)}% YoY² e é relativamente ${sc < br ? 'pior' : 'melhor'} quando comparado ao cenário nacional (${br > 0 ? '+' : ''}${nf(br, 1)}%):`;
  const g1 = C.g[1][2] ?? 0, g2 = C.g[2][2] ?? 0, w = (g: number) => (g >= 0 ? 'alta' : 'queda');
  P.p7 = `Esses efeitos levaram a previsão de crescimento do mercado faturado para o ano de ${Y + 1} ser revisada de ${w(g1)} de ${pcAbs(g1)} para ${w(g1) === w(g2) ? '' : w(g2) + ' de '}${pcAbs(g2)} (${nf(c1.v[2], 0)} ${u} x ${nf(c2.v[2], 0)} ${u}).`;
  P.p8 = txt.fech
    .split('{carga}').join(fmtD(txt.carga))
    .split('{cenario}').join(MF[r - 1])
    .split('{ano}').join(String(Y))
    .split('{ano1}').join(String(Y + 1))
    .split('{proxmes}').join(MF[r % 12]);
  return P;
}
export const paraText = (S: ReportState, k: PKey, P = paragraphs(S)) => (S.edits[k] != null ? S.edits[k] : P[k]);

/* ---------- saneamento (dados vindos do banco) ---------- */
const num = (v: unknown): N => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
const numArr = (a: unknown, n: number): N[] => Array.from({ length: n }, (_, i) => num(Array.isArray(a) ? a[i] : null));
const str = (v: unknown) => (v == null ? '' : String(v));
const IMGRE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function cleanState(st: any): ReportState {
  const b = sample();
  st = st && typeof st === 'object' ? st : {};
  const c = st.cfg || {};
  (Object.keys(b.cfg) as (keyof ReportState['cfg'])[]).forEach(k => { (b.cfg as any)[k] = str(c[k] ?? b.cfg[k]); });
  b.cfg.ano = num(c.ano) || 2026;
  b.cfg.ref = Math.min(12, Math.max(1, num(c.ref) || 10));
  (st.merc || []).slice(0, 3).forEach((m: any, k: number) => { b.merc[k] = { nome: str(m?.nome), ate: str(m?.ate), v: numArr(m?.v, 3) }; });
  const r = st.rec || {};
  b.rec = { orc: numArr(r.orc, 12), real: numArr(r.real, 12), proj: numArr(r.proj, 12) };
  const cl = st.clima || {};
  b.clima = { n: num(cl.n) || 27, ini: num(cl.ini) || 2000, hist: numArr(cl.hist, 12), ant: numArr(cl.ant, 12), antR: numArr(cl.antR, 12), atu: numArr(cl.atu, 12), atuR: numArr(cl.atuR, 12) };
  const i = st.ind || {};
  b.ind = { mes: str(i.mes), link: str(i.link), ctx: str(i.ctx), sc: numArr(i.sc, 4), br: numArr(i.br, 4) };
  const a = st.anom || {};
  b.anom = { titulo: str(a.titulo), premissa: str(a.premissa), fonte: str(a.fonte), imgs: [0, 1, 2].map(k => { const im = (a.imgs || [])[k] || {}; return { l: str(im.l), src: IMGRE.test(str(im.src)) ? str(im.src) : '' }; }) };
  const t = st.txt || {};
  b.txt = { carga: str(t.carga), fech: str(t.fech) };
  b.edits = {};
  Object.entries(st.edits || {}).forEach(([k, v]) => { if (/^p[1-8]$/.test(k)) b.edits[k] = str(v); });
  return b;
}
export const emptyNums = nul;
