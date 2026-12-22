// Documento HTML do Report Mercado semanal. É o mesmo na tela (aba Relatório) e no PDF.
// Regra de ouro: só aparece o que tem dado. Linha, coluna, gráfico ou seção vazios não saem, e a numeração se ajusta.
// O que mudou desde o report anterior fica destacado; o que não mudou leva a marca "sem alteração".
import {
  ReportState, MS, nomeReport, calc, difere, fmtD, mm, mudancas, nf, pcs, premissaMudou, premissasTodas, cabecalhoTxt, sg, yy, varCenario, N,
  faixaContr,
} from './model';
import { chRec, chDev, chClima } from './charts';
import { LOGO_CELESC } from './logoCelesc';
import { compararV0 } from './v0';
import { textoFocus } from './focus';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const br = (s: string) => esc(s).replace(/\n/g, '<br>');
const vz = (s: string) => (s && s.trim() ? esc(s) : '');
const n0 = (v: number | null, d = 0, u = '') => (v == null ? '' : nf(v, d) + (u ? ' ' + u : ''));
const dev = (v: number | null) => (v == null ? '' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${pcs(v)}</span>`);

/** Tabela do report: `n` = coluna numérica. Coluna sem nenhum dado não sai; sem linhas, não sai tabela. */
type Linha = { mud?: boolean; c: string[] };
const tabela = (cols: { t: string; n?: boolean }[], linhas: Linha[]) => {
  const ok = cols.map((_, i) => linhas.some(l => l.c[i]));
  return !linhas.length ? '' : `<table class="t"><tr>${cols.map((k, i) => (ok[i] ? `<th${k.n ? ' style="text-align:right"' : ''}>${k.t}</th>` : '')).join('')}</tr>${linhas.map(l => `<tr${l.mud ? ' class="mud"' : ''}>${l.c.map((x, i) => (ok[i] ? `<td${cols[i].n ? ' class="n"' : ''}>${x}</td>` : '')).join('')}</tr>`).join('')}</table>`;
};

const CSS = `
@page{size:A4;margin:12mm 15mm 16mm}
/* Na impressão, mantém as cores de fundo (legendas, cabeçalhos de tabela, destaques). */
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:12.5px/1.5 Inter,Calibri,Arial,sans-serif;color:#1c2530;background:#fff}
h1{font-size:18px;margin:0 0 2px;color:#17324d}
.sub{font-size:12px;color:#5d6b78;margin:0 0 12px}
h2{font-size:14.5px;color:#17324d;margin:20px 0 8px;padding-bottom:4px;border-bottom:1px solid #dfe4ea;break-after:avoid;page-break-after:avoid}
h3{font-size:13px;color:#17324d;margin:14px 0 6px;break-after:avoid;page-break-after:avoid}
p{margin:0 0 8px;text-align:justify}
ul{margin:4px 0 10px;padding-left:20px}li{margin:0 0 5px}
table.t{width:100%;border-collapse:collapse;margin:4px 0 10px;font-size:11.5px;break-inside:auto}
table.t th{background:#17324d;color:#fff;text-align:left;font-weight:600;padding:5px 7px}
table.t td{padding:5px 7px;border-bottom:1px solid #e6eaef;vertical-align:top}
table.t tr{break-inside:avoid;page-break-inside:avoid}
table.t td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
table.v0{table-layout:fixed;width:100%}table.v0 td{word-wrap:break-word}
@media screen and (max-width:600px){table.t{font-size:10.5px}table.t th,table.t td{padding:5px 4px}table.v0{table-layout:auto}table.v0 col,table.v0 th:first-child,table.v0 td:first-child{display:none}table.v0 td.n{white-space:normal}}
tr.mud td{background:#fff6e0}
tr.mud td:first-child{box-shadow:inset 3px 0 0 #f2a516}
.tag{display:inline-block;font-size:10px;font-weight:700;border-radius:99px;padding:1px 7px;white-space:nowrap}
.tag.m{background:#f2a516;color:#fff}.tag.s{background:#eef1f4;color:#6b7785}
.sec-ok{font-size:11px;color:#6b7785;font-weight:600;margin-left:6px}
.sem{display:flex;gap:8px;margin:6px 0 4px}
.sem div{flex:1;border-radius:8px;padding:8px 10px;border:1px solid #e1e6eb}
.sem b{display:block;font-size:11px;color:#5d6b78;font-weight:600}
.sem span{white-space:nowrap}
.sem i+i{margin-top:0}
.sem i{display:block;font-style:normal;font-size:12.5px;font-weight:600;margin-top:3px}
.leg{font-size:10.5px;color:#6b7785;margin:0 0 6px}
figure{margin:8px 0 14px;break-inside:avoid;page-break-inside:avoid}
figure h4{margin:0 0 2px;font-size:12.5px;color:#17324d}
.cap{font-size:11px;color:#6b7785;margin:0 0 4px}
.lg{font-size:11px;margin:2px 0 4px}.lg span{margin-right:12px}.lg i{display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:-1px}
.lg i.dash{height:0;border-top:2px dashed #999;width:16px;vertical-align:3px}
svg{width:100%;height:auto;display:block}
.maps{display:flex;gap:8px}.maps div{flex:1;text-align:center;font-size:11px;font-weight:700}.maps img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fff;border:1px solid #ddd;margin-top:3px}
.box{border:1px solid #e1e6eb;border-radius:8px;padding:8px 10px;margin:6px 0 10px}
.box.mud{background:#fff6e0;border-color:#f3d08a}
.alerta{color:#b3261e;font-weight:700}
.pos{color:#0e7f6e}.neg{color:#b3261e}
.nota{font-size:11.5px;color:#3b4652;font-style:italic;break-inside:avoid;page-break-inside:avoid}
.ass{margin-top:22px}.ass b{display:block;font-size:12.5px}.ass span{font-size:11.5px;color:#5d6b78}
table.pg{width:100%;border-collapse:collapse}table.pg>thead>tr>td,table.pg>tbody>tr>td{padding:0}
.hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:1.5px solid #f2a516;padding-bottom:2.5mm;margin-bottom:6mm}
.hdr img{height:12mm;width:auto}
.hdr div{text-align:right;font-size:10.5px;line-height:1.35;color:#5d6b78}.hdr b{display:block;color:#17324d;font-size:11.5px}
`;

export function reportHtml(S: ReportState) {
  const C = calc(S), Y = S.cfg.ano, r = S.cfg.ref, u = S.cfg.un, tem = !!S.prev, st = cabecalhoTxt(S);
  const mudouTag = (m: boolean) => (!tem ? '' : m ? '<span class="tag m">alterado</span>' : '<span class="tag s">sem alteração</span>');
  const okTag = (m: boolean) => (tem && !m ? '<span class="sec-ok">· sem alteração</span>' : '');
  /** Seção numerada: sem conteúdo não sai, e as seguintes sobem de número. `m` = mudou (undefined = sem a marca). */
  let nSec = 0;
  const secao = (t: string, corpo: string, m?: boolean) => (corpo.trim() ? `<h2>${++nSec}. ${t}${m === undefined ? '' : okTag(m)}</h2>${corpo}\n` : '');
  const P = S.prev, nome = nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data);

  // Cabeçalho
  const sem = (['mercado', 'receita', 'contratacao'] as const).filter(k => st[k] !== '–').map(k => {
    const nome = k === 'mercado' ? `Mercado ${Y}` : k === 'receita' ? `Receita tarifária ${Y}` : `Contratação ${Y}`;
    return `<div><b>${nome}</b><i>${esc(st[k]).replace(/\(.*\)$/, '<span>$&</span>')}</i>${k === 'mercado' && st.mercadoDesvio ? `<i>${esc(st.mercadoDesvio).replace(/\(.*\)$/, '<span>$&</span>')}</i>` : ''}</div>`;
  }).join('');

  // O que mudou
  const mud = mudancas(S);
  const bullets = S.mudou.bullets.filter(b => b.trim());
  const sec1 = !tem
    ? ''
    : `${mud.length ? `<table class="t"><tr><th>Indicador</th><th>Report anterior${P ? ` (${esc(fmtD(P.cfg.data))})` : ''}</th><th>Report atual (${esc(fmtD(S.cfg.data))})</th><th>Variação</th></tr>${mud.map(m => `<tr><td>${esc(m.nome)}</td><td>${esc(m.antes)}</td><td><b>${esc(m.agora)}</b></td><td>${esc(m.variacao)}</td></tr>`).join('')}</table>` : '<p>Nenhum indicador mudou em relação ao report anterior.</p>'}`;
  const sec1b = bullets.length ? `<ul>${bullets.map(b => `<li>${br(b)}</li>`).join('')}</ul>` : '';
  // Desvios automáticos em relação ao V0 do ano (premissas do orçamento)
  const dv0 = compararV0(S);
  const sec1c = !S.v0 || !dv0.length ? '' : `<h3>Em relação ao orçamento aprovado</h3><table class="t v0"><colgroup><col style="width:15%"><col style="width:28%"><col style="width:17%"><col style="width:17%"><col style="width:23%"></colgroup><tr><th>Seção</th><th>Indicador</th><th style="text-align:right">Orçado</th><th style="text-align:right">Atual</th><th style="text-align:right">Desvio</th></tr>${dv0.map(l => { const txt = l.delta === 'alterada'; const cl = txt ? '' : ' class="n"'; return `<tr><td>${esc(l.secao)}</td><td>${esc(l.nome)}</td><td${cl}>${esc(l.v0)}</td><td${cl}><b>${esc(l.atual)}</b></td><td class="n"><span class="${l.tom === 'bom' ? 'pos' : l.tom === 'ruim' ? 'neg' : ''}">${esc(l.delta)}</span></td></tr>`; }).join('')}</table>`;

  // Premissas
  const prem = premissasTodas(S).filter(p => p.valor.trim()), cen = S.cenarios.map((x, i) => ({ x, i })).filter(({ x }) => x.gwh != null);
  const premM = prem.map(p => premissaMudou(S, p));
  const sec2 = `${tem && prem.length ? '<p class="leg">Premissas alteradas na semana aparecem destacadas e também na seção 1.</p>' : ''}
${tabela([{ t: 'Premissa' }, { t: 'Valor vigente' }, { t: 'Fonte / data' }, { t: 'Mudou na semana?' }], prem.map((p, i) => ({ mud: tem && premM[i], c: [esc(p.nome), `${esc(p.valor)}${p.vsV0 ? ` · ${esc(p.vsV0)}` : ''}`, vz(p.fonte), premM[i] ? '<b>Sim</b>' : 'Não'] })))}
${[...new Set(cen.map(({ x }) => x.ano ?? Y))].sort().map(a => `<h3>Histórico de cenários – mercado ${a}</h3>${tabela([{ t: 'Cenário' }, { t: 'Data-base' }, { t: `Mercado (${esc(u)})`, n: true }, { t: `Var. vs ${a - 1}`, n: true }], cen.filter(({ x }) => (x.ano ?? Y) === a).map(({ x: k, i }) => ({ mud: difere(S, x => x.cenarios[i]), c: [esc(k.nome), vz(k.dataBase), n0(k.gwh), ((v: N) => (v == null ? '' : sg(v) + nf(Math.abs(v), 1) + '%'))(varCenario(S, k))] })))}`).join('')}`;

  // Realizado x projetado
  const mCarga = difere(S, x => x.carga), mFat = difere(S, x => x.fat), mRec = difere(S, x => [x.rec, x.cfg.ref]);
  const per = `jan–${MS[r - 1].toLowerCase()}/${yy(Y)}`;
  const { fat, carga } = S, algum = (...v: (number | null)[]) => v.some(x => x != null);
  const linhas3: Linha[] = [
    ...(algum(carga.proj, carga.real) ? [{ mud: mCarga, c: [`Carga acumulada ${per} (GWh)`, n0(carga.proj), n0(carga.real), dev(C.cargaDesv), mudouTag(mCarga)] }] : []),
    ...(algum(fat.proj, fat.real) ? [{ mud: mFat, c: [`Mercado faturado ${esc(fat.mes)} (${esc(u)})`, n0(fat.proj), n0(fat.real), dev(C.fatDesv), mudouTag(mFat)] }] : []),
    ...(algum(fat.diasProj, fat.diasReal) ? [{ mud: mFat, c: [`Dias faturados – ${esc(fat.mes || 'último mês')}`, n0(fat.diasProj, 1), n0(fat.diasReal, 1), fat.diasProj != null && fat.diasReal != null ? sg(fat.diasReal - fat.diasProj) + nf(Math.abs(fat.diasReal - fat.diasProj), 1) : '', ''] }] : []),
    ...(C.orcYtd || C.realYtd ? [{ mud: mRec, c: [`Receita tarifária ${per} (R$ mi)`, C.orcYtd ? nf(C.orcYtd, 1) : '', C.realYtd ? nf(C.realYtd, 1) : '', C.orcYtd && C.realYtd ? `<span class="${C.ytd >= 0 ? 'pos' : 'neg'}">${mm(C.ytd, 1)}</span>` : '', mudouTag(mRec)] }] : []),
  ];
  const gRec = chRec(S);
  const sec3 = `${tabela([{ t: 'Métrica' }, { t: 'Projetado', n: true }, { t: 'Realizado', n: true }, { t: 'Desvio', n: true }, { t: '' }], linhas3)}
${gRec ? `<figure><h4>Receita tarifária | orçamento x realizado</h4><p class="cap">${per} • valores em bilhões</p><div class="lg"><span><i style="background:#24476b"></i>Orçamento aprovado</span><span><i style="background:#e58a35"></i>Realizado</span></div>${gRec}</figure>` : ''}
${C.dev.some(v => v != null) ? `<figure><h4>Receita tarifária | desvio do orçamento</h4><p class="cap">Realizado menos orçamento • ${per} • R$ mi</p>${chDev(S)}</figure>` : ''}
${S.rec.obs.trim() ? `<p>${br(S.rec.obs)}</p>` : ''}`;
  const m3 = mCarga || mFat || mRec || difere(S, x => x.rec.obs);

  // Clima
  const cl = S.clima, imgs = cl.imgs.filter(i => i.src);
  const mPrev = difere(S, x => [x.clima.prevPeriodo, x.clima.prevTexto, x.clima.prevEfeito, x.clima.prevFonte]);
  const temHist = cl.hist.some(v => v != null), temAtu = cl.atu.some(v => v != null);
  const sec41 = `${tabela([{ t: 'Mês' }, { t: 'Sensação térmica vs média' }, { t: `Ranking (${cl.n} anos)` }, { t: 'Efeito no mercado' }], cl.meses.map((m, i) => ({ m, i })).filter(({ m }) => (m.sensacao + m.ranking + m.efeito).trim()).map(({ m, i }) => ({ mud: difere(S, x => x.clima.meses[i]), c: [esc(m.mes), vz(m.sensacao), vz(m.ranking), vz(m.efeito)] })))}
${temAtu ? `<figure><h4>Sensação térmica média – Santa Catarina</h4><div class="lg">${temHist ? '<span><i class="dash"></i>Média histórica</span>' : ''}<span><i style="background:#e02424"></i>${Y}</span></div>${chClima(S)}${cl.atuR.some(v => v != null) ? `<p class="cap">Ranking: posição de cada mês entre os ${cl.n} anos do histórico (${cl.ini}–${Y}), da maior para a menor sensação térmica.</p>` : ''}</figure>` : ''}
${cl.prevTexto || cl.prevPeriodo ? `<div class="box${tem && mPrev ? ' mud' : ''}"><b>Previsão ${esc(cl.prevFonte || '')}${cl.prevPeriodo ? ` – ${esc(cl.prevPeriodo)}` : ''}:</b> ${br(cl.prevTexto)}${cl.prevEfeito != null ? ` <b>Efeito estimado: ${sg(cl.prevEfeito)}${nf(Math.abs(cl.prevEfeito), 0)} GWh.</b>` : ''} ${mudouTag(mPrev)}</div>` : ''}
${imgs.length ? `<figure><div class="maps">${imgs.map(i => `<div>${esc(i.l)}<img src="${i.src}"></div>`).join('')}</div></figure>` : ''}`;
  const m41 = difere(S, x => [x.clima.meses, x.clima.atu, x.clima.atuR, x.clima.hist]) || mPrev;

  // Economia
  const eco = S.eco.map((e, i) => ({ e, i })).filter(({ e }) => (e.sc + e.br).trim());
  const sec42 = `${tabela([{ t: 'Indicador' }, { t: 'SC', n: true }, { t: 'Brasil', n: true }, { t: 'Divulgação' }, { t: 'Efeito na projeção' }], eco.map(({ e, i }) => ({ mud: difere(S, x => x.eco[i] && [x.eco[i].nome, x.eco[i].sc, x.eco[i].br, x.eco[i].divulgacao, x.eco[i].efeito]), c: [esc(e.nome), vz(e.sc), vz(e.br), vz(e.divulgacao), vz(e.efeito)] })))}${S.focus && eco.length ? `<p class="leg">${esc(textoFocus(S))}</p>` : ''}`;
  const m42 = difere(S, x => x.eco.map(e => [e.nome, e.sc, e.br, e.divulgacao, e.efeito]));

  // GD
  const g = S.gd, mGd = (f: (x: typeof g) => unknown) => difere(S, x => f(x.gd));
  const linhasGd: Linha[] = [
    ...(g.mw != null ? [{ mud: mGd(x => [x.mw, x.mwMes]), c: ['Potência de GD instalada na concessão', n0(g.mw, 0, 'MW'), g.mwMes == null ? '' : `${sg(g.mwMes)}${nf(Math.abs(g.mwMes), 1)} MW no mês`] }] : []),
    ...(g.comp != null ? [{ mud: mGd(x => [x.comp, x.compProj]), c: ['Energia compensada no mês', n0(g.comp, 1, 'GWh'), g.compProj ? `${pcs(g.comp / g.compProj - 1)} vs projetado (${nf(g.compProj, 1)} GWh)` : ''] }] : []),
    ...(g.saldo != null ? [{ mud: mGd(x => [x.saldo, x.tarifa]), c: ['Saldo de créditos a compensar', n0(g.saldo, 0, 'MWh'), C.saldoRs != null ? `≈ R$ ${nf(C.saldoRs, 0)} mi à tarifa B1 vigente` : ''] }] : []),
    ...(C.efeitoPot != null ? [{ mud: difere(S, x => [x.gd.saldo, x.merc.ano]), c: ['Efeito potencial sobre o mercado anual', pcs(C.efeitoPot, 2), `Quanto o mercado ${Y} (${n0(S.merc.ano, 0, u)}) diminuiria se todos os créditos fossem consumidos`] }] : []),
  ];
  const sec43 = `${tabela([{ t: 'Indicador' }, { t: 'Valor', n: true }, { t: 'Variação / observação' }], linhasGd)}
${g.reg.trim() ? `<div class="box${tem && mGd(x => x.reg) ? ' mud' : ''}"><b>Regulatório:</b> ${br(g.reg)} ${mudouTag(mGd(x => x.reg))}</div>` : ''}`;
  const m43 = difere(S, x => x.gd);

  // ACL
  const a = S.acl;
  const migr = [a.ucs == null ? '' : `${nf(a.ucs, 0)} UCs`, a.gwh == null ? '' : `${nf(a.gwh, 1)} GWh/ano`].filter(Boolean);
  const linhasAcl: Linha[] = [
    ...(a.part != null ? [{ mud: difere(S, x => [x.acl.part, x.acl.partAnt]), c: ['Participação do ACL na energia faturada', n0(a.part, 1, '%'), a.partAnt != null ? `${sg(a.part - a.partAnt)}${nf(Math.abs(a.part - a.partAnt), 1)} p.p. vs mês anterior` : ''] }] : []),
    ...(migr.length ? [{ mud: difere(S, x => [x.acl.ucs, x.acl.gwh]), c: ['Migrações no mês', migr[0], migr[1] || ''] }] : []),
  ];
  const sec44 = `${tabela([{ t: 'Indicador' }, { t: 'Valor', n: true }, { t: 'Variação' }], linhasAcl)}
${a.obs.trim() ? `<p>${br(a.obs)}</p>` : ''}`;
  const m44 = difere(S, x => x.acl);

  // Contratação
  const rs = S.riscos, lim = rs.limite ?? 105, inf = rs.limInf ?? 100, fx = faixaContr(rs.contr, inf, lim);
  const faixa = `faixa regulatória de ${nf(inf, 0)}% a ${nf(lim, 0)}% (Decreto 5.163/2004)`;
  const contrTxt = rs.contr == null ? '' : `${nf(rs.contr, 1)}% em ${Y}, ${fx === 'dentro' ? `dentro da ${faixa}` : `<span class="alerta">${fx === 'acima' ? 'acima' : 'abaixo'} da ${faixa}</span>`}.`;
  const sec5 = rs.contr == null ? '' : `<p>${contrTxt}</p>`;
  const m5 = difere(S, x => [x.riscos.contr, x.riscos.limInf, x.riscos.limite]);

  // Parcela B
  const sec6 = rs.pb == null ? '' : `<p>${rs.pb === 0 ? 'Igual ao' : `R$ ${nf(Math.abs(rs.pb), Number.isInteger(rs.pb) ? 0 : 1)} mi ${rs.pb > 0 ? 'acima' : 'abaixo'} do`} orçamento${rs.pbPeriodo ? ` (${esc(rs.pbPeriodo)})` : ''}.</p>`;
  const m6 = difere(S, x => [x.riscos.pb, x.riscos.pbPeriodo]);

  const corpo = [
    secao('O que mudou nesta semana', sec1 + sec1b + sec1c),
    secao('Premissas vigentes', sec2, premM.some(Boolean) || difere(S, x => x.cenarios)),
    secao('Realizado x projetado', sec3, m3),
    secao('Vetores do mercado', ([['Clima', sec41, m41], ['Economia', sec42, m42], [`Geração distribuída – ${MS[r - 1].toLowerCase()}/${yy(Y)}`, sec43, m43], [`Migração para o mercado livre – ${MS[r - 1].toLowerCase()}/${yy(Y)}`, sec44, m44]] as const)
      .filter(x => x[1].trim()).map(([t, corpoSub, m], i) => `<h3>${nSec + 1}.${i + 1} ${t}${okTag(m)}</h3>${corpoSub}`).join('\n')),
    secao('Contratação', sec5, m5),
    secao('Parcela B + perdas', sec6, m6),
    secao('Nota metodológica', S.nota.trim() ? `<p class="nota">${br(S.nota)}</p>` : ''),
  ].join('');

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(nome)}</title><style>${CSS}</style></head><body>
<table class="pg"><thead><tr><td><div class="hdr"><img src="${LOGO_CELESC}" alt="Celesc"><div><b>Diretoria de Regulação</b>${esc(nome)}</div></div></td></tr></thead><tbody><tr><td>
<h1>${esc(S.cfg.titulo)}</h1>
<p class="sub"><b>${esc(nome)}</b></p>
${sem ? `<div class="sem">${sem}</div>` : ''}
${tem ? '<p class="leg">Linhas em amarelo mudaram desde o report anterior.</p>' : ''}
${corpo}${S.assin.nome ? `<div class="ass"><b>${esc(S.assin.nome)}</b><span>${esc(S.assin.cargo)}</span></div>` : ''}
</td></tr></tbody></table>
</body></html>`;
}
