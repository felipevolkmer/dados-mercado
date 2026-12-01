// Planilha Excel (.xlsx) do Report Mercado: gera o modelo e lê os dados preenchidos.
// Um .xlsx é um zip de arquivos XML; aqui só usamos o necessário (texto e número).
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';
import { MS, N, ReportState, emptyState, parseNum } from './model';

type Cel = string | number | null;
type Aba = { nome: string; linhas: Cel[][]; larguras: number[] };

const IND = ['Mensal', 'Interanual', 'Acumulado no ano', 'Acumulado 12 meses'];
const CLIMA: [keyof ReportState['clima'], string][] = [['hist', 'Média histórica'], ['ant', 'Ano anterior'], ['antR', 'Ranking ano anterior'], ['atu', 'Ano atual'], ['atuR', 'Ranking ano atual']];
const isoBr = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d);

/* ---------- montar as abas a partir do relatório ---------- */
function abas(S: ReportState): Aba[] {
  const Y = S.cfg.ano;
  return [
    { nome: 'Parâmetros', larguras: [40, 50], linhas: [
      ['Campo', 'Valor'],
      ['Título do report', S.cfg.titulo],
      ['Ano de referência', S.cfg.ano],
      ['Orçamento aprovado em', S.cfg.orcEm],
      ['Unidade do mercado', S.cfg.un],
      ['Fonte das variáveis econômicas', S.cfg.fEcon],
      ['Fonte das variáveis climáticas', S.cfg.fClima],
      ['Classificação', S.cfg.classif],
      ['Anos no histórico climático', S.clima.n],
      ['Início do histórico climático', S.clima.ini],
      ['Carga diária disponível até (dd/mm/aaaa)', isoBr(S.txt.carga)],
      ['Indústria: mês de referência', S.ind.mes],
      ['Indústria: link da fonte', S.ind.link],
    ] },
    { nome: 'Mercado', larguras: [30, 20, 12, 12, 12], linhas: [
      ['Cenário', 'Realizado até', Y - 1, Y, Y + 1],
      ...S.merc.map(m => [m.nome, m.ate, ...m.v]),
    ] },
    { nome: 'Receita', larguras: [10, 14, 14, 14], linhas: [
      ['Mês', 'Orçamento', 'Realizado', 'Projeção'],
      ...MS.map((m, i) => [m, S.rec.orc[i], S.rec.real[i], S.rec.proj[i]]),
    ] },
    { nome: 'Clima', larguras: [10, 16, 14, 20, 14, 20], linhas: [
      ['Mês', ...CLIMA.map(c => c[1])],
      ...MS.map((m, i) => [m, ...CLIMA.map(([k]) => (S.clima[k] as N[])[i])]),
    ] },
    { nome: 'Indústria', larguras: [24, 12, 12], linhas: [
      ['Variação (%)', 'SC', 'Brasil'],
      ...IND.map((l, i) => [l, S.ind.sc[i], S.ind.br[i]]),
    ] },
    { nome: 'Textos', larguras: [30, 100], linhas: [
      ['Campo', 'Texto'],
      ['Contexto econômico', S.ind.ctx],
      ['Anomalia: título', S.anom.titulo],
      ['Anomalia: premissa', S.anom.premissa],
      ['Anomalia: fonte', S.anom.fonte],
      ['Parágrafo final', S.txt.fech],
    ] },
  ];
}

/* ---------- escrever .xlsx ---------- */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

function folha(a: Aba) {
  const rows = a.linhas.map((l, r) => `<row r="${r + 1}">${l.map((v, c) => {
    const ref = `${colL(c)}${r + 1}`, s = r === 0 ? ' s="1"' : '';
    if (v == null || v === '') return r === 0 ? `<c r="${ref}"${s}/>` : '';
    return typeof v === 'number' ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols = a.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
}

/** Gera o .xlsx com os dados do relatório (serve de modelo para preencher). */
export function gerarPlanilha(S: ReportState): Uint8Array {
  const A = abas(S), ns = 'http://schemas.openxmlformats.org';
  const f: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${A.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${A.map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships">${A.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${A.length + 1}" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B3550"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`),
  };
  A.forEach((a, i) => { f[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(folha(a)); });
  return zipSync(f);
}

/* ---------- ler .xlsx ---------- */
const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&');
const textos = (x: string) => unesc((x.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''));
const colN = (ref: string) => { const l = ref.replace(/\d+/g, ''); let n = 0; for (const ch of l) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

function lerAbas(bytes: Uint8Array): Record<string, Cel[][]> {
  let z: Record<string, Uint8Array>;
  try { z = unzipSync(bytes); } catch { throw new Error('O arquivo não é uma planilha .xlsx válida.'); }
  const t = (p: string) => (z[p] ? strFromU8(z[p]) : '');
  const wb = t('xl/workbook.xml');
  if (!wb) throw new Error('O arquivo não é uma planilha .xlsx válida.');
  const rels: Record<string, string> = {};
  for (const m of t('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /Id="([^"]+)"/.exec(m[0])?.[1], tg = /Target="([^"]+)"/.exec(m[0])?.[1];
    if (id && tg) rels[id] = tg.replace(/^\/?xl\//, '').replace(/^\//, '');
  }
  const ss = (t('xl/sharedStrings.xml').match(/<si>[\s\S]*?<\/si>/g) || []).map(textos);
  const out: Record<string, Cel[][]> = {};
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const nome = unesc(/name="([^"]+)"/.exec(m[0])?.[1] || ''), rid = /r:id="([^"]+)"/.exec(m[0])?.[1] || '';
    const xml = t('xl/' + (rels[rid] || ''));
    const linhas: Cel[][] = [];
    for (const r of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      const ri = Number(/r="(\d+)"/.exec(r[1])?.[1] || linhas.length + 1) - 1, lin: Cel[] = [];
      let ci = 0;
      for (const c of r[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+\d+)"/.exec(c[1])?.[1]; if (ref) ci = colN(ref);
        const tp = /t="([^"]+)"/.exec(c[1])?.[1], body = c[2] || '', v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
        let val: Cel = null;
        if (tp === 's') val = v != null ? ss[Number(v)] ?? '' : null;
        else if (tp === 'inlineStr') val = textos(body);
        else if (tp === 'str' || tp === 'e') val = v != null ? unesc(v) : null;
        else if (tp === 'b') val = v === '1' ? 'VERDADEIRO' : 'FALSO';
        else if (v != null && v !== '') val = Number(v);
        lin[ci++] = val;
      }
      linhas[ri] = lin;
    }
    out[nome.trim().toLowerCase()] = Array.from(linhas, l => l || []);
  }
  return out;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const numero = (v: Cel): N => (v == null || v === '' ? null : typeof v === 'number' ? v : parseNum(String(v)));
const texto = (v: Cel) => (v == null ? '' : String(v).trim());
/** Data vinda do Excel: número de série, dd/mm/aaaa ou aaaa-mm-dd → aaaa-mm-dd. */
function data(v: Cel): string {
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.toISOString().slice(0, 10); }
  const s = texto(v), m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

/** Lê a planilha no formato do modelo. Devolve o relatório e avisos do que não foi encontrado. */
export function lerPlanilha(bytes: Uint8Array): { estado: ReportState; avisos: string[] } {
  const A = lerAbas(bytes), S = emptyState(), avisos: string[] = [];
  const aba = (n: string) => { const a = A[n.toLowerCase()] ?? A[semAcento(n)] ?? Object.entries(A).find(([k]) => semAcento(k) === semAcento(n))?.[1]; if (!a) avisos.push(`Aba “${n}” não encontrada.`); return a; };
  const porRotulo = (linhas: Cel[][]) => { const m: Record<string, Cel> = {}; linhas.slice(1).forEach(l => { if (l[0] != null) m[semAcento(String(l[0]))] = l[1] ?? null; }); return m; };
  const mesIdx = (v: Cel, i: number) => { const s = semAcento(texto(v)).slice(0, 3), k = MS.findIndex(m => semAcento(m) === s); return k >= 0 ? k : i; };

  const p = aba('Parâmetros');
  if (p) {
    const m = porRotulo(p), g = (k: string) => m[semAcento(k)] ?? null;
    if (texto(g('Título do report'))) S.cfg.titulo = texto(g('Título do report'));
    const ano = numero(g('Ano de referência')); if (ano && ano > 1999 && ano < 2100) S.cfg.ano = Math.round(ano);
    S.cfg.orcEm = texto(g('Orçamento aprovado em'));
    if (texto(g('Unidade do mercado'))) S.cfg.un = texto(g('Unidade do mercado'));
    S.cfg.fEcon = texto(g('Fonte das variáveis econômicas'));
    S.cfg.fClima = texto(g('Fonte das variáveis climáticas'));
    if (texto(g('Classificação'))) S.cfg.classif = texto(g('Classificação'));
    const n = numero(g('Anos no histórico climático')); if (n) S.clima.n = Math.round(n);
    const ini = numero(g('Início do histórico climático')); if (ini) S.clima.ini = Math.round(ini);
    S.txt.carga = data(g('Carga diária disponível até (dd/mm/aaaa)'));
    S.ind.mes = texto(g('Indústria: mês de referência'));
    S.ind.link = texto(g('Indústria: link da fonte'));
  }
  const me = aba('Mercado');
  if (me) me.slice(1, 4).forEach((l, k) => { S.merc[k] = { nome: texto(l[0]) || S.merc[k].nome, ate: texto(l[1]), v: [numero(l[2] ?? null), numero(l[3] ?? null), numero(l[4] ?? null)] }; });
  const re = aba('Receita');
  if (re) re.slice(1, 13).forEach((l, i) => { const k = mesIdx(l[0], i); S.rec.orc[k] = numero(l[1] ?? null); S.rec.real[k] = numero(l[2] ?? null); S.rec.proj[k] = numero(l[3] ?? null); });
  const cl = aba('Clima');
  if (cl) cl.slice(1, 13).forEach((l, i) => { const k = mesIdx(l[0], i); CLIMA.forEach(([c], j) => { (S.clima[c] as N[])[k] = numero(l[j + 1] ?? null); }); });
  const ind = aba('Indústria');
  if (ind) ind.slice(1, 5).forEach((l, i) => { S.ind.sc[i] = numero(l[1] ?? null); S.ind.br[i] = numero(l[2] ?? null); });
  const tx = aba('Textos');
  if (tx) {
    const m = porRotulo(tx), g = (k: string) => texto(m[semAcento(k)] ?? null);
    S.ind.ctx = g('Contexto econômico'); S.anom.titulo = g('Anomalia: título'); S.anom.premissa = g('Anomalia: premissa'); S.anom.fonte = g('Anomalia: fonte');
    if (g('Parágrafo final')) S.txt.fech = g('Parágrafo final');
  }
  const algum = [...S.merc.flatMap(m => m.v), ...S.rec.orc, ...S.rec.real, ...S.clima.hist].some(v => v != null);
  if (!algum) throw new Error('Não encontrei números na planilha. Use o modelo (botão “Baixar modelo”) e mantenha os nomes das abas.');
  return { estado: S, avisos };
}
