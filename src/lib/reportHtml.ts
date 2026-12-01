// Documento HTML completo do relatório, usado para gerar o PDF.
import { ReportState, MF, fmtD, paragraphs, paraText, PKey } from './model';
import { chMerc, chRec, chDev, chClima, chInd } from './charts';
import { LOGO_CELESC } from './logoCelesc';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const sup = (s: string) => esc(s).replace(/¹/g, '<sup>1</sup>').replace(/²/g, '<sup>2</sup>').replace(/\n/g, '<br>');

const CSS = `
@page{size:A4;margin:12mm 18mm 18mm}
body{margin:0;font:13.5px/1.6 Inter,Calibri,Arial,sans-serif;color:#1c2530}
h1{font-size:19px;text-align:center;margin:0 0 18px}
p{margin:0 0 11px;text-align:justify}
figure{margin:14px 0 18px;break-inside:avoid;page-break-inside:avoid}
figure h4{margin:0;font-size:13.5px;color:#17324d}
.cap{font-size:11.5px;color:#6b7785;margin:0 0 4px;text-align:left}
.lg{font-size:11.5px;margin:2px 0 4px}.lg span{margin-right:14px}.lg i{display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:-1px}
.lg i.dash{height:0;border-top:2px dashed #999;width:16px;vertical-align:3px}
svg{width:100%;height:auto;display:block}
.maps{display:flex;gap:8px}.maps div{flex:1;text-align:center;font-size:11.5px;font-weight:700}.maps img{width:100%;border:1px solid #ddd;margin-top:3px}
.src{font-size:11px;color:#5d6b78;text-align:left}
sup{font-size:9px}
.fn{border-top:1px solid #aab;width:180px;margin:24px 0 6px}
.fns p{font-size:11px;line-height:1.4;margin:0 0 3px;text-align:left}
table.pg{width:100%;border-collapse:collapse}table.pg>thead>tr>td,table.pg>tbody>tr>td{padding:0}
.hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:1.5px solid #f2a516;padding-bottom:2.5mm;margin-bottom:7mm}
.hdr img{height:12mm;width:auto}
.hdr div{text-align:right;font-size:10.5px;line-height:1.35;color:#5d6b78}.hdr b{display:block;color:#17324d;font-size:11.5px}
`;

export function reportHtml(S: ReportState) {
  const P = paragraphs(S), Y = +S.cfg.ano, r = +S.cfg.ref;
  const p = (k: PKey) => `<p>${sup(paraText(S, k, P))}</p>`;
  const per = `Janeiro a ${MF[r - 1]} de ${Y}`;
  const imgs = S.anom.imgs.filter(i => i.src);
  const link = /^https:\/\//.test(S.ind.link) ? `<p><sup>2</sup> ${esc(S.ind.link)}</p>` : '';
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(S.cfg.titulo)}</title><style>${CSS}</style></head><body>
<table class="pg"><thead><tr><td><div class="hdr"><img src="${LOGO_CELESC}" alt="Celesc"><div><b>Diretoria de Regulação</b>Report de ${esc(fmtD(S.cfg.data))}</div></div></td></tr></thead><tbody><tr><td>
<h1>${esc(S.cfg.titulo)}</h1>
${p('p1')}
<figure><h4>Faturamento de Energia (${esc(S.cfg.un)}) - Evolução</h4>${chMerc(S)}</figure>
${p('p2')}${p('p3')}
<figure><h4>RECEITA TARIFÁRIA | ORÇAMENTO X REALIZADO</h4><p class="cap">${per} • valores em bilhões</p><div class="lg"><span><i style="background:#24476b"></i>Orçamento</span><span><i style="background:#e58a35"></i>Realizado</span></div>${chRec(S)}</figure>
<figure><h4>RECEITA TARIFÁRIA | DESVIO DO ORÇAMENTO</h4><p class="cap">Realizado menos orçamento • ${per} • R$ MM</p>${chDev(S)}</figure>
${p('p4')}
<figure><h4>Sensação Térmica Média</h4><div class="lg"><span><i class="dash"></i>Histórico</span><span><i style="background:#1f3f99"></i>${Y - 1}</span><span><i style="background:#e02424"></i>${Y}</span></div>${chClima(S)}<p class="src">Ranking: posição de cada mês entre os ${S.clima.n} anos do histórico (${S.clima.ini}-${Y}), da maior para a menor sensação térmica.</p></figure>
${p('p5')}
${imgs.length ? `<figure><h4 style="text-align:center">${esc(S.anom.titulo)}</h4><div class="maps">${imgs.map(i => `<div>${esc(i.l)}<img src="${i.src}"></div>`).join('')}</div><p class="src">${esc(S.anom.fonte)}</p></figure>` : ''}
${p('p6')}
<figure><h4>Produção industrial – Santa Catarina x Brasil | ${esc(S.ind.mes)}</h4><div class="lg"><span><i style="background:#1f77b4"></i>Santa Catarina</span><span><i style="background:#f28c28"></i>Brasil</span></div>${chInd(S)}<p class="src">* Mensal: variação contra o mês anterior, com ajuste sazonal.</p></figure>
${p('p7')}${p('p8')}
<div class="fn"></div><div class="fns"><p><sup>1</sup> As variáveis econômicas são obtidas por meio da empresa ${esc(S.cfg.fEcon)} e as variáveis climáticas por meio da ${esc(S.cfg.fClima)}.</p>${link}</div>
</td></tr></tbody></table>
</body></html>`;
}
