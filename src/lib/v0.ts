// Premissas V0 do ano (V0-2026, V0-2027...): o cenário do orçamento contra o qual todo relatório
// do ano de referência é comparado. O V0 usa o mesmo formato do relatório (ReportState sem prev/v0),
// então cada número do relatório tem o seu par no V0 e os desvios saem automaticamente.
import { MS, N, PrevSnap, ReportState, V0Snap, calc, cleanSnap, emptyState, nf, parseNum, sg } from './model';

export type StatusV0 = 'rascunho' | 'aprovado';
export const nomeV0 = (ano: number) => `V0-${ano}`;

/** V0 novo: vazio (só o ano) ou copiado do V0 de outro ano. */
export function novoV0(ano: number, base?: PrevSnap | null): PrevSnap {
  const b = base ? cleanSnap(JSON.parse(JSON.stringify(base))) : (() => { const { prev: _p, v0: _v, ...e } = emptyState(); return e; })();
  b.cfg = { ...b.cfg, ano, serieAno: ano, ref: 12, data: `${ano}-01-01`, dataBase: '' };
  b.rec = { ...b.rec, real: b.rec.real.map(() => null), proj: b.rec.proj.map(() => null) };
  b.mudou = { bullets: [], obs: {} };
  b.marcos = []; b.riscos = { ...b.riscos, alertas: [] };
  b.clima = { ...b.clima, imgs: b.clima.imgs.map(im => ({ ...im, src: '' })) };
  return b;
}

/** Liga o relatório ao V0 aprovado do ano: guarda a cópia e usa a receita orçada do V0. */
export function aplicarV0(S: ReportState, v: V0Snap | null): ReportState {
  if (!v) return { ...S, v0: null };
  const temOrc = v.state.rec.orc.some(x => x != null);
  return { ...S, v0: v, rec: temOrc ? { ...S.rec, orc: [...v.state.rec.orc] } : S.rec };
}
/** O relatório precisa ser atualizado para o V0 aprovado (outro ano, outra versão, ou ainda sem V0)? */
export function v0Desatualizado(S: ReportState, v: V0Snap | null) {
  if (!v) return !!S.v0 && S.v0.ano !== S.cfg.ano;
  return !S.v0 || S.v0.ano !== v.ano || S.v0.versao !== v.versao;
}

export interface LinhaV0 { id: string; secao: string; nome: string; v0: string; atual: string; delta: string; tom: 'bom' | 'ruim' | null }

const media = (xs: N[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Desvios do relatório em relação ao V0 do ano. Só entram os itens preenchidos nos dois lados.
 * tom: 'bom'/'ruim' só onde o sentido é claro (mercado e receita acima do V0 = bom).
 */
export function compararV0(S: ReportState): LinhaV0[] {
  const V = S.v0?.state;
  if (!V) return [];
  const Y = S.cfg.ano, u = S.cfg.un, r = S.cfg.ref, out: LinhaV0[] = [];
  const add = (id: string, secao: string, nome: string, a: N, b: N, o: { d?: number; un?: string; pct?: boolean; pp?: boolean; rs?: boolean; sentido?: 1 | -1 } = {}) => {
    if (a == null || b == null) return;
    const d = o.d ?? 1, dv = b - a, un = o.rs ? ' mi' : o.un ? ` ${o.un}` : '', rs = o.rs ? 'R$ ' : '';
    const delta = Math.abs(dv) < 1e-9 ? 'igual' : `${sg(dv)}${rs}${nf(Math.abs(dv), d)}${o.pp ? ' p.p.' : un}${o.pct && a !== 0 ? ` (${sg(dv)}${nf(Math.abs(dv / a) * 100, 1)}%)` : ''}`;
    out.push({ id, secao, nome, v0: `${rs}${nf(a, d)}${o.pp ? '%' : un}`, atual: `${rs}${nf(b, d)}${o.pp ? '%' : un}`, delta, tom: o.sentido && Math.abs(dv) > 1e-9 ? (dv * o.sentido > 0 ? 'bom' : 'ruim') : null });
  };

  add('merc-ano', 'Mercado', `Mercado ${Y}`, V.merc.ano, S.merc.ano, { d: 0, un: u, pct: true, sentido: 1 });
  add('merc-prox', 'Mercado', `Mercado ${Y + 1}`, V.merc.prox, S.merc.prox, { d: 0, un: u, pct: true, sentido: 1 });

  const KV = calc({ ...S, rec: { ...S.rec, orc: V.rec.orc } });
  const orcV = V.rec.orc.reduce<number>((a, x) => a + (x ?? 0), 0);
  if (orcV) {
    add('rec-ano', 'Receita tarifária', `Receita ${Y} (realizado + projeção)`, orcV, KV.totProj || null, { rs: true, pct: true, sentido: 1 });
    const orcYtd = V.rec.orc.slice(0, r).reduce<number>((a, x) => a + (x ?? 0), 0);
    const realYtd = S.rec.real.slice(0, r).some(x => x != null) ? S.rec.real.slice(0, r).reduce<number>((a, x) => a + (x ?? 0), 0) : null;
    add('rec-ytd', 'Receita tarifária', `Receita acumulada jan–${MS[r - 1].toLowerCase()}`, orcYtd || null, realYtd, { rs: true, pct: true, sentido: 1 });
  }

  const meses = MS.map((_, i) => i).filter(i => i < r && S.clima.atu[i] != null && V.clima.atu[i] != null);
  if (meses.length) add('clima', 'Clima', `Sensação térmica média jan–${MS[meses[meses.length - 1]].toLowerCase()}`, media(meses.map(i => V.clima.atu[i])), media(meses.map(i => S.clima.atu[i])), { un: '°C' });

  for (const e of V.eco) {
    const a = S.eco.find(x => norm(x.nome) === norm(e.nome));
    if (!a || !e.nome.trim()) continue;
    const pp = (t: string) => /%/.test(t);
    add(`eco-sc-${norm(e.nome)}`, 'Economia', `${e.nome} – SC`, parseNum(e.sc), parseNum(a.sc), { pp: pp(e.sc) || pp(a.sc) });
    add(`eco-br-${norm(e.nome)}`, 'Economia', `${e.nome} – Brasil`, parseNum(e.br), parseNum(a.br), { pp: pp(e.br) || pp(a.br) });
  }

  add('gd-mw', 'Geração distribuída', 'Potência instalada de GD', V.gd.mw, S.gd.mw, { d: 0, un: 'MW', pct: true });
  add('gd-comp', 'Geração distribuída', 'Energia compensada de GD', V.gd.comp, S.gd.comp, { un: 'GWh', pct: true });
  add('gd-saldo', 'Geração distribuída', 'Saldo de créditos de GD', V.gd.saldo, S.gd.saldo, { d: 0, un: 'MWh', pct: true });
  add('gd-tarifa', 'Geração distribuída', 'Tarifa B1 (R$/kWh)', V.gd.tarifa, S.gd.tarifa, { d: 5 });
  add('gd-efeito', 'Geração distribuída', 'Efeito da GD no faturado', V.gd.efeito, S.gd.efeito, { un: 'GWh' });

  add('acl-part', 'Mercado livre', 'Participação do ACL', V.acl.part, S.acl.part, { pp: true });
  add('acl-ucs', 'Mercado livre', 'Migrações no mês (UCs)', V.acl.ucs, S.acl.ucs, { d: 0 });
  add('acl-gwh', 'Mercado livre', 'Migrações no mês', V.acl.gwh, S.acl.gwh, { un: 'GWh/ano' });

  add('contr', 'Contratação e Parcela B', `Contratação ${Y}`, V.riscos.contr, S.riscos.contr, { pp: true });
  add('pb', 'Contratação e Parcela B', 'Parcela B + perdas', V.riscos.pb, S.riscos.pb, { rs: true, sentido: 1 });

  for (const p of V.premissas) {
    const a = S.premissas.find(x => x.id === p.id);
    if (!a || !p.valor.trim() || !a.valor.trim()) continue;
    // Limite de contratação: compara só os percentuais (citar ou não o decreto não é mudança).
    const chave = (t: string) => (p.id === 'limite' ? (t.match(/\d+(?:,\d+)?(?=\s*%)/g) || [norm(t)]).join('|') : norm(t));
    if (chave(a.valor) !== chave(p.valor)) out.push({ id: `prem-${p.id}`, secao: 'Premissas', nome: p.nome || a.nome, v0: p.valor, atual: a.valor, delta: 'alterada', tom: null });
  }
  return out;
}
