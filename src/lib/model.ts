// Modelo de dados do Report Mercado semanal: estrutura, cálculos, comparação com o
// report anterior e textos automáticos. Nenhum dado real fica no código.

export const MS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export type N = number | null;
export type TipoRel = 'semanal' | 'extraordinario';
/** Semana do ano (ISO 8601) e o ano a que ela pertence, de uma data aaaa-mm-dd. */
export function semanaIso(iso: string) {
  const [y, m, d] = iso.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d));
  const dia = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - dia + 3);
  const ano = x.getUTCFullYear(), p = new Date(Date.UTC(ano, 0, 4));
  return { semana: 1 + Math.round(((x.getTime() - p.getTime()) / 864e5 - 3 + ((p.getUTCDay() + 6) % 7)) / 7), ano };
}
/** Nome do relatório: "Report Semana X de ANO - dd/mm/aaaa" ou "Relatório Extraordinário Y de ANO - dd/mm/aaaa". */
export function nomeReport(tipo: TipoRel, numero: N, ano: number, data: string) {
  const d = data ? String(data).slice(0, 10).split('-').reverse().join('/') : '';
  return `${tipo === 'extraordinario' ? 'Relatório Extraordinário' : 'Report Semana'} ${numero ?? '?'} de ${ano}${d ? ' - ' + d : ''}`;
}
/** Nome do relatório: o nome próprio, se houver; senão o automático. */
export const nomeDoEstado = (S: { cfg: { nome?: string; tipo: TipoRel; numero: N; serieAno: number; data: string } }) =>
  (S.cfg.nome || '').trim() || nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data);
/** Classificação antiga (OK, ESTÁVEL...): não aparece mais; fica no tipo só para ler as versões já salvas. */
export type Sem = 'OK' | 'ESTÁVEL' | 'ATENÇÃO' | 'CRÍTICO';
const SEMS: Sem[] = ['OK', 'ESTÁVEL', 'ATENÇÃO', 'CRÍTICO'];
/** Sim / não / automático (compara com o report anterior). */
export type SNA = '' | 'sim' | 'nao';

export interface Premissa { id: string; nome: string; valor: string; fonte: string; alterada: SNA; /** Só nas automáticas: comparação com o V0 (não conta como mudança). */ vsV0?: string }
export interface CenarioHist { nome: string; dataBase: string; gwh: N; vari: N; /** Ano do mercado; vazio = ano do report. */ ano?: N }
export interface MesClima { mes: string; sensacao: string; ranking: string; efeito: string }
export interface LinhaEco { nome: string; sc: string; br: string; divulgacao: string; efeito: string; mexe: SNA }
export interface Alerta { texto: string; revisao: boolean }
export interface Marco { data: string; evento: string; relevancia: string }
export interface MapaImg { l: string; src: string }

export interface ReportState {
  /** dataBase: campo antigo ("dados atualizados até"); hoje vale sempre a data do report (cfg.data). */
  /** tipo e numero formam o nome: semana do ano (semanal) ou sequência do ano (extraordinário). */
  /** nome: nome próprio do relatório; vazio = nome automático (semana do ano ou sequência de extraordinários). */
  cfg: { titulo: string; nome: string; tipo: TipoRel; numero: N; serieAno: number; data: string; dataBase: string; ano: number; ref: number; un: string };
  semaforo: { mercado: Sem; receita: Sem; contratacao: Sem };
  /** Seção 1: leitura da semana (2 ou 3 bullets) e observações por indicador da tabela. */
  mudou: { bullets: string[]; obs: Record<string, string> };
  /** Cenário oficial de mercado (GWh) e data de aprovação. */
  merc: { ano: N; anoVar: N; prox: N; proxVar: N; /** Mercado realizado do ano anterior ao do report (base das variações). */ anoAnt?: N; /** Fonte/aprovação do mercado do ano e do ano seguinte. */ aprovado: string; aprovadoProx: string };
  premissas: Premissa[];
  cenarios: CenarioHist[];
  /** Seção 3. */
  /** Carga acumulada no ano, em GWh. */
  carga: { proj: N; real: N };
  fat: { mes: string; proj: N; real: N; diasProj: N; diasReal: N };
  rec: { orc: N[]; real: N[]; proj: N[]; obs: string };
  /** Seção 4.1. */
  clima: { n: number; ini: number; hist: N[]; ant: N[]; antR: N[]; atu: N[]; atuR: N[]; meses: MesClima[]; prevPeriodo: string; prevTexto: string; prevEfeito: N; prevFonte: string; imgs: MapaImg[] };
  eco: LinhaEco[];
  /** Linhas preenchidas pelo Focus (BCB): quinta da atualização, data da pesquisa e nomes dos indicadores. */
  /** base = data da pesquisa (BCB); boletim = data de publicação; textoPib/textoRel = frase automática do PIB e o report em que foi gerada. */
  focus: { em: string; base: string; nomes: string[]; boletim?: string; textoPib?: string; textoRel?: string } | null;
  gd: { mw: N; mwMes: N; comp: N; compProj: N; saldo: N; tarifa: N; efeito: N; reg: string };
  acl: { part: N; partAnt: N; ucs: N; gwh: N; obs: string };
  riscos: { contr: N; limInf: N; limite: N; pb: N; pbPeriodo: string; alertas: Alerta[] };
  marcos: Marco[];
  nota: string;
  assin: { nome: string; cargo: string };
  /** Cópia do report anterior (sem imagens), usada para marcar o que mudou. */
  prev: PrevSnap | null;
  /** Premissas V0 aprovadas do ano de referência (cópia congelada), base dos desvios automáticos. */
  v0: V0Snap | null;
}
export type PrevSnap = Omit<ReportState, 'prev' | 'v0'>;
/** V0-ANO: premissas do orçamento de um ano, no mesmo formato do relatório (só números e premissas são usados). */
export interface V0Snap { ano: number; versao: number; aprovadoEm: string; aprovadoPor: string; state: PrevSnap }

const nul = (n: number): N[] => Array.from({ length: n }, () => null);
export const NOTA_PADRAO =
  'Os ajustes das projeções de mercado consistem na incorporação do realizado do mês e nova projeção para os meses seguintes, com as premissas econômicas e climáticas disponíveis na data da revisão. O desvio de receita tarifária é a diferença entre a receita do cenário orçamentário aprovado e a receita projetada para o ano, considerando o realizado até o último mês faturado.';
export const PREMISSAS_PADRAO: [string, string][] = [
  ['clima', 'Clima'], ['economia', 'Economia'], ['gd', 'Geração distribuída'], ['acl', 'Migração para o ACL'],
  ['tarifa', 'Tarifa B1 vigente'], ['limite', 'Limite de contratação'],
];
export const ECO_PADRAO = ['Produção industrial (YoY)', 'Produção industrial – acumulado no ano', 'PIB – Focus', 'Selic – Focus', 'Varejo SC', 'Serviços SC'];

export const isoHoje = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Relatório vazio: só a estrutura e os textos fixos, sem nenhum número. */
export function emptyState(): ReportState {
  const d = new Date(), ano = d.getFullYear();
  return {
    cfg: { titulo: 'Report Mercado – Diretoria de Regulação', nome: '', tipo: 'semanal', numero: null, serieAno: ano, data: isoHoje(d), dataBase: '', ano, ref: Math.max(1, d.getMonth()), un: 'GWh' },
    semaforo: { mercado: 'ESTÁVEL', receita: 'OK', contratacao: 'OK' },
    mudou: { bullets: ['', '', ''], obs: {} },
    merc: { ano: null, anoVar: null, prox: null, proxVar: null, anoAnt: null, aprovado: '', aprovadoProx: '' },
    premissas: PREMISSAS_PADRAO.map(([id, nome]) => ({ id, nome, valor: id === 'limite' ? 'Entre 100% e 105% (Decreto 5.163/2004)' : '', fonte: '', alterada: '' })),
    cenarios: [{ nome: 'Orçamento aprovado', dataBase: '', gwh: null, vari: null }, { nome: 'Revisão', dataBase: '', gwh: null, vari: null }, { nome: 'Revisão (oficial)', dataBase: '', gwh: null, vari: null }],
    carga: { proj: null, real: null },
    fat: { mes: '', proj: null, real: null, diasProj: null, diasReal: null },
    rec: { orc: nul(12), real: nul(12), proj: nul(12), obs: '' },
    clima: { n: 27, ini: 2000, hist: nul(12), ant: nul(12), antR: nul(12), atu: nul(12), atuR: nul(12), meses: [], prevPeriodo: '', prevTexto: '', prevEfeito: null, prevFonte: '', imgs: [{ l: '', src: '' }, { l: '', src: '' }, { l: '', src: '' }] },
    eco: ECO_PADRAO.map(nome => ({ nome, sc: '', br: '', divulgacao: '', efeito: '', mexe: '' })),
    focus: null,
    gd: { mw: null, mwMes: null, comp: null, compProj: null, saldo: null, tarifa: null, efeito: null, reg: '' },
    acl: { part: null, partAnt: null, ucs: null, gwh: null, obs: '' },
    riscos: { contr: null, limInf: 100, limite: 105, pb: null, pbPeriodo: '', alertas: [] },
    marcos: [],
    nota: NOTA_PADRAO,
    assin: { nome: '', cargo: '' },
    prev: null,
    v0: null,
  };
}

/* ---------- formatação ---------- */
export const nf = (v: unknown, d = 1) => (v == null || v === '' || isNaN(Number(v)) ? '–' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const sg = (v: number) => (v > 0 ? '+' : v < 0 ? '–' : '');
export const pc = (v: number, d = 1) => nf(v * 100, d) + '%';
export const pcs = (v: number, d = 1) => sg(v) + nf(Math.abs(v * 100), d) + '%';
export const mm = (v: number, d = 0) => sg(v) + 'R$ ' + nf(Math.abs(v), d) + ' mi';
export const ord = (n: N) => (n == null ? '–' : n + 'ª');
export const yy = (y: number) => String(y).slice(-2);
export const fmtD = (d?: string) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '–');
const sum = (a: N[]) => a.reduce<number>((s, x) => s + (Number(x) || 0), 0);

/** Lê número no formato brasileiro ("1.234,5", "30.304", "-4,5%"). */
export function parseNum(s: string): N {
  s = String(s).replace(/R\$|%|\s|ª|º/g, '').replace(/[–—]/g, '-');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return isNaN(n) ? null : n;
}

/* ---------- cálculos ---------- */
export interface Calc {
  val: N[]; dev: N[]; totOrc: number; totProj: number; desv: number; desvPct: number; acc: number; ytd: number; orcYtd: number; realYtd: number; iMax: number; iMaxAbs: number;
  cargaDesv: N; fatDesv: N; saldoRs: N;
  /** Efeito potencial da GD (fração, negativa): quanto o mercado do ano diminuiria se todo o saldo de créditos fosse consumido. */
  efeitoPot: N;
}
export function calc(S: PrevSnap): Calc {
  const { rec } = S, r = S.cfg.ref;
  const val = rec.orc.map((_, i) => (i < r ? rec.real[i] : rec.proj[i]));
  const dev = rec.orc.map((o, i) => (i < r && val[i] != null && o != null ? (val[i] as number) - o : null));
  const totOrc = sum(rec.orc), totProj = sum(val), desv = totProj - totOrc, desvPct = totOrc ? desv / totOrc : 0;
  const ytd = sum(dev.slice(0, r)), orcYtd = sum(rec.orc.slice(0, r)), realYtd = sum(rec.real.slice(0, r));
  let iMax = -1, iMaxAbs = -1;
  dev.forEach((d, i) => {
    if (d != null && d > 0 && (iMax < 0 || d > (dev[iMax] as number))) iMax = i;
    if (d != null && (iMaxAbs < 0 || Math.abs(d) > Math.abs(dev[iMaxAbs] as number))) iMaxAbs = i;
  });
  const rel = (a: N, b: N) => (a != null && b ? a / b - 1 : null);
  const saldoRs = S.gd.saldo != null && S.gd.tarifa != null ? (S.gd.saldo * 1000 * S.gd.tarifa) / 1e6 : null;
  const mercMwh = S.merc.ano == null ? null : S.cfg.un === 'GWh' ? S.merc.ano * 1000 : S.cfg.un === 'MWh' ? S.merc.ano : null;
  const efeitoPot = S.gd.saldo != null && mercMwh ? -S.gd.saldo / mercMwh : null;
  return { val, dev, totOrc, totProj, desv, desvPct, acc: 1 - Math.abs(desvPct), ytd, orcYtd, realYtd, iMax, iMaxAbs, cargaDesv: rel(S.carga.real, S.carga.proj), fatDesv: rel(S.fat.real, S.fat.proj), saldoRs, efeitoPot };
}

/* ---------- datas da semana ---------- */
/** Segunda-feira da semana (aaaa-mm-dd) de uma data. */
export function segundaDe(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return isoHoje(x);
}
export function somaDias(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number), x = new Date(y, m - 1, d + n);
  return isoHoje(x);
}
/** Quinta-feira (prazo de emissão) da semana que começa na segunda informada. */
export const quintaDe = (segunda: string) => somaDias(segunda, 3);

/** Faixa regulatória da contratação (Decreto 5.163/2004): entre o limite inferior e o superior. */
export function faixaContr(v: number | null, inf = 100, sup = 105): 'abaixo' | 'dentro' | 'acima' | null {
  if (v == null) return null;
  return v < inf ? 'abaixo' : v > sup ? 'acima' : 'dentro';
}

/* ---------- textos automáticos ---------- */
/** Meta de contratação do ano (%): a contratação do V0 aprovado, definida pelo Conselho de Administração. */
export const metaContr = (S: ReportState): N => (S.v0 && S.v0.ano === S.cfg.ano ? S.v0.state.riscos.contr : null);
/** Mercado do ano e do seguinte em relação ao V0 do ano de referência (desvio em fração; null sem V0 ou sem valor) e os valores orçados no V0. */
export function mercVsV0(S: PrevSnap & { v0?: V0Snap | null }) {
  const V = S.v0 && S.v0.ano === S.cfg.ano ? S.v0.state.merc : null;
  const rel = (a: N, b: N | undefined): N => (a != null && b ? a / b - 1 : null);
  const ano = rel(S.merc.ano, V?.ano), prox = rel(S.merc.prox, V?.prox);
  // Mesmo formato da receita: "desvio –0,5% (valor)"; entre parênteses, o mercado do V0.
  const txt = (d: N, v: N | undefined) => (d == null ? '' : `desvio ${pcs(d)} (${nf(v ?? null, 0)} ${S.cfg.un})`);
  return { ano, prox, txtAno: txt(ano, V?.ano), txtProx: txt(prox, V?.prox) };
}
export function cabecalhoTxt(S: ReportState) {
  const M = mercVsV0(S), C = calc(S), u = S.cfg.un, lim = S.riscos.limite ?? 105, inf = S.riscos.limInf ?? 100;
  return {
    mercado: S.merc.ano == null ? '–' : `${nf(S.merc.ano, 0)} ${u}`,
    mercadoDesvio: M.txtAno,
    receita: C.totOrc ? `desvio ${pcs(C.desvPct)} (${mm(C.desv)})` : '–',
    contratacao: S.riscos.contr == null ? '–' : `${nf(S.riscos.contr, 1)}% (faixa ${nf(inf, 0)}–${nf(lim, 0)}%)`,
  };
}

/** Premissas automáticas (cenário oficial e receita) seguidas das premissas editáveis. */
/** Período realizado do ano: "janeiro a novembro de 2026" (até o último mês realizado do report). */
export const periodoRealizado = (S: PrevSnap) => `${S.cfg.ref > 1 ? 'janeiro a ' : ''}${MF[S.cfg.ref - 1]} de ${S.cfg.ano}`;
export function premissasTodas(S: PrevSnap & { v0?: V0Snap | null }): Premissa[] {
  const C = calc(S), Y = S.cfg.ano, u = S.cfg.un;
  const M = mercVsV0(S);
  const auto: Premissa[] = [
    { id: 'mercado-ano', nome: `Mercado ${Y} (oficial)`, valor: S.merc.ano == null ? '' : `${nf(S.merc.ano, 0)} ${u}`, vsV0: M.txtAno, fonte: S.merc.aprovado, alterada: '' },
    { id: 'mercado-prox', nome: `Mercado ${Y + 1} (oficial)`, valor: S.merc.prox == null ? '' : `${nf(S.merc.prox, 0)} ${u}`, vsV0: M.txtProx, fonte: S.merc.aprovadoProx, alterada: '' },
    { id: 'receita', nome: `Receita tarifária ${Y}`, valor: C.totOrc ? `Orçada R$ ${nf(C.totOrc / 1000, 3)} bi; projetada R$ ${nf(C.totProj / 1000, 3)} bi` : '', fonte: `Realizado até ${MS[S.cfg.ref - 1].toLowerCase()}/${yy(Y)}`, alterada: '' },
  ];
  return [...auto, ...S.premissas];
}

/** Uma premissa mudou? Sempre automático: compara com o report anterior.
 *  O "sim/não" manual só vale em reports antigos já enviados (o app limpa nos que estão em edição). */
export function premissaMudou(S: ReportState, p: Premissa): boolean {
  if (p.alterada) return p.alterada === 'sim';
  // Economia com a frase automática do Focus: mudou só se algum PIB foi revisado.
  if (p.id === 'economia' && S.focus?.textoPib && p.valor === S.focus.textoPib) return /revisado/.test(p.valor);
  if (!S.prev) return false;
  const a = premissasTodas(cleanSnap(S.prev)).find(x => x.id === p.id);
  // A data do Focus na fonte muda toda semana; não conta como mudança.
  const fonte = (f: string) => f.replace(/Focus( BCB)?( \d{2}\/\d{2}\/\d{4})?/gi, 'Focus BCB');
  // Preencher uma fonte que estava vazia não é mudança de premissa.
  return !!a && (a.valor !== p.valor || (!!a.fonte.trim() && fonte(a.fonte) !== fonte(p.fonte)));
}

/* ---------- o que mudou ---------- */
export interface Indicador { id: string; nome: string; txt: string; n: N; un: string }
export interface Mudanca { id: string; nome: string; antes: string; agora: string; variacao: string }

export function indicadores(S: PrevSnap): Indicador[] {
  const C = calc(S), Y = S.cfg.ano, u = S.cfg.un, mes = MS[S.cfg.ref - 1].toLowerCase();
  const out: Indicador[] = [
    { id: 'mercado-ano', nome: `Mercado ${Y} (oficial)`, txt: S.merc.ano == null ? '' : `${nf(S.merc.ano, 0)} ${u}`, n: S.merc.ano, un: u },
    { id: 'mercado-prox', nome: `Mercado ${Y + 1} (oficial)`, txt: S.merc.prox == null ? '' : `${nf(S.merc.prox, 0)} ${u}`, n: S.merc.prox, un: u },
    { id: 'desvio', nome: `Desvio de receita tarifária ${Y}`, txt: C.totOrc ? mm(C.desv) : '', n: C.totOrc ? Math.round(C.desv) : null, un: 'R$ mi' },
    { id: 'realizado-ate', nome: 'Receita realizada até', txt: `${mes}/${yy(Y)}`, n: null, un: '' },
    { id: 'contratacao', nome: `Contratação ${Y}`, txt: S.riscos.contr == null ? '' : `${nf(S.riscos.contr, 1)}%`, n: S.riscos.contr, un: 'p.p.' },
    { id: 'carga', nome: 'Carga (acumulado do ano)', txt: C.cargaDesv == null ? '' : `${pcs(C.cargaDesv)} vs projetado`, n: C.cargaDesv == null ? null : Math.round(C.cargaDesv * 1000) / 10, un: 'p.p.' },
    { id: 'faturado', nome: `Mercado faturado ${S.fat.mes}`.trim(), txt: C.fatDesv == null ? '' : `${pcs(C.fatDesv)} vs projetado`, n: C.fatDesv == null ? null : Math.round(C.fatDesv * 1000) / 10, un: 'p.p.' },
    { id: 'clima-prev', nome: 'Previsão climática', txt: [S.clima.prevPeriodo, S.clima.prevTexto].filter(Boolean).join(': '), n: null, un: '' },
    ...S.eco.filter(e => e.nome).map((e, i) => ({ id: `eco-${i}-${e.nome}`, nome: e.nome, txt: [e.sc && `SC ${e.sc}`, e.br && `BR ${e.br}`].filter(Boolean).join(' · '), n: null, un: '' })),
    { id: 'gd-mw', nome: 'GD instalada na concessão', txt: S.gd.mw == null ? '' : `${nf(S.gd.mw, 0)} MW`, n: S.gd.mw, un: 'MW' },
    { id: 'gd-saldo', nome: 'Saldo de créditos de GD', txt: S.gd.saldo == null ? '' : `${nf(S.gd.saldo, 0)} MWh`, n: S.gd.saldo, un: 'MWh' },
    { id: 'acl', nome: 'Participação do ACL no faturado', txt: S.acl.part == null ? '' : `${nf(S.acl.part, 1)}%`, n: S.acl.part, un: 'p.p.' },
    { id: 'parcela-b', nome: `Parcela B + perdas ${S.riscos.pbPeriodo}`.trim(), txt: S.riscos.pb == null ? '' : `${mm(S.riscos.pb)} vs orçamento`, n: S.riscos.pb, un: 'R$ mi' },
    ...S.premissas.filter(p => !['tarifa', 'limite'].includes(p.id) || p.valor).map(p => ({ id: `premissa-${p.id}`, nome: `Premissa: ${p.nome}`, txt: p.valor, n: null, un: '' })),
  ];
  return out;
}

const varTxt = (a: Indicador, b: Indicador) => {
  if (!a.txt) return 'Novo dado';
  if (a.n != null && b.n != null) {
    const d = b.n - a.n, dd = Math.abs(d) < 10 ? nf(Math.abs(d), 1) : nf(Math.abs(d), 0);
    if (a.un === 'R$ mi') return `${sg(d)}R$ ${dd} mi`;
    return `${sg(d)}${dd} ${a.un}`.trim();
  }
  return 'Alterado';
};

/** Tabela da seção 1: indicadores cujo valor mudou desde o report anterior. */
export function mudancas(S: ReportState): Mudanca[] {
  if (!S.prev) return [];
  const antes = new Map(indicadores(cleanSnap(S.prev)).map(i => [i.id, i]));
  return indicadores(S).flatMap(i => {
    const a = antes.get(i.id) || { ...i, txt: '', n: null };
    if (a.txt === i.txt || !i.txt) return [];
    return [{ id: i.id, nome: i.nome, antes: a.txt || 'Não incluído', agora: i.txt, variacao: S.mudou.obs[i.id] || varTxt(a, i) }];
  });
}

/** Legenda do mês seguinte, no mesmo formato: "Fevereiro/2027" → "Março/2027"; "Fev/27" → "Mar/27". */
export function proximoMes(l: string): string {
  const m = /^\s*([A-Za-zÀ-ú]{3,})[\s/.-]*(\d{2}|\d{4})?\s*$/.exec(l);
  if (!m) return '';
  const i = MF.findIndex(x => x.slice(0, 3) === m[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3));
  if (i < 0) return '';
  const j = (i + 1) % 12, longo = m[1].length > 3;
  const nome = longo ? MF[j][0].toUpperCase() + MF[j].slice(1) : MS[j];
  if (!m[2]) return nome;
  const ano = Number(m[2]) + (i === 11 ? 1 : 0);
  return `${nome}/${m[2].length === 2 ? String(ano % 100).padStart(2, '0') : ano}`;
}

/** Esboço do "O que mudou": uma frase por indicador alterado, inclusive os preenchidos à mão.
 *  É só sugestão; nada entra no relatório sem alguém levar a frase para um bullet. */
export function sugestoesMudou(S: ReportState): string[] {
  if (!S.prev) return [];
  const l = mudancas(S);
  if (!l.length) return [`Sem alteração nos indicadores desde o report de ${fmtD(S.prev.cfg.data)}.`];
  return l.map(m => {
    const nome = m.nome.replace(/^Premissa: /, '');
    if (m.antes === 'Não incluído') return `${nome}: ${m.agora} (novo).`;
    if (m.id.startsWith('premissa-') || m.id === 'clima-prev') return `${nome} atualizada: ${m.agora}.`;
    const v = ['Alterado', 'Novo dado'].includes(m.variacao) ? '' : ` (${m.variacao})`;
    return `${nome}: de ${m.antes} para ${m.agora}${v}.`;
  });
}

/** Var. % de um cenário: ano do report contra o realizado do ano anterior; ano seguinte contra o mercado oficial do ano.
 *  Sem a base, usa o valor digitado (reports antigos). */
export function varCenario(S: PrevSnap, k: CenarioHist): N {
  const base = (k.ano ?? S.cfg.ano) === S.cfg.ano ? S.merc.anoAnt : S.merc.ano;
  return k.gwh != null && base ? (k.gwh / base - 1) * 100 : k.vari;
}

/** Compara um trecho do report com o mesmo trecho do anterior (true = mudou). */
export function difere(S: ReportState, pegar: (x: PrevSnap) => unknown): boolean {
  if (!S.prev) return false;
  try { return JSON.stringify(pegar(S)) !== JSON.stringify(pegar(cleanSnap(S.prev))); } catch { return false; }
}

/* ---------- pendências ---------- */
export type SecId = 'cabecalho' | 'mudou' | 'premissas' | 'realizado' | 'clima' | 'economia' | 'gd' | 'acl' | 'riscos' | 'parcelab' | 'nota';
export function missing(S: ReportState): Record<SecId, number> {
  const r = S.cfg.ref, C = calc(S);
  const m: Record<SecId, number> = { cabecalho: 0, mudou: 0, premissas: 0, realizado: 0, clima: 0, economia: 0, gd: 0, acl: 0, riscos: 0, parcelab: 0, nota: 0 };
  if (!S.mudou.bullets.some(b => b.trim())) m.mudou++;
  [S.merc.ano, S.merc.prox].forEach(v => { if (v == null) m.premissas++; });
  S.premissas.forEach(p => { if (!p.valor) m.premissas++; });
  [S.carga.proj, S.carga.real, S.fat.proj, S.fat.real].forEach(v => { if (v == null) m.realizado++; });
  S.rec.orc.forEach((o, i) => { if (o == null) m.realizado++; if (C.val[i] == null) m.realizado++; });
  for (let i = 0; i < r; i++) if (S.clima.atu[i] == null) m.clima++;
  if (!S.clima.prevTexto) m.clima++;
  S.eco.forEach(e => { if (!e.sc && !e.br) m.economia++; });
  [S.gd.mw, S.gd.saldo].forEach(v => { if (v == null) m.gd++; });
  if (S.acl.part == null) m.acl++;
  if (S.riscos.contr == null) m.riscos++;
  return m;
}

/* ---------- saneamento (dados vindos do banco ou da planilha) ---------- */
const num = (v: unknown): N => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
const numArr = (a: unknown, n: number): N[] => Array.from({ length: n }, (_, i) => num(Array.isArray(a) ? a[i] : null));
const str = (v: unknown, max = 2000) => (v == null ? '' : String(v).slice(0, max));
const sna = (v: unknown): SNA => (v === 'sim' || v === 'nao' ? v : '');
const sem = (v: unknown, d: Sem): Sem => (SEMS.includes(v as Sem) ? (v as Sem) : d);
const arr = <T,>(a: unknown, f: (x: any) => T, max = 40): T[] => (Array.isArray(a) ? a.slice(0, max).map(x => f(x && typeof x === 'object' ? x : {})) : []);
const IMGRE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

function limpar(st: any, comImagens: boolean): PrevSnap {
  const b = emptyState();
  st = st && typeof st === 'object' ? st : {};
  const c = st.cfg || {};
  b.cfg = {
    titulo: str(c.titulo, 200) || b.cfg.titulo, nome: str(c.nome, 120).trim(), tipo: c.tipo === 'extraordinario' ? 'extraordinario' : 'semanal', numero: num(c.numero), serieAno: num(c.serieAno) || num(c.ano) || b.cfg.ano, data: str(c.data, 10) || b.cfg.data, dataBase: str(c.dataBase, 10),
    ano: num(c.ano) || b.cfg.ano, ref: Math.min(12, Math.max(1, num(c.ref) || b.cfg.ref)), un: str(c.un, 20) || 'GWh',
  };
  const s = st.semaforo || {};
  b.semaforo = { mercado: sem(s.mercado, 'ESTÁVEL'), receita: sem(s.receita, 'OK'), contratacao: sem(s.contratacao, 'OK') };
  const mu = st.mudou || {};
  // bullets são textos (não objetos): não passam pelo arr(), que troca itens não-objeto por {}
  b.mudou = { bullets: Array.isArray(mu.bullets) ? mu.bullets.slice(0, 6).map((x: unknown) => (typeof x === 'string' ? x.slice(0, 2000) : '')) : [], obs: {} };
  if (!b.mudou.bullets.length) b.mudou.bullets = ['', '', ''];
  Object.entries(mu.obs || {}).slice(0, 80).forEach(([k, v]) => { b.mudou.obs[str(k, 120)] = str(v, 200); });
  const me = st.merc || {};
  b.merc = { ano: num(me.ano), anoVar: num(me.anoVar), prox: num(me.prox), proxVar: num(me.proxVar), anoAnt: num(me.anoAnt), aprovado: str(me.aprovado, 200), aprovadoProx: str(me.aprovadoProx, 200) };
  if (Array.isArray(st.premissas)) b.premissas = arr(st.premissas, p => ({ id: str(p.id, 60) || 'p', nome: str(p.nome, 120), valor: str(p.valor, 400), fonte: str(p.fonte, 200), alterada: sna(p.alterada) }));
  if (Array.isArray(st.cenarios)) b.cenarios = arr(st.cenarios, x => ({ nome: str(x.nome, 120), dataBase: str(x.dataBase, 40), gwh: num(x.gwh), vari: num(x.vari), ano: num(x.ano) }), 12);
  b.carga = { proj: num(st.carga?.proj), real: num(st.carga?.real) };
  const f = st.fat || {};
  b.fat = { mes: str(f.mes, 40), proj: num(f.proj), real: num(f.real), diasProj: num(f.diasProj), diasReal: num(f.diasReal) };
  const r = st.rec || {};
  b.rec = { orc: numArr(r.orc, 12), real: numArr(r.real, 12), proj: numArr(r.proj, 12), obs: str(r.obs) };
  const cl = st.clima || {};
  b.clima = {
    n: num(cl.n) || 27, ini: num(cl.ini) || 2000, hist: numArr(cl.hist, 12), ant: numArr(cl.ant, 12), antR: numArr(cl.antR, 12), atu: numArr(cl.atu, 12), atuR: numArr(cl.atuR, 12),
    meses: arr(cl.meses, x => ({ mes: str(x.mes, 40), sensacao: str(x.sensacao, 200), ranking: str(x.ranking, 40), efeito: str(x.efeito, 300) }), 12),
    prevPeriodo: str(cl.prevPeriodo, 80), prevTexto: str(cl.prevTexto, 400), prevEfeito: num(cl.prevEfeito), prevFonte: str(cl.prevFonte, 200),
    imgs: [0, 1, 2].map(k => { const im = (cl.imgs || [])[k] || {}; return { l: str(im.l, 80), src: comImagens && IMGRE.test(str(im.src, 600000)) ? str(im.src, 600000) : '' }; }),
  };
  if (Array.isArray(st.eco)) b.eco = arr(st.eco, e => ({ nome: str(e.nome, 120), sc: str(e.sc, 40), br: str(e.br, 40), divulgacao: str(e.divulgacao, 40), efeito: str(e.efeito, 120), mexe: sna(e.mexe) }), 20);
  b.focus = st.focus?.em ? { em: str(st.focus.em, 10), base: str(st.focus.base, 10), nomes: (Array.isArray(st.focus.nomes) ? st.focus.nomes : []).slice(0, 20).map((x: unknown) => str(x, 120)),
    ...(st.focus.boletim ? { boletim: str(st.focus.boletim, 10) } : {}), ...(st.focus.textoPib ? { textoPib: str(st.focus.textoPib, 400), textoRel: str(st.focus.textoRel, 10) } : {}) } : null;
  const g = st.gd || {};
  b.gd = { mw: num(g.mw), mwMes: num(g.mwMes), comp: num(g.comp), compProj: num(g.compProj), saldo: num(g.saldo), tarifa: num(g.tarifa), efeito: num(g.efeito), reg: str(g.reg) };
  const a = st.acl || {};
  b.acl = { part: num(a.part), partAnt: num(a.partAnt), ucs: num(a.ucs), gwh: num(a.gwh), obs: str(a.obs, 400) };
  const rs = st.riscos || {};
  b.riscos = { contr: num(rs.contr), limInf: num(rs.limInf) ?? 100, limite: num(rs.limite) ?? 105, pb: num(rs.pb), pbPeriodo: str(rs.pbPeriodo, 60), alertas: arr(rs.alertas, x => ({ texto: str(x.texto, 600), revisao: !!x.revisao }), 12) };
  b.marcos = arr(st.marcos, x => ({ data: str(x.data, 20), evento: str(x.evento, 200), relevancia: str(x.relevancia, 120) }), 20);
  b.nota = st.nota == null ? NOTA_PADRAO : str(st.nota, 4000);
  b.assin = { nome: str(st.assin?.nome, 120), cargo: str(st.assin?.cargo, 120) };
  const { prev: _p, v0: _v, ...semPrev } = b;
  return semPrev;
}
/** Report anterior guardado dentro do atual (sem imagens e sem o anterior dele). */
export const cleanSnap = (st: unknown): PrevSnap => limpar(st, false);
export function cleanV0Snap(v: any): V0Snap | null {
  if (!v || typeof v !== 'object' || !v.state || !num(v.ano)) return null;
  return { ano: num(v.ano) as number, versao: num(v.versao) ?? 0, aprovadoEm: str(v.aprovadoEm, 40), aprovadoPor: str(v.aprovadoPor, 120), state: limpar(v.state, false) };
}
export function cleanState(st: any): ReportState {
  const o = st && typeof st === 'object' ? st : {};
  return { ...limpar(st, true), prev: o.prev ? cleanSnap(o.prev) : null, v0: cleanV0Snap(o.v0) };
}
/** Novo report a partir de outro: copia os dados e guarda o anterior para comparação. */
export function proximoDe(base: ReportState, o: { data: string; numero?: N; tipo?: TipoRel; serieAno?: number }): ReportState {
  const st = cleanState(JSON.parse(JSON.stringify(base)));
  const { prev: _p, v0: _v, ...snap } = cleanState(JSON.parse(JSON.stringify(base)));
  snap.clima.imgs = snap.clima.imgs.map(im => ({ ...im, src: '' }));
  st.prev = snap;
  st.cfg.data = o.data;
  st.cfg.numero = o.numero ?? null;
  st.cfg.tipo = o.tipo ?? 'semanal';
  st.cfg.serieAno = o.serieAno ?? st.cfg.serieAno;
  st.mudou = { bullets: ['', '', ''], obs: {} };
  st.premissas = st.premissas.map(p => ({ ...p, alterada: '' }));
  st.eco = st.eco.map(e => ({ ...e, mexe: '' }));
  return st;
}
export const emptyNums = nul;

/* ---------- mescla de edição desatualizada ---------- */
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const SECAO_L: Record<string, string> = {
  cfg: 'Cabeçalho', semaforo: 'Semáforo', mudou: 'O que mudou', merc: 'Mercado', premissas: 'Premissas', cenarios: 'Cenários',
  carga: 'Realizado x projetado', fat: 'Realizado x projetado', rec: 'Receita tarifária', clima: 'Clima', eco: 'Economia', focus: 'Economia',
  gd: 'Geração distribuída', acl: 'Mercado livre', riscos: 'Contratação', parcelab: 'Parcela B + perdas', marcos: 'Próximos marcos', nota: 'Nota metodológica', assin: 'Assinatura',
};
/** Nota sugerida ao salvar: as seções que mudaram desde a versão aberta. */
export function resumoAlteracoes(antes: ReportState | null, agora: ReportState): string {
  if (!antes) return '';
  const a = antes as any, b = agora as any, nomes: string[] = [];
  for (const k of Object.keys(SECAO_L)) {
    if (igual(a[k], b[k])) continue;
    let nome = SECAO_L[k];
    if (k === 'focus' || (k === 'eco' && !igual(a.focus, b.focus))) nome = 'Economia (Focus atualizado)';
    if (k === 'mudou') nome = igual(a.mudou?.bullets, b.mudou?.bullets) ? 'O que mudou' : 'Leitura da semana (bullets)';
    if (!nomes.includes(nome)) nomes.push(nome);
  }
  if (nomes.includes('Economia (Focus atualizado)')) nomes.splice(nomes.indexOf('Economia'), nomes.includes('Economia') ? 1 : 0);
  if (!nomes.length) return '';
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0];
  return `Alterado: ${lista}.`;
}

function mescla(base: any, meu: any, deles: any, prefere: 'meu' | 'deles', caminho: string, conflitos: Set<string>): any {
  if (igual(meu, base)) return deles;          // não mexi: fica a versão nova
  if (igual(deles, base) || igual(meu, deles)) return meu; // só eu mexi (ou mexemos igual)
  const obj = (x: any) => x && typeof x === 'object';
  if (obj(base) && obj(meu) && obj(deles) && Array.isArray(meu) === Array.isArray(deles) && Array.isArray(base) === Array.isArray(meu)
    && (!Array.isArray(meu) || (meu.length === deles.length && meu.length === base.length))) {
    const out: any = Array.isArray(meu) ? [] : {};
    for (const k of new Set([...Object.keys(base), ...Object.keys(meu), ...Object.keys(deles)])) out[k] = mescla(base[k], meu[k], deles[k], prefere, caminho === 'riscos' && k.startsWith('pb') ? 'parcelab' : caminho || k, conflitos);
    return out;
  }
  conflitos.add(caminho);
  return prefere === 'meu' ? meu : deles;
}
/**
 * Aplica as alterações que fiz sobre uma versão antiga (base) por cima da versão mais nova (deles).
 * Campos que só eu mudei entram; os que só a outra pessoa mudou ficam; nos que os dois mudaram vale `prefere`.
 */
export function mesclarEdicao(base: ReportState, meu: ReportState, deles: ReportState, prefere: 'meu' | 'deles' = 'meu') {
  const conflitos = new Set<string>();
  const out = mescla({ ...base, prev: null, v0: null }, { ...meu, prev: null, v0: null }, { ...deles, prev: null, v0: null }, prefere, '', conflitos) as ReportState;
  out.prev = deles.prev; out.v0 = deles.v0;
  return { estado: cleanState(out), conflitos: [...new Set([...conflitos].map(k => SECAO_L[k] || k))], mudou: !igual(cleanState(out), deles) };
}
