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
    // Pesquisa de sexta; o boletim é publicado na segunda seguinte.
    return { ...e, br, divulgacao: fmtD(somaDias(v.Data, 3)), efeito: antes === br || (!doPrev && !ant) ? '' : `Revisão para ${num(br) > num(antes) ? 'cima' : 'baixo'} (era ${antes} ${doPrev ? 'no report anterior' : 'na semana anterior'})` };
  });
  return nomes.length ? { ...S, eco, focus: { em, base, nomes } } : S;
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

export const textoFocus = (S: ReportState) => (S.focus ? `Focus (BCB): boletim de ${fmtD(somaDias(S.focus.base, 3))}, com a pesquisa de ${fmtD(S.focus.base)}.` : '');
