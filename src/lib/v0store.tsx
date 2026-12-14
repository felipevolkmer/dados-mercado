// Premissas V0 no Firestore:
//   v0/{ano}             ano, status ('rascunho' | 'aprovado'), versaoAtual, state (em edição),
//                        aprovado { ano, versao, aprovadoEm, aprovadoPor, state } | null (cópia em uso pelos relatórios),
//                        createdAt/By, updatedAt/By
//   v0/{ano}/versoes/{n} n, state, at, by, nota, acao ('edicao' | 'aprovacao' | 'reabertura')
// Aprovador e master criam, editam, aprovam e reabrem. Enquanto reaberto, os relatórios seguem
// usando a última versão aprovada.
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, onSnapshot, orderBy, query, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { PrevSnap, V0Snap, cleanSnap, cleanV0Snap } from './model';
import { StatusV0, novoV0 } from './v0';
import { Autor, useApp } from './store';

export interface V0Doc {
  ano: number; status: StatusV0; versaoAtual: number; state: PrevSnap; aprovado: V0Snap | null;
  createdAt: string; createdBy: Autor; updatedAt: string; updatedBy: Autor;
}
export interface VersaoV0 { n: number; at: string; by: Autor; nota: string; acao: 'edicao' | 'aprovacao' | 'reabertura' }

const s = (v: unknown) => (v == null ? '' : String(v));
const autor = (a: any): Autor => ({ uid: s(a?.uid), name: s(a?.name) });
const cleanDoc = (d: any): V0Doc => ({
  ano: Number(d?.ano) || 0, status: d?.status === 'aprovado' ? 'aprovado' : 'rascunho', versaoAtual: Number(d?.versaoAtual) || 0,
  state: cleanSnap(d?.state), aprovado: cleanV0Snap(d?.aprovado),
  createdAt: s(d?.createdAt), createdBy: autor(d?.createdBy), updatedAt: s(d?.updatedAt), updatedBy: autor(d?.updatedBy),
});
const semUndef = (x: unknown) => JSON.parse(JSON.stringify(x));

/** V0 aprovado de um ano (para ligar ao relatório). */
export async function v0AprovadoDe(ano: number): Promise<V0Snap | null> {
  try { const d = await getDoc(doc(db, 'v0', String(ano))); return d.exists() ? cleanDoc(d.data()).aprovado : null; } catch { return null; }
}

/** Lista dos V0 e as ações (aprovador e master). */
export function useV0() {
  const { user, perfil, pode } = useApp();
  const [lista, setLista] = useState<V0Doc[]>([]);
  const [pronto, setPronto] = useState(false);
  const podeEditar = pode.nivel >= 3;
  useEffect(() => {
    if (!user || !pode.nivel) return;
    return onSnapshot(collection(db, 'v0'), q => { setLista(q.docs.map(d => cleanDoc(d.data())).sort((a, b) => b.ano - a.ano)); setPronto(true); }, () => setPronto(true));
  }, [user, pode.nivel]);

  const eu = (): Autor => ({ uid: user?.uid || '', name: perfil?.name || user?.displayName || user?.email || '' });

  /** Grava uma ação como nova versão (transação: evita sobrescrever quem salvou antes). */
  const gravar = async (ano: number, acao: VersaoV0['acao'], nota: string, mut: (d: V0Doc | null, agora: string, quem: Autor) => Partial<V0Doc> & { state: PrevSnap }, base?: number) => {
    const ref = doc(db, 'v0', String(ano)), agora = new Date().toISOString(), quem = eu();
    return runTransaction(db, async t => {
      const cur = await t.get(ref);
      const d = cur.exists() ? cleanDoc(cur.data()) : null;
      if (base != null && d && d.versaoAtual !== base) throw Object.assign(new Error('conflito'), { conflito: { n: d.versaoAtual, nome: d.updatedBy.name, em: d.updatedAt } });
      const n = (d?.versaoAtual || 0) + 1, campos = mut(d, agora, quem);
      const novo = { ...(d ? {} : { ano, createdAt: agora, createdBy: quem, aprovado: null, status: 'rascunho' }), ...campos, versaoAtual: n, updatedAt: agora, updatedBy: quem };
      t.set(ref, semUndef(novo), { merge: true });
      t.set(doc(db, 'v0', String(ano), 'versoes', String(n)), semUndef({ n, state: campos.state, at: agora, by: quem, nota: nota.slice(0, 300), acao }));
      return n;
    });
  };

  const criar = (ano: number, base: PrevSnap | null) => gravar(ano, 'edicao', base ? 'Criado a partir de outro V0' : 'Criado', () => ({ state: novoV0(ano, base) }));
  const salvar = (ano: number, state: PrevSnap, nota: string, base: number) => gravar(ano, 'edicao', nota, () => ({ state, status: 'rascunho' as StatusV0 }), base);
  const aprovar = (ano: number, state: PrevSnap, nota: string, base: number) => gravar(ano, 'aprovacao', nota, (_d, agora, quem) => ({
    state, status: 'aprovado' as StatusV0,
    aprovado: { ano, versao: base + 1, aprovadoEm: agora, aprovadoPor: quem.name, state },
  }), base);
  const reabrir = (ano: number, d: V0Doc, motivo: string) => gravar(ano, 'reabertura', motivo, () => ({ state: d.state, status: 'rascunho' as StatusV0 }), d.versaoAtual);

  return { lista, pronto, podeEditar, criar, salvar, aprovar, reabrir };
}

/** Histórico de versões de um V0. */
export function useVersoesV0(ano: number | null) {
  const [v, setV] = useState<{ ano: number; lista: VersaoV0[] }>({ ano: 0, lista: [] });
  const { pode } = useApp();
  useEffect(() => {
    if (!ano || !pode.nivel) return;
    return onSnapshot(query(collection(db, 'v0', String(ano), 'versoes'), orderBy('n', 'desc')),
      q => setV({ ano, lista: q.docs.map(d => { const x = d.data(); return { n: Number(x.n) || 0, at: s(x.at), by: autor(x.by), nota: s(x.nota), acao: x.acao === 'aprovacao' || x.acao === 'reabertura' ? x.acao : 'edicao' }; }) }), () => setV({ ano, lista: [] }));
  }, [ano, pode.nivel]);
  return v.ano === ano ? v.lista : [];
}
