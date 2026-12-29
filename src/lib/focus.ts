// Expectativas do boletim Focus, lidas direto da API de dados abertos do Banco Central (Olinda).
// Regra da atualização: toda terça-feira às 9h (Brasília) o relatório passa a usar a pesquisa mais
// recente já publicada. O Focus sai na segunda com a pesquisa da sexta anterior; por isso, na terça
// a pesquisa usada é a da sexta-feira anterior. Assim todos veem os mesmos números até a terça
// seguinte, sem servidor nem tarefa agendada. O botão "Atualizar fontes" busca na hora, se preciso.
import { ReportState, fmtD, isoHoje, nf, somaDias } from './model';

const API = 'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais';
const HORA = 9, ESPERA_MS = 6000;

export interface LinhaFocus { Indicador: string; Data: string; DataReferencia: string; Mediana: number }

/** "PIB 2027 – Focus" → PIB Total de 2027. Só linhas com "Focus", indicador conhecido e ano no nome. */
export function chaveFocus(nome: string): { ind: string; ano: string } | null {
  const t = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), ano = /\b(20\d\d)\b/.exec(t)?.[1];
  if (!ano || !t.includes('focus')) return null;
  const ind = /\bpib\b/.test(t) ? 'PIB Total' : /\bipca\b/.test(t) ? 'IPCA' : /\bselic\b/.test(t) ? 'Selic' : /cambio|dolar/.test(t) ? 'Câmbio' : null;
  return ind ? { ind, ano } : null;
}

/** Terça-feira da última atualização (até a data do report) e a sexta-feira da pesquisa usada. */
export function semanaFocus(dataReport: string, agora = new Date()) {
  const br = new Date(agora.getTime() - 3 * 36e5); // horário de Brasília
  let dia = br.toISOString().slice(0, 10);
  if (br.getUTCDay() === 2 && br.getUTCHours() < HORA) dia = somaDias(dia, -1);
  if (dataReport && dataReport < dia) dia = dataReport;
  const [y, m, d] = dia.split('-').map(Number), sem = new Date(y, m - 1, d).getDay();
  const em = somaDias(dia, -((sem + 5) % 7));
  return { em, ate: somaDias(em, -4) };
}

/** Sexta-feira da pesquisa do último boletim já publicado (o boletim sai na segunda seguinte). */
export function ultimoBoletim(agora = new Date()) {
  const br = new Date(agora.getTime() - 3 * 36e5);
  let dia = br.toISOString().slice(0, 10);
  for (let i = 0; i < 7; i++) {
    const [y, m, d] = dia.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() === 1) break;
    dia = somaDias(dia, -1);
  }
  return somaDias(dia, -3);
}

/** Feriados nacionais e dias sem expediente bancário (Carnaval), em que o BCB não publica o boletim. */
function feriados(ano: number): Set<string> {
  // Páscoa (algoritmo de Meeus) para as datas móveis.
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  const pascoa = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(x => `${ano}-${x}`);
  return new Set([...fixos, somaDias(pascoa, -48), somaDias(pascoa, -47), somaDias(pascoa, -2), somaDias(pascoa, 60)]);
}
const diaSemana = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

/** Data do boletim: primeira segunda-feira depois da pesquisa; em feriado, o dia útil seguinte. */
export function dataBoletim(pesquisa: string): string {
  let dia = somaDias(pesquisa, 1);
  while (diaSemana(dia) !== 1) dia = somaDias(dia, 1);
  while (diaSemana(dia) === 0 || diaSemana(dia) === 6 || feriados(Number(dia.slice(0, 4))).has(dia)) dia = somaDias(dia, 1);
  return dia;
}

export function urlFocus(ate: string) {
  const ind = ['PIB Total', 'IPCA', 'Selic', 'Câmbio'].map(i => `Indicador eq '${i}'`).join(' or ');
  const f = `Data ge '${somaDias(ate, -21)}' and Data le '${ate}' and baseCalculo eq 0 and (${ind})`;
  return `${API}?$filter=${encodeURIComponent(f)}&$orderby=${encodeURIComponent('Data desc')}&$top=2000&$select=Indicador,Data,DataReferencia,Mediana&$format=json`;
}

const cache = new Map<string, Promise<LinhaFocus[]>>();
function buscar(ate: string): Promise<LinhaFocus[]> {
  let p = cache.get(ate);
  if (!p) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ESPERA_MS);
    p = fetch(urlFocus(ate), { signal: ctl.signal })
      .then(r => { if (!r.ok) throw new Error(`BCB ${r.status}`); return r.json(); })
      .then(j => (Array.isArray(j?.value) ? j.value : []) as LinhaFocus[])
      .finally(() => clearTimeout(t));
    cache.set(ate, p);
    p.catch(() => cache.delete(ate)); // falhou: tenta de novo na próxima abertura
  }
  return p;
}

/** Preenche as linhas do Focus. Indicador sem valor na pesquisa fica como está. */
export function aplicarFocus(S: ReportState, linhas: LinhaFocus[], em: string, ate: string): ReportState {
  const valor = (ind: string, ano: string, limite: string) => linhas
    .filter(l => l.Indicador === ind && l.DataReferencia === ano && l.Data <= limite && isFinite(l.Mediana))
    .reduce<LinhaFocus | null>((a, l) => (!a || l.Data > a.Data ? l : a), null);
  const nomes: string[] = [];
  let base = '';
  const pib: { ano: string; br: string; antes: string | null }[] = [];
  const eco = S.eco.map(e => {
    const k = chaveFocus(e.nome), v = k && valor(k.ind, k.ano, ate);
    if (!k || !v) return e;
    const fmt = (x: number) => (k.ind === 'Câmbio' ? `R$ ${nf(x, 2)}` : `${nf(x, 2)}%`);
    // Compara com o valor do report anterior; sem ele, com a pesquisa da semana anterior.
    const doPrev = S.prev?.eco.find(x => x.nome === e.nome && x.br)?.br;
    const ant = valor(k.ind, k.ano, somaDias(ate, -7)), br = fmt(v.Mediana);
    const antes = doPrev || (ant ? fmt(ant.Mediana) : br);
    const num = (s: string) => Number(s.replace(/[^\d,-]/g, '').replace(',', '.'));
    nomes.push(e.nome);
    if (v.Data > base) base = v.Data;
    if (k.ind === 'PIB Total') {
      // Boletim imediatamente anterior: a última pesquisa antes da segunda-feira da semana anterior.
      const lim = somaDias(dataBoletim(v.Data), -7);
      const pa = linhas.filter(l => l.Indicador === k.ind && l.DataReferencia === k.ano && l.Data < lim && isFinite(l.Mediana))
        .reduce<LinhaFocus | null>((x, l) => (!x || l.Data > x.Data ? l : x), null);
      pib.push({ ano: k.ano, br, antes: pa ? fmt(pa.Mediana) : null });
    }
    // Data do boletim calculada a partir da data da pesquisa que vem do BCB.
    return { ...e, br, divulgacao: fmtD(dataBoletim(v.Data)), efeito: antes === br || (!doPrev && !ant) ? '' : `Revisão para ${num(br) > num(antes) ? 'cima' : 'baixo'} (era ${antes} ${doPrev ? 'no report anterior' : 'na semana anterior'})` };
  });
  if (!nomes.length) return S;
  const boletim = dataBoletim(base);
  const textoPib = pib.sort((a, b) => a.ano.localeCompare(b.ano))
    .map(p => (!p.antes ? `PIB ${p.ano} em ${p.br}` : p.antes !== p.br ? `PIB ${p.ano} revisado para ${p.br}, ante ${p.antes} na semana anterior` : `PIB ${p.ano} estável em ${p.br}`))
    .join('; ') + (pib.length ? ' (Focus)' : '');
  // Premissa Economia: a data do Focus na fonte é sempre a do boletim; a frase do PIB é automática,
  // mas, se alguém a editou neste report, a edição fica.
  const ant = S.focus;
  const premissas = S.premissas.map(p => {
    if (p.id !== 'economia') return p;
    const fonte = /Focus/i.test(p.fonte) ? p.fonte.replace(/Focus( BCB)?( \d{2}\/\d{2}\/\d{4})?/i, `Focus BCB ${fmtD(boletim)}`)
      : [p.fonte.trim(), `Focus BCB ${fmtD(boletim)}`].filter(Boolean).join('; ');
    const editado = ant?.textoPib && ant.textoRel === S.cfg.data && p.valor.trim() && p.valor !== ant.textoPib;
    return { ...p, fonte, valor: textoPib && !editado ? textoPib : p.valor };
  });
  return { ...S, eco, premissas, focus: { em, base, nomes, boletim, ...(textoPib ? { textoPib, textoRel: S.cfg.data } : {}) } };
}

/** Report ainda não enviado: usa o Focus da última terça-feira. Sem resposta do BCB, mantém o que está salvo. */
export async function comFocus(S: ReportState): Promise<ReportState> {
  if (!S.eco.some(e => chaveFocus(e.nome))) return S;
  const sem = semanaFocus(S.cfg.data || isoHoje(new Date()));
  // Atualizado pelo botão com uma pesquisa mais nova: mantém essa pesquisa.
  const manual = S.focus?.base && S.focus.base > sem.ate ? S.focus : null;
  const em = manual ? manual.em : sem.em, ate = manual ? manual.base : sem.ate;
  try { return aplicarFocus(S, await buscar(ate), em, ate); } catch { return S; }
}

/** Botão "Atualizar fontes": usa o último boletim publicado, sem esperar a terça-feira. */
export async function atualizarFocus(S: ReportState): Promise<{ S: ReportState; msg: string }> {
  if (!S.eco.some(e => chaveFocus(e.nome))) return { S, msg: '' };
  const ate = ultimoBoletim();
  try {
    const N = aplicarFocus(S, await buscar(ate), isoHoje(new Date()), ate);
    return N.focus ? { S: N, msg: `Focus: pesquisa de ${fmtD(N.focus.base)}` } : { S, msg: 'Focus: sem dados novos' };
  } catch { return { S, msg: 'Focus: o BCB não respondeu' }; }
}

// Reports antigos (sem a data do boletim gravada) continuam como foram enviados.
export const textoFocus = (S: ReportState) => (S.focus ? `Focus (BCB): boletim de ${fmtD(S.focus.boletim || somaDias(S.focus.base, 3))}, com a pesquisa de ${fmtD(S.focus.base)}.` : '');
