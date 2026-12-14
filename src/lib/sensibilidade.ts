// Curva de Sensibilidade: impacto na Parcela B de uma variação de receita.
// Impacto = variação de receita × percentual da Parcela B sobre a receita.
// O percentual fica em config/sensibilidade (aprovador e master alteram; todos leem).
import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Autor, useApp } from './store';

export const PCT_PADRAO = 16;
export interface ConfigSens { pct: number; updatedAt: string; updatedBy: Autor | null }

export const impactoPB = (variacao: number, pct: number) => variacao * (pct / 100);

/** R$ com centavos: 1234567.8 → "R$ 1.234.567,80" (sinal à frente). */
export function brl(v: number, comSinal = false) {
  const s = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? '–' : comSinal && v > 0 ? '+' : ''}R$ ${s}`;
}
/** R$ compacto: mil, mi, bi. */
export function brlCurto(v: number, comSinal = false) {
  const a = Math.abs(v), sg = v < 0 ? '–' : comSinal && v > 0 ? '+' : '';
  const f = (x: number, d: number) => x.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
  if (a >= 1e9) return `${sg}R$ ${f(a / 1e9, 2)} bi`;
  if (a >= 1e6) return `${sg}R$ ${f(a / 1e6, a >= 1e8 ? 0 : 1)} mi`;
  if (a >= 1e3) return `${sg}R$ ${f(a / 1e3, 0)} mil`;
  return `${sg}R$ ${f(a, 0)}`;
}

export function useConfigSens() {
  const { user, perfil, pode } = useApp();
  const [cfg, setCfg] = useState<ConfigSens>({ pct: PCT_PADRAO, updatedAt: '', updatedBy: null });
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (!user || !pode.nivel) return;
    return onSnapshot(doc(db, 'config', 'sensibilidade'), d => {
      const x = d.data();
      const pct = Number(x?.pct);
      setCfg({ pct: isFinite(pct) && pct > 0 ? pct : PCT_PADRAO, updatedAt: String(x?.updatedAt || ''), updatedBy: x?.updatedBy ? { uid: String(x.updatedBy.uid || ''), name: String(x.updatedBy.name || '') } : null });
      setPronto(true);
    }, () => setPronto(true));
  }, [user, pode.nivel]);
  const salvarPct = (pct: number) => setDoc(doc(db, 'config', 'sensibilidade'), {
    pct, updatedAt: new Date().toISOString(),
    updatedBy: { uid: user?.uid || '', name: perfil?.name || user?.displayName || user?.email || '' },
  });
  return { cfg, pronto, podeAlterar: pode.nivel >= 3, salvarPct };
}
