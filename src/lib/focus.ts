// Expectativas do boletim Focus, lidas direto da API de dados abertos do Banco Central (Olinda).
// Regra da atualização: toda quinta-feira às 20h (Brasília) o relatório passa a usar a pesquisa mais
// recente já publicada. O Focus sai na segunda com a pesquisa até a sexta anterior; por isso, na
// quinta a pesquisa usada é a da sexta da semana anterior. Assim todos veem os mesmos números até a
// quinta seguinte, sem servidor nem tarefa agendada.
import { ReportState, fmtD, isoHoje, nf, somaDias } from './model';

const API = 'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais';
const HORA = 20, ESPERA_MS = 6000;

export interface LinhaFocus { Indicador: string; Data: string; DataReferencia: string; Mediana: number }

/** "PIB 2027 – Focus" → PIB Total de 2027. Só linhas com "Focus", indicador conhecido e ano no nome. */
export function chaveFocus(nome: string): { ind: string; ano: string } | null {
  const t = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), ano = /\b(20\d\d)\b/.exec(t)?.[1];
  if (!ano || !t.includes('focus')) return null;
  const ind = /\bpib\b/.test(t) ? 'PIB Total' : /\bipca\b/.test(t) ? 'IPCA' : /\bselic\b/.test(t) ? 'Selic' : /cambio|dolar/.test(t) ? 'Câmbio' : null;
  return ind ? { ind, ano } : null;
}

/** Quinta-feira da última atualização (até a data do report) e a sexta-feira da pesquisa usada. */
export function semanaFocus(dataReport: string, agora = new Date()) {
  const br = new Date(agora.getTime() - 3 * 36e5); // horário de Brasília
  let dia = br.toISOString().slice(0, 10);
  if (br.getUTCDay() === 4 && br.getUTCHours() < HORA) dia = somaDias(dia, -1);
  if (dataReport && dataReport < dia) dia = dataReport;
  const [y, m, d] = dia.split('-').map(Number), sem = new Date(y, m - 1, d).getDay();
  const em = somaDias(dia, -((sem + 3) % 7));
  return { em, ate: somaDias(em, -6) };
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
    const ant = valor(k.ind, k.ano, somaDias(ate, -7)), br = fmt(v.Mediana), antes = ant ? fmt(ant.Mediana) : br;
    nomes.push(e.nome);
    if (v.Data > base) base = v.Data;
    // Pesquisa de sexta; o boletim é publicado na segunda seguinte.
    return { ...e, br, divulgacao: fmtD(somaDias(v.Data, 3)), efeito: antes === br || !ant ? '' : `Revisão para ${v.Mediana > ant.Mediana ? 'cima' : 'baixo'} (era ${antes} na semana anterior)` };
  });
  return nomes.length ? { ...S, eco, focus: { em, base, nomes } } : S;
}

/** Report ainda não enviado: usa o Focus da última quinta-feira. Sem resposta do BCB, mantém o que está salvo. */
export async function comFocus(S: ReportState): Promise<ReportState> {
  if (!S.eco.some(e => chaveFocus(e.nome))) return S;
  const { em, ate } = semanaFocus(S.cfg.data || isoHoje(new Date()));
  try { return aplicarFocus(S, await buscar(ate), em, ate); } catch { return S; }
}

export const textoFocus = (S: ReportState) => (S.focus ? `Focus (BCB): boletim de ${fmtD(somaDias(S.focus.base, 3))}, com a pesquisa de ${fmtD(S.focus.base)}.` : '');
