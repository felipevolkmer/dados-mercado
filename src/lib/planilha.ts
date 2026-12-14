// Planilha Excel (.xlsx) do Report Mercado semanal, em layout fixo: gera o modelo
// (já preenchido com os dados de um report) e lê os dados preenchidos.
// Um .xlsx é um zip de arquivos XML; aqui só usamos o necessário (texto e número).
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';
import { MS, N, PREMISSAS_PADRAO, ReportState, SEMS, Sem, SNA, emptyState, parseNum } from './model';

type Cel = string | number | null;
type Aba = { nome: string; linhas: Cel[][]; larguras: number[] };

const CLIMA: [keyof ReportState['clima'], string][] = [['hist', 'Média histórica'], ['ant', 'Ano anterior'], ['antR', 'Ranking ano anterior'], ['atu', 'Ano atual'], ['atuR', 'Ranking ano atual']];
const isoBr = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d);
const snaTxt = (v: SNA) => (v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : '');
const kv = (nome: string, pares: [string, Cel][], larg = [44, 70]): Aba => ({ nome, larguras: larg, linhas: [['Campo', 'Valor'], ...pares.map(([k, v]) => [k, v])] });

/* ---------- montar as abas a partir do relatório ---------- */
function abas(S: ReportState): Aba[] {
  const Y = S.cfg.ano;
  return [
    kv('Cabeçalho', [
      ['Título', S.cfg.titulo], ['Data do report (dd/mm/aaaa)', isoBr(S.cfg.data)], ['Dados atualizados até (dd/mm/aaaa)', isoBr(S.cfg.dataBase)],
      ['Ano de referência', S.cfg.ano], ['Receita realizada até (mês 1 a 12)', S.cfg.ref], ['Unidade do mercado', S.cfg.un],
      ['Semáforo mercado (OK, ESTÁVEL, ATENÇÃO, CRÍTICO)', S.semaforo.mercado], ['Semáforo receita', S.semaforo.receita], ['Semáforo contratação', S.semaforo.contratacao],
    ]),
    kv('Mercado', [
      [`Mercado ${Y} oficial (GWh)`, S.merc.ano], [`Variação ${Y} (%)`, S.merc.anoVar], [`Mercado ${Y + 1} oficial (GWh)`, S.merc.prox], [`Variação ${Y + 1} (%)`, S.merc.proxVar], ['Cenário aprovado em', S.merc.aprovado],
    ]),
    { nome: 'Cenários', larguras: [30, 16, 16, 14], linhas: [['Cenário', 'Data-base', 'Mercado (GWh)', `Var. vs ${Y - 1} (%)`], ...S.cenarios.map(c => [c.nome, c.dataBase, c.gwh, c.vari])] },
    { nome: 'Premissas', larguras: [28, 60, 36, 12], linhas: [['Premissa', 'Valor vigente', 'Fonte / data', 'Alterada? (Sim/Não)'], ...S.premissas.map(p => [p.nome, p.valor, p.fonte, snaTxt(p.alterada)])] },
    kv('Realizado', [
      ['Carga do mês acumulada – projetada (MWh)', S.carga.proj], ['Carga do mês acumulada – realizada (MWh)', S.carga.real],
      ['Último mês faturado (ex.: nov/26)', S.fat.mes], ['Mercado faturado – projetado (GWh)', S.fat.proj], ['Mercado faturado – realizado (GWh)', S.fat.real],
      ['Dias faturados – projetado', S.fat.diasProj], ['Dias faturados – realizado', S.fat.diasReal],
    ]),
    { nome: 'Receita', larguras: [10, 14, 14, 14], linhas: [['Mês', 'Orçamento', 'Realizado', 'Projeção'], ...MS.map((m, i) => [m, S.rec.orc[i], S.rec.real[i], S.rec.proj[i]])] },
    { nome: 'Clima', larguras: [10, 16, 14, 20, 14, 20], linhas: [['Mês', ...CLIMA.map(c => c[1])], ...MS.map((m, i) => [m, ...CLIMA.map(([k]) => (S.clima[k] as N[])[i])])] },
    { nome: 'Clima – meses', larguras: [14, 30, 16, 50], linhas: [['Mês', 'Sensação térmica vs média', 'Ranking', 'Efeito no mercado'], ...S.clima.meses.map(m => [m.mes, m.sensacao, m.ranking, m.efeito])] },
    kv('Clima – previsão', [
      ['Período da previsão', S.clima.prevPeriodo], ['Previsão', S.clima.prevTexto], ['Efeito estimado (GWh)', S.clima.prevEfeito], ['Fonte / data', S.clima.prevFonte],
      ['Anos no histórico', S.clima.n], ['Início do histórico', S.clima.ini],
    ]),
    { nome: 'Economia', larguras: [36, 12, 12, 14, 24, 14], linhas: [['Indicador', 'SC', 'Brasil', 'Divulgação', 'Efeito na projeção', 'Mexe na projeção? (Sim/Não)'], ...S.eco.map(e => [e.nome, e.sc, e.br, e.divulgacao, e.efeito, snaTxt(e.mexe)])] },
    kv('GD', [
      ['Potência instalada (MW)', S.gd.mw], ['Acréscimo no mês (MW)', S.gd.mwMes], ['Energia compensada no mês (GWh)', S.gd.comp], ['Energia compensada projetada (GWh)', S.gd.compProj],
      ['Saldo de créditos (MWh)', S.gd.saldo], ['Tarifa B1 sem tributos (R$/kWh)', S.gd.tarifa], ['Efeito sobre o mercado faturado (GWh)', S.gd.efeito], ['Regulatório', S.gd.reg],
    ]),
    kv('ACL', [['Participação do ACL na energia faturada (%)', S.acl.part], ['Participação no mês anterior (%)', S.acl.partAnt], ['Migrações no mês (UCs)', S.acl.ucs], ['Migrações no mês (GWh/ano)', S.acl.gwh], ['Observação', S.acl.obs]]),
    kv('Riscos', [['Contratação (%)', S.riscos.contr], ['Limite inferior de contratação (%)', S.riscos.limInf], ['Limite superior de contratação (%)', S.riscos.limite], ['Parcela B + perdas vs orçamento (R$ mi)', S.riscos.pb], ['Período da Parcela B (ex.: jan–out/26)', S.riscos.pbPeriodo]]),
    { nome: 'Alertas', larguras: [90, 26], linhas: [['Alerta', 'Pode exigir revisão de cenário? (Sim/Não)'], ...S.riscos.alertas.map(a => [a.texto, a.revisao ? 'Sim' : 'Não'])] },
    { nome: 'Marcos', larguras: [16, 50, 30], linhas: [['Data (dd/mm/aaaa)', 'Evento', 'Relevância'], ...S.marcos.map(m => [isoBr(m.data), m.evento, m.relevancia])] },
    kv('Textos', [
      ['Leitura 1', S.mudou.bullets[0] || ''], ['Leitura 2', S.mudou.bullets[1] || ''], ['Leitura 3', S.mudou.bullets[2] || ''], ['Observação da receita', S.rec.obs],
      ['Nota metodológica', S.nota], ['Assinatura – nome', S.assin.nome], ['Assinatura – cargo', S.assin.cargo],
    ], [30, 100]),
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
  const aba = (n: string, aviso = true) => { const a = A[n.toLowerCase()] ?? Object.entries(A).find(([k]) => semAcento(k) === semAcento(n))?.[1]; if (!a && aviso) avisos.push(`Aba “${n}” não encontrada.`); return a; };
  /** Aba campo/valor: busca pelo começo do rótulo (sem acento). */
  const kvs = (n: string) => {
    const linhas = aba(n); if (!linhas) return null;
    const m = linhas.slice(1).filter(l => l[0] != null).map(l => [semAcento(String(l[0])), l[1] ?? null] as [string, Cel]);
    return (k: string) => m.find(([r]) => r.startsWith(semAcento(k)))?.[1] ?? null;
  };
  const tabela = (n: string, aviso = true) => (aba(n, aviso) || []).slice(1).filter(l => l.some(c => c != null && c !== ''));
  const mesIdx = (v: Cel, i: number) => { const s = semAcento(texto(v)).slice(0, 3), k = MS.findIndex(m => semAcento(m) === s); return k >= 0 ? k : i; };
  const sna = (v: Cel): SNA => { const t = semAcento(texto(v)); return t.startsWith('s') ? 'sim' : t.startsWith('n') ? 'nao' : ''; };
  const sem = (v: Cel, d: Sem): Sem => { const t = texto(v).toUpperCase().normalize('NFC'); return SEMS.find(x => x === t || semAcento(x) === semAcento(t)) ?? d; };
  const pos = (v: Cel, lo: number, hi: number) => { const x = numero(v); return x != null && x >= lo && x <= hi ? Math.round(x) : null; };

  const cab = kvs('Cabeçalho');
  if (cab) {
    if (texto(cab('Título'))) S.cfg.titulo = texto(cab('Título'));
    S.cfg.data = data(cab('Data do report')) || S.cfg.data;
    S.cfg.dataBase = data(cab('Dados atualizados'));
    S.cfg.ano = pos(cab('Ano de referência'), 2000, 2100) ?? S.cfg.ano;
    S.cfg.ref = pos(cab('Receita realizada'), 1, 12) ?? S.cfg.ref;
    if (texto(cab('Unidade'))) S.cfg.un = texto(cab('Unidade'));
    S.semaforo = { mercado: sem(cab('Semáforo mercado'), 'ESTÁVEL'), receita: sem(cab('Semáforo receita'), 'OK'), contratacao: sem(cab('Semáforo contratação'), 'OK') };
  }
  const me = aba('Mercado');
  if (me) {
    const v = (i: number) => numero(me[i]?.[1] ?? null);
    S.merc = { ano: v(1), anoVar: v(2), prox: v(3), proxVar: v(4), aprovado: texto(me[5]?.[1] ?? null) };
  }
  const ce = tabela('Cenários', false);
  if (ce.length) S.cenarios = ce.slice(0, 12).map(l => ({ nome: texto(l[0]), dataBase: texto(l[1] ?? null), gwh: numero(l[2] ?? null), vari: numero(l[3] ?? null) }));
  const pr = tabela('Premissas');
  if (pr.length) S.premissas = pr.slice(0, 30).map((l, i) => {
    const nome = texto(l[0]), padrao = PREMISSAS_PADRAO.find(([, n]) => semAcento(n) === semAcento(nome));
    return { id: padrao ? padrao[0] : `p${i}-${semAcento(nome).replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`, nome, valor: texto(l[1] ?? null), fonte: texto(l[2] ?? null), alterada: sna(l[3] ?? null) };
  });
  const re = kvs('Realizado');
  if (re) {
    S.carga = { proj: numero(re('Carga do mês acumulada – projetada')), real: numero(re('Carga do mês acumulada – realizada')) };
    S.fat = { mes: texto(re('Último mês faturado')), proj: numero(re('Mercado faturado – projetado')), real: numero(re('Mercado faturado – realizado')), diasProj: numero(re('Dias faturados – projetado')), diasReal: numero(re('Dias faturados – realizado')) };
  }
  const rc = aba('Receita');
  if (rc) rc.slice(1, 13).forEach((l, i) => { const k = mesIdx(l[0], i); S.rec.orc[k] = numero(l[1] ?? null); S.rec.real[k] = numero(l[2] ?? null); S.rec.proj[k] = numero(l[3] ?? null); });
  const cl = aba('Clima');
  if (cl) cl.slice(1, 13).forEach((l, i) => { const k = mesIdx(l[0], i); CLIMA.forEach(([c], j) => { (S.clima[c] as N[])[k] = numero(l[j + 1] ?? null); }); });
  S.clima.meses = tabela('Clima – meses', false).slice(0, 12).map(l => ({ mes: texto(l[0]), sensacao: texto(l[1] ?? null), ranking: texto(l[2] ?? null), efeito: texto(l[3] ?? null) }));
  const cp = kvs('Clima – previsão');
  if (cp) {
    S.clima.prevPeriodo = texto(cp('Período')); S.clima.prevTexto = texto(cp('Previsão')); S.clima.prevEfeito = numero(cp('Efeito')); S.clima.prevFonte = texto(cp('Fonte'));
    S.clima.n = pos(cp('Anos no histórico'), 1, 200) ?? S.clima.n; S.clima.ini = pos(cp('Início do histórico'), 1900, 2100) ?? S.clima.ini;
  }
  const ec = tabela('Economia');
  if (ec.length) S.eco = ec.slice(0, 20).map(l => ({ nome: texto(l[0]), sc: texto(l[1] ?? null), br: texto(l[2] ?? null), divulgacao: texto(l[3] ?? null), efeito: texto(l[4] ?? null), mexe: sna(l[5] ?? null) }));
  const gd = kvs('GD');
  if (gd) S.gd = { mw: numero(gd('Potência')), mwMes: numero(gd('Acréscimo')), comp: numero(gd('Energia compensada no mês')), compProj: numero(gd('Energia compensada projetada')), saldo: numero(gd('Saldo')), tarifa: numero(gd('Tarifa')), efeito: numero(gd('Efeito')), reg: texto(gd('Regulatório')) };
  const ac = kvs('ACL');
  if (ac) S.acl = { part: numero(ac('Participação do ACL')), partAnt: numero(ac('Participação no mês anterior')), ucs: numero(ac('Migrações no mês (UCs)')), gwh: numero(ac('Migrações no mês (GWh')), obs: texto(ac('Observação')) };
  const ri = kvs('Riscos');
  if (ri) S.riscos = { ...S.riscos, contr: numero(ri('Contratação')), limInf: numero(ri('Limite inferior')) ?? 100, limite: numero(ri('Limite superior')) ?? numero(ri('Limite de contratação')) ?? 105, pb: numero(ri('Parcela B + perdas')), pbPeriodo: texto(ri('Período')) };
  S.riscos.alertas = tabela('Alertas', false).slice(0, 12).map(l => ({ texto: texto(l[0]), revisao: sna(l[1] ?? null) === 'sim' }));
  S.marcos = tabela('Marcos', false).slice(0, 20).map(l => ({ data: data(l[0]) || texto(l[0]), evento: texto(l[1] ?? null), relevancia: texto(l[2] ?? null) }));
  const tx = kvs('Textos');
  if (tx) {
    S.mudou.bullets = [texto(tx('Leitura 1')), texto(tx('Leitura 2')), texto(tx('Leitura 3'))];
    S.rec.obs = texto(tx('Observação da receita'));
    if (texto(tx('Nota metodológica'))) S.nota = texto(tx('Nota metodológica'));
    S.assin = { nome: texto(tx('Assinatura – nome')), cargo: texto(tx('Assinatura – cargo')) };
  }
  const algum = [S.merc.ano, S.carga.real, ...S.rec.orc, ...S.rec.real, ...S.clima.atu].some(v => v != null);
  if (!algum) throw new Error('Não encontrei números na planilha. Use o modelo (botão “Baixar planilha”) e mantenha os nomes das abas.');
  return { estado: S, avisos };
}
