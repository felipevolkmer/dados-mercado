// Documento HTML do Report Mercado semanal. É o mesmo na tela (aba Relatório) e no PDF.
// Regra de ouro: tudo aparece, e o que mudou desde o report anterior fica destacado;
// o que não mudou leva a marca "sem alteração".
import {
  ReportState, MS, nomeReport, calc, difere, fmtD, mm, mudancas, nf, pcs, premissaMudou, premissasTodas, cabecalhoTxt, sg, yy,
  faixaContr,
} from './model';
import { chRec, chDev, chClima } from './charts';
import { LOGO_CELESC } from './logoCelesc';
import { compararV0, nomeV0 } from './v0';
import { textoFocus } from './focus';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const br = (s: string) => esc(s).replace(/\n/g, '<br>');
const vz = (s: string) => (s && s.trim() ? esc(s) : '<span class="vz">–</span>');
const n0 = (v: number | null, d = 0, u = '') => (v == null ? '<span class="vz">–</span>' : nf(v, d) + (u ? ' ' + u : ''));
const dev = (v: number | null) => (v == null ? '<span class="vz">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${pcs(v)}</span>`);

const CSS = `
@page{size:A4;margin:12mm 15mm 16mm}
*{box-sizing:border-box}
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
.maps{display:flex;gap:8px}.maps div{flex:1;text-align:center;font-size:11px;font-weight:700}.maps img{width:100%;border:1px solid #ddd;margin-top:3px}
.box{border:1px solid #e1e6eb;border-radius:8px;padding:8px 10px;margin:6px 0 10px}
.box.mud{background:#fff6e0;border-color:#f3d08a}
.alerta{color:#b3261e;font-weight:700}
.pos{color:#0e7f6e}.neg{color:#b3261e}.vz{color:#9aa5b1}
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
  const trc = (m: boolean) => (tem && m ? ' class="mud"' : '');
  /** Título de seção com "sem alteração" quando nada nela mudou. */
  const h2 = (t: string, m: boolean) => `<h2>${t}${tem && !m ? '<span class="sec-ok">· sem alteração</span>' : ''}</h2>`;
  const P = S.prev, nome = nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data);

  // 0. Cabeçalho
  const sem = (['mercado', 'receita', 'contratacao'] as const).map(k => {
    const nome = k === 'mercado' ? `Mercado ${Y}` : k === 'receita' ? `Receita tarifária ${Y}` : `Contratação ${Y}`;
    return `<div><b>${nome}</b><i>${esc(st[k]).replace(/\(.*\)$/, '<span>$&</span>')}</i>${k === 'mercado' && st.mercadoDesvio ? `<i>${esc(st.mercadoDesvio).replace(/\(.*\)$/, '<span>$&</span>')}</i>` : ''}</div>`;
  }).join('');

  // 1. O que mudou
  const mud = mudancas(S);
  const bullets = S.mudou.bullets.filter(b => b.trim());
  const sec1 = !tem
    ? ''
    : `${mud.length ? `<table class="t"><tr><th>Indicador</th><th>Report anterior${P ? ` (${esc(fmtD(P.cfg.data))})` : ''}</th><th>Report atual (${esc(fmtD(S.cfg.data))})</th><th>Variação</th></tr>${mud.map(m => `<tr><td>${esc(m.nome)}</td><td>${esc(m.antes)}</td><td><b>${esc(m.agora)}</b></td><td>${esc(m.variacao)}</td></tr>`).join('')}</table>` : '<p>Nenhum indicador mudou em relação ao report anterior.</p>'}`;
  const sec1b = bullets.length ? `<ul>${bullets.map(b => `<li>${br(b)}</li>`).join('')}</ul>` : '';
  // Desvios automáticos em relação ao V0 do ano (premissas do orçamento)
  const dv0 = compararV0(S);
  const sec1c = !S.v0 ? '' : `<h3>Em relação ao ${esc(nomeV0(S.v0.ano))} (premissas do orçamento, v${S.v0.versao})</h3>${dv0.length
    ? `<table class="t v0"><colgroup><col style="width:15%"><col style="width:29%"><col style="width:20%"><col style="width:20%"><col style="width:16%"></colgroup><tr><th>Seção</th><th>Indicador</th><th style="text-align:right">${esc(nomeV0(S.v0.ano))}</th><th style="text-align:right">Atual</th><th style="text-align:right">Desvio</th></tr>${dv0.map(l => { const txt = l.delta === 'alterada'; const cl = txt ? '' : ' class="n"'; return `<tr><td>${esc(l.secao)}</td><td>${esc(l.nome)}</td><td${cl}>${esc(l.v0)}</td><td${cl}><b>${esc(l.atual)}</b></td><td class="n"><span class="${l.tom === 'bom' ? 'pos' : l.tom === 'ruim' ? 'neg' : ''}">${esc(l.delta)}</span></td></tr>`; }).join('')}</table>`
    : '<p class="leg">Nenhum item preenchido nos dois lados para comparar.</p>'}`;

  // 2. Premissas
  const prem = premissasTodas(S);
  const premM = prem.map(p => premissaMudou(S, p));
  const sec2 = `<p class="leg">Painel fixo. Premissas alteradas na semana aparecem destacadas e também na seção 1.</p>
<table class="t"><tr><th>Premissa</th><th>Valor vigente</th><th>Fonte / data</th><th>Alterada?</th></tr>${prem.map((p, i) => `<tr${trc(premM[i])}><td>${esc(p.nome)}</td><td>${vz(p.valor)}${p.valor && p.vsV0 ? ` · ${esc(p.vsV0)}` : ''}</td><td>${vz(p.fonte)}</td><td>${premM[i] ? '<b>Sim</b>' : 'Não'}</td></tr>`).join('')}</table>
${S.cenarios.some(c => c.gwh != null) ? `<h3>Histórico de cenários – mercado ${Y}</h3><table class="t"><tr><th>Cenário</th><th>Data-base</th><th style="text-align:right">Mercado (${esc(u)})</th><th style="text-align:right">Var. vs ${Y - 1}</th></tr>${S.cenarios.map((c, i) => `<tr${trc(difere(S, x => x.cenarios[i]))}><td>${esc(c.nome)}</td><td>${vz(c.dataBase)}</td><td class="n">${n0(c.gwh)}</td><td class="n">${c.vari == null ? '–' : sg(c.vari) + nf(Math.abs(c.vari), 1) + '%'}</td></tr>`).join('')}</table>` : ''}`;

  // 3. Realizado x projetado
  const mCarga = difere(S, x => x.carga), mFat = difere(S, x => x.fat), mRec = difere(S, x => [x.rec, x.cfg.ref]);
  const per = `jan–${MS[r - 1].toLowerCase()}/${yy(Y)}`;
  const sec3 = `<table class="t"><tr><th>Métrica</th><th style="text-align:right">Projetado</th><th style="text-align:right">Realizado</th><th style="text-align:right">Desvio</th><th></th></tr>
<tr${trc(mCarga)}><td>Carga acumulada ${per} (GWh)</td><td class="n">${n0(S.carga.proj)}</td><td class="n">${n0(S.carga.real)}</td><td class="n">${dev(C.cargaDesv)}</td><td>${mudouTag(mCarga)}</td></tr>
<tr${trc(mFat)}><td>Mercado faturado ${esc(S.fat.mes)} (${esc(u)})</td><td class="n">${n0(S.fat.proj)}</td><td class="n">${n0(S.fat.real)}</td><td class="n">${dev(C.fatDesv)}</td><td>${mudouTag(mFat)}</td></tr>
<tr${trc(mFat)}><td>Dias faturados – ${esc(S.fat.mes || 'último mês')}</td><td class="n">${n0(S.fat.diasProj, 1)}</td><td class="n">${n0(S.fat.diasReal, 1)}</td><td class="n">${S.fat.diasProj != null && S.fat.diasReal != null ? sg(S.fat.diasReal - S.fat.diasProj) + nf(Math.abs(S.fat.diasReal - S.fat.diasProj), 1) : '–'}</td><td></td></tr>
<tr${trc(mRec)}><td>Receita tarifária ${per} (R$ mi)</td><td class="n">${C.orcYtd ? nf(C.orcYtd, 1) : '–'}</td><td class="n">${C.realYtd ? nf(C.realYtd, 1) : '–'}</td><td class="n">${C.orcYtd ? `<span class="${C.ytd >= 0 ? 'pos' : 'neg'}">${mm(C.ytd, 1)}</span>` : '–'}</td><td>${mudouTag(mRec)}</td></tr></table>
<figure><h4>Receita tarifária | orçamento x realizado</h4><p class="cap">${per} • valores em bilhões</p><div class="lg"><span><i style="background:#24476b"></i>Orçamento${S.v0 ? ` (${esc(nomeV0(S.v0.ano))})` : ''}</span><span><i style="background:#e58a35"></i>Realizado</span></div>${chRec(S)}</figure>
<figure><h4>Receita tarifária | desvio do orçamento</h4><p class="cap">Realizado menos orçamento • ${per} • R$ mi</p>${chDev(S)}</figure>
${S.rec.obs.trim() ? `<p>${br(S.rec.obs)}</p>` : ''}`;
  const m3 = mCarga || mFat || mRec || difere(S, x => x.rec.obs);

  // 4.1 Clima
  const cl = S.clima, imgs = cl.imgs.filter(i => i.src);
  const mPrev = difere(S, x => [x.clima.prevPeriodo, x.clima.prevTexto, x.clima.prevEfeito, x.clima.prevFonte]);
  const sec41 = `${cl.meses.length ? `<table class="t"><tr><th>Mês</th><th>Sensação térmica vs média</th><th>Ranking (${cl.n} anos)</th><th>Efeito no mercado</th></tr>${cl.meses.map((m, i) => `<tr${trc(difere(S, x => x.clima.meses[i]))}><td>${esc(m.mes)}</td><td>${vz(m.sensacao)}</td><td>${vz(m.ranking)}</td><td>${vz(m.efeito)}</td></tr>`).join('')}</table>` : ''}
<figure><h4>Sensação térmica média – Santa Catarina</h4><div class="lg"><span><i class="dash"></i>Média histórica</span><span><i style="background:#e02424"></i>${Y}</span></div>${chClima(S)}<p class="cap">Ranking: posição de cada mês entre os ${cl.n} anos do histórico (${cl.ini}–${Y}), da maior para a menor sensação térmica.</p></figure>
${cl.prevTexto || cl.prevPeriodo ? `<div class="box${tem && mPrev ? ' mud' : ''}"><b>Previsão ${esc(cl.prevFonte || '')}${cl.prevPeriodo ? ` – ${esc(cl.prevPeriodo)}` : ''}:</b> ${br(cl.prevTexto)}${cl.prevEfeito != null ? ` <b>Efeito estimado: ${sg(cl.prevEfeito)}${nf(Math.abs(cl.prevEfeito), 0)} GWh.</b>` : ''} ${mudouTag(mPrev)}</div>` : ''}
${imgs.length ? `<figure><div class="maps">${imgs.map(i => `<div>${esc(i.l)}<img src="${i.src}"></div>`).join('')}</div></figure>` : ''}`;
  const m41 = difere(S, x => [x.clima.meses, x.clima.atu, x.clima.atuR, x.clima.hist]) || mPrev;

  // 4.2 Economia
  const sec42 = `<table class="t"><tr><th>Indicador</th><th style="text-align:right">SC</th><th style="text-align:right">Brasil</th><th>Divulgação</th><th>Efeito na projeção</th><th>Mexe na projeção?</th></tr>${S.eco.map((e, i) => `<tr${trc(difere(S, x => x.eco[i] && [x.eco[i].nome, x.eco[i].sc, x.eco[i].br, x.eco[i].divulgacao, x.eco[i].efeito]))}><td>${esc(e.nome)}</td><td class="n">${vz(e.sc)}</td><td class="n">${vz(e.br)}</td><td>${vz(e.divulgacao)}</td><td>${vz(e.efeito)}</td><td>${e.mexe === 'sim' ? '<b>Sim</b>' : e.mexe === 'nao' ? 'Não' : '–'}</td></tr>`).join('')}</table>`;
  const sec42b = S.focus ? `<p class="leg">${esc(textoFocus(S))}</p>` : '';
  const m42 = difere(S, x => x.eco.map(e => [e.nome, e.sc, e.br, e.divulgacao, e.efeito]));

  // 4.3 GD
  const g = S.gd, mGd = (f: (x: typeof g) => unknown) => difere(S, x => f(x.gd));
  // Só entram as linhas informadas.
  const linhasGd = [
    g.mw != null ? `<tr${trc(mGd(x => [x.mw, x.mwMes]))}><td>Potência de GD instalada na concessão</td><td class="n">${n0(g.mw, 0, 'MW')}</td><td>${g.mwMes == null ? '–' : `${sg(g.mwMes)}${nf(Math.abs(g.mwMes), 1)} MW no mês`}</td></tr>` : '',
    g.comp != null ? `<tr${trc(mGd(x => [x.comp, x.compProj]))}><td>Energia compensada no mês</td><td class="n">${n0(g.comp, 1, 'GWh')}</td><td>${g.comp != null && g.compProj ? `${pcs(g.comp / g.compProj - 1)} vs projetado (${nf(g.compProj, 1)} GWh)` : '–'}</td></tr>` : '',
    g.saldo != null ? `<tr${trc(mGd(x => [x.saldo, x.tarifa]))}><td>Saldo de créditos a compensar</td><td class="n">${n0(g.saldo, 0, 'MWh')}</td><td>${C.saldoRs != null ? `≈ R$ ${nf(C.saldoRs, 0)} mi à tarifa B1 vigente` : '–'}</td></tr>` : '',
    g.efeito != null ? `<tr${trc(mGd(x => x.efeito))}><td>Efeito estimado sobre o mercado faturado</td><td class="n">${sg(g.efeito)}${nf(Math.abs(g.efeito), 1)} GWh</td><td></td></tr>` : '',
  ].join('');
  const sec43 = `${linhasGd ? `<table class="t"><tr><th>Indicador</th><th style="text-align:right">Valor</th><th>Variação / observação</th></tr>${linhasGd}</table>` : ''}
${g.reg.trim() ? `<div class="box${tem && mGd(x => x.reg) ? ' mud' : ''}"><b>Regulatório:</b> ${br(g.reg)} ${mudouTag(mGd(x => x.reg))}</div>` : ''}`;
  const m43 = difere(S, x => x.gd);

  // 4.4 ACL
  const a = S.acl;
  const sec44 = `<table class="t"><tr><th>Indicador</th><th style="text-align:right">Valor</th><th>Variação</th></tr>
<tr${trc(difere(S, x => [x.acl.part, x.acl.partAnt]))}><td>Participação do ACL na energia faturada</td><td class="n">${n0(a.part, 1, '%')}</td><td>${a.part != null && a.partAnt != null ? `${sg(a.part - a.partAnt)}${nf(Math.abs(a.part - a.partAnt), 1)} p.p. vs mês anterior` : '–'}</td></tr>
<tr${trc(difere(S, x => [x.acl.ucs, x.acl.gwh]))}><td>Migrações no mês</td><td class="n">${a.ucs == null ? '–' : `${nf(a.ucs, 0)} UCs`}</td><td>${a.gwh == null ? '–' : `${nf(a.gwh, 1)} GWh/ano`}</td></tr></table>
${a.obs.trim() ? `<p>${br(a.obs)}</p>` : ''}`;
  const m44 = difere(S, x => x.acl);

  // 5. Impactos e riscos
  const rs = S.riscos, lim = rs.limite ?? 105, inf = rs.limInf ?? 100, fx = faixaContr(rs.contr, inf, lim);
  const faixa = `faixa regulatória de ${nf(inf, 0)}% a ${nf(lim, 0)}% (Decreto 5.163/2004)`;
  const contrTxt = rs.contr == null ? '' : `${nf(rs.contr, 1)}% em ${Y}, ${fx === 'dentro' ? `dentro da ${faixa}` : `<span class="alerta">${fx === 'acima' ? 'acima' : 'abaixo'} da ${faixa}</span>`}.`;
  const sec5 = `<ul>
${rs.contr != null ? `<li${difere(S, x => x.riscos.contr) && tem ? ' style="background:#fff6e0"' : ''}><b>Contratação:</b> ${contrTxt}</li>` : ''}
${rs.pb != null ? `<li${difere(S, x => [x.riscos.pb, x.riscos.pbPeriodo]) && tem ? ' style="background:#fff6e0"' : ''}><b>Parcela B + perdas:</b> ${mm(rs.pb)} ${rs.pb >= 0 ? 'acima' : 'abaixo'} do orçamento${rs.pbPeriodo ? ` (${esc(rs.pbPeriodo)})` : ''}.</li>` : ''}
${rs.alertas.filter(x => x.texto.trim()).map((x, i) => `<li${difere(S, y => y.riscos.alertas[i]) && tem ? ' style="background:#fff6e0"' : ''}>${x.revisao ? '<span class="alerta">⚠ Pode exigir revisão de cenário.</span> ' : ''}${br(x.texto)}</li>`).join('')}
</ul>`;
  const m5 = difere(S, x => x.riscos);

  // 6. Próximos marcos
  const sec6 = S.marcos.length ? `<table class="t"><tr><th>Data</th><th>Evento</th><th>Relevância</th></tr>${S.marcos.map((m, i) => `<tr${trc(difere(S, x => x.marcos[i]))}><td style="white-space:nowrap">${esc(/^\d{4}-\d{2}-\d{2}$/.test(m.data) ? fmtD(m.data) : m.data)}</td><td>${vz(m.evento)}</td><td>${vz(m.relevancia)}</td></tr>`).join('')}</table>` : '<p class="vz">Nenhum marco informado.</p>';
  const m6 = difere(S, x => x.marcos);

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(nome)}</title><style>${CSS}</style></head><body>
<table class="pg"><thead><tr><td><div class="hdr"><img src="${LOGO_CELESC}" alt="Celesc"><div><b>Diretoria de Regulação</b>${esc(nome)}</div></div></td></tr></thead><tbody><tr><td>
<h1>${esc(S.cfg.titulo)}</h1>
<p class="sub"><b>${esc(nome)}</b> · Dados atualizados até ${esc(fmtD(S.cfg.data))}</p>
<div class="sem">${sem}</div>
${tem ? '<p class="leg">Linhas em amarelo mudaram desde o report anterior.</p>' : ''}
<h2>1. O que mudou nesta semana</h2>${sec1}${sec1b}${sec1c}
${h2('2. Premissas vigentes', premM.some(Boolean) || difere(S, x => x.cenarios))}${sec2}
${h2('3. Realizado x projetado', m3)}${sec3}
<h2>4. Vetores do mercado</h2>
<h3>4.1 Clima${tem && !m41 ? '<span class="sec-ok">· sem alteração</span>' : ''}</h3>${sec41}
<h3>4.2 Economia${tem && !m42 ? '<span class="sec-ok">· sem alteração</span>' : ''}</h3>${sec42}${sec42b}
<h3>4.3 Geração distribuída${tem && !m43 ? '<span class="sec-ok">· sem alteração</span>' : ''}</h3>${sec43}
<h3>4.4 Migração para o mercado livre${tem && !m44 ? '<span class="sec-ok">· sem alteração</span>' : ''}</h3>${sec44}
${h2('5. Impactos e riscos', m5)}${sec5}
${h2('6. Próximos marcos', m6)}${sec6}
<h2>7. Nota metodológica</h2><p class="nota">${br(S.nota)}</p>
${S.assin.nome ? `<div class="ass"><b>${esc(S.assin.nome)}</b><span>${esc(S.assin.cargo)}</span></div>` : ''}
</td></tr></tbody></table>
</body></html>`;
}
