// Estado global: usuário, acesso, rascunho do report (Firestore drafts/{uid})
// e histórico de envios (Firestore reports/*).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { ReportState, sample, cleanState, calc } from './model';

export interface Envio {
  id: string; savedAt: string; dataReport: string; ano: number; ref: number; version: number; note: string;
  by: { uid: string; name: string; email: string };
  kpi: { acc: number | null; desv: number | null; desvPct: number | null; ytd: number | null; merc: number | null; mercG: number | null; next: number | null; nextG: number | null };
  state: unknown; noImgs?: boolean;
}

type Access = 'loading' | 'signedOut' | 'checking' | 'ok' | 'denied' | 'error';
interface Ctx {
  user: User | null; access: Access;
  S: ReportState; ready: boolean; saving: boolean;
  update: (fn: (d: ReportState) => void) => void; replace: (s: ReportState) => void;
  history: Envio[]; histState: 'loading' | 'ok' | 'error';
  saveEnvio: (note: string) => Promise<void>; deleteEnvio: (id: string) => Promise<void>;
  snap: Envio | null; setSnap: (e: Envio | null) => void;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('fora do AppProvider'); return c; };

const n = (v: unknown) => (v == null || !isFinite(Number(v)) ? null : Number(v));
const s = (v: unknown) => (v == null ? '' : String(v));
function cleanEnvio(id: string, d: any): Envio {
  d = d || {}; const k = d.kpi || {}, b = d.by || {};
  return {
    id, savedAt: s(d.savedAt), dataReport: s(d.dataReport).slice(0, 10), ano: n(d.ano) || 0, ref: n(d.ref) || 1, version: n(d.version) || 1, note: s(d.note).slice(0, 600),
    by: { uid: s(b.uid), name: s(b.name), email: s(b.email) },
    kpi: { acc: n(k.acc), desv: n(k.desv), desvPct: n(k.desvPct), ytd: n(k.ytd), merc: n(k.merc), mercG: n(k.mercG), next: n(k.next), nextG: n(k.nextG) },
    state: d.state, noImgs: !!d.noImgs,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<Access>('loading');
  const [S, setS] = useState<ReportState>(sample);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<Envio[]>([]);
  const [histState, setHistState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [snap, setSnap] = useState<Envio | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(S);

  useEffect(() => onAuthStateChanged(auth, async u => {
    setUser(u); setReady(false); setSnap(null);
    if (!u) { setAccess('signedOut'); return; }
    setAccess('checking');
    try {
      const m = await getDoc(doc(db, 'members', (u.email || '').toLowerCase()));
      if (!m.exists()) { setAccess('denied'); return; }
      const d = await getDoc(doc(db, 'drafts', u.uid));
      const st = d.exists() ? cleanState(d.data().state) : sample();
      latest.current = st; setS(st); setReady(true); setAccess('ok');
    } catch (e) {
      // Sem permissão para ler members/{email} também cai aqui.
      setAccess((e as any)?.code === 'permission-denied' ? 'denied' : 'error');
    }
  }), []);

  useEffect(() => {
    if (access !== 'ok') return;
    setHistState('loading');
    const q = query(collection(db, 'reports'), orderBy('savedAt', 'desc'), limit(500));
    return onSnapshot(q, snapq => { setHistory(snapq.docs.map(d => cleanEnvio(d.id, d.data()))); setHistState('ok'); }, () => setHistState('error'));
  }, [access]);

  const persist = useCallback((st: ReportState) => {
    if (!user) return;
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    timer.current = setTimeout(async () => {
      try { await setDoc(doc(db, 'drafts', user.uid), { state: st, updatedAt: new Date().toISOString() }); } catch {}
      setSaving(false);
    }, 900);
  }, [user]);

  const replace = useCallback((st: ReportState) => { latest.current = st; setS(st); persist(st); }, [persist]);
  const update = useCallback((fn: (d: ReportState) => void) => {
    const next: ReportState = JSON.parse(JSON.stringify(latest.current));
    fn(next); replace(next);
  }, [replace]);

  const saveEnvio = useCallback(async (note: string) => {
    if (!user) throw new Error('Faça login novamente.');
    const st: ReportState = JSON.parse(JSON.stringify(latest.current)), K = calc(st), c2 = st.merc[2];
    const same = history.filter(h => h.dataReport === st.cfg.data);
    const version = same.reduce((m, h) => Math.max(m, h.version), 0) + 1;
    const body: Record<string, unknown> = {
      savedAt: new Date().toISOString(), dataReport: st.cfg.data, ano: st.cfg.ano, ref: st.cfg.ref, version, note,
      by: { uid: user.uid, name: user.displayName || '', email: user.email || '' },
      kpi: { acc: K.acc, desv: K.desv, desvPct: K.desvPct, ytd: K.ytd, merc: c2.v[1], mercG: K.g[2][1], next: c2.v[2], nextG: K.g[2][2] },
      state: st,
    };
    if (JSON.stringify(body).length > 900_000) { st.anom.imgs.forEach(i => (i.src = '')); body.noImgs = true; }
    await setDoc(doc(db, 'reports', 'r' + Date.now()), body);
  }, [user, history]);

  const deleteEnvio = useCallback(async (id: string) => { await deleteDoc(doc(db, 'reports', id)); }, []);

  const value = useMemo<Ctx>(() => ({ user, access, S, ready, saving, update, replace, history, histState, saveEnvio, deleteEnvio, snap, setSnap }),
    [user, access, S, ready, saving, update, replace, history, histState, saveEnvio, deleteEnvio, snap]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Caminho tipo "rec.orc.3" para ler/escrever dentro do estado. */
export const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => a?.[k], o);
export function setPath(o: any, p: string, v: unknown) {
  const k = p.split('.'); const last = k.pop() as string;
  k.reduce((a, x) => a[x], o)[last] = v;
}
