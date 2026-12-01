// Estado global: usuário, perfil de acesso (Firestore users/{uid}), rascunho do report
// (drafts/{uid}, área de trabalho de cada pessoa), rascunhos compartilhados (rascunhos/*)
// e histórico de envios (reports/*).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { ReportState, sample, cleanState, calc } from './model';

export interface Envio {
  id: string; savedAt: string; dataReport: string; ano: number; ref: number; version: number; note: string;
  by: { uid: string; name: string; email: string };
  kpi: { acc: number | null; desv: number | null; desvPct: number | null; ytd: number | null; merc: number | null; mercG: number | null; next: number | null; nextG: number | null };
  state: unknown; noImgs?: boolean;
}

export interface Autor { uid: string; name: string }
export interface Rascunho {
  id: string; titulo: string; status: 'aberto' | 'enviado'; envioId: string;
  createdAt: string; createdBy: Autor; updatedAt: string; updatedBy: Autor; state: unknown;
}
/** Rascunho aberto na área de trabalho: id, título e a versão (updatedAt) que foi carregada. */
export interface Atual { id: string; titulo: string; base: string }
export type SalvarRascunho = { ok: true } | { ok: false; conflito: { nome: string; em: string } };

export type Status = 'pendente' | 'ativo' | 'bloqueado';
export type Role = 'membro' | 'master';
export interface Perfil { uid: string; email: string; name: string; provider: string; status: Status; role: Role; createdAt: string }
export const cleanPerfil = (uid: string, d: any): Perfil => ({
  uid, email: s(d?.email), name: s(d?.name), provider: s(d?.provider), createdAt: s(d?.createdAt),
  status: (['pendente', 'ativo', 'bloqueado'].includes(d?.status) ? d.status : 'pendente') as Status,
  role: (d?.role === 'master' ? 'master' : 'membro') as Role,
});

type Access = 'loading' | 'signedOut' | 'unverified' | 'checking' | 'pending' | 'blocked' | 'ok' | 'error';
interface Ctx {
  user: User | null; access: Access; perfil: Perfil | null; isMaster: boolean; recheck: () => Promise<void>;
  S: ReportState; ready: boolean; saving: boolean;
  update: (fn: (d: ReportState) => void) => void; replace: (s: ReportState) => void;
  history: Envio[]; histState: 'loading' | 'ok' | 'error';
  saveEnvio: (note: string) => Promise<void>; deleteEnvio: (id: string) => Promise<void>;
  snap: Envio | null; setSnap: (e: Envio | null) => void;
  rascunhos: Rascunho[]; atual: Atual | null; alterado: boolean;
  salvarRascunho: (titulo: string, modo: 'atualizar' | 'novo', forcar?: boolean) => Promise<SalvarRascunho>;
  abrirRascunho: (r: Rascunho) => void; excluirRascunho: (id: string) => Promise<void>; desvincular: () => void;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('fora do AppProvider'); return c; };

const n = (v: unknown) => (v == null || !isFinite(Number(v)) ? null : Number(v));
const s = (v: unknown) => (v == null ? '' : String(v));
const autor = (a: any): Autor => ({ uid: s(a?.uid), name: s(a?.name) });
function cleanRascunho(id: string, d: any): Rascunho {
  d = d || {};
  return { id, titulo: s(d.titulo).slice(0, 120) || 'Sem título', status: d.status === 'enviado' ? 'enviado' : 'aberto', envioId: s(d.envioId),
    createdAt: s(d.createdAt), createdBy: autor(d.createdBy), updatedAt: s(d.updatedAt), updatedBy: autor(d.updatedBy), state: d.state };
}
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
  const [rascunhos, setRascunhos] = useState<Rascunho[]>([]);
  const [atual, setAtualState] = useState<Atual | null>(null);
  const [alterado, setAlteradoState] = useState(false);
  const atualRef = useRef<Atual | null>(null);
  const alteradoRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(S);

  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const perfilUnsub = useRef<Unsubscribe | null>(null);
  const draftLoaded = useRef(false);

  const evaluate = useCallback(async (u: User | null) => {
    perfilUnsub.current?.(); perfilUnsub.current = null;
    setUser(u); setReady(false); setSnap(null); setPerfil(null); draftLoaded.current = false;
    if (!u) { setAccess('signedOut'); return; }
    const isPassword = u.providerData.some(p => p.providerId === 'password') && !u.providerData.some(p => p.providerId === 'google.com');
    if (isPassword && !u.emailVerified) { setAccess('unverified'); return; }
    setAccess('checking');
    const email = (u.email || '').toLowerCase();
    try {
      const ref = doc(db, 'users', u.uid);
      if (!(await getDoc(ref)).exists()) {
        // Convite feito pelo master libera o acesso direto no primeiro login.
        let inv: any = null;
        try { const i = await getDoc(doc(db, 'invites', email)); if (i.exists()) inv = i.data(); } catch {}
        await setDoc(ref, {
          email, name: u.displayName || email.split('@')[0], provider: isPassword ? 'senha' : 'google', createdAt: new Date().toISOString(),
          status: inv ? 'ativo' : 'pendente', role: inv?.role === 'master' ? 'master' : 'membro',
        });
      }
      perfilUnsub.current = onSnapshot(ref, async snapP => {
        const p = cleanPerfil(u.uid, snapP.data());
        setPerfil(p);
        if (p.status === 'pendente') { setAccess('pending'); return; }
        if (p.status === 'bloqueado') { setAccess('blocked'); return; }
        if (!draftLoaded.current) {
          draftLoaded.current = true;
          try {
            const d = await getDoc(doc(db, 'drafts', u.uid));
            const st = d.exists() ? cleanState(d.data().state) : sample();
            latest.current = st; setS(st);
            const cur = d.exists() ? d.data().current : null;
            const at: Atual | null = cur?.id ? { id: s(cur.id), titulo: s(cur.titulo), base: s(cur.base) } : null;
            atualRef.current = at; setAtualState(at);
            alteradoRef.current = !!(d.exists() && d.data().alterado); setAlteradoState(alteradoRef.current);
          } catch {}
          setReady(true);
        }
        setAccess('ok');
      }, () => setAccess('error'));
    } catch {
      setAccess('error');
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, u => { evaluate(u); }), [evaluate]);
  useEffect(() => () => perfilUnsub.current?.(), []);

  /** Recarrega a conta (ex.: depois de confirmar o e-mail) e reavalia o acesso. */
  const recheck = useCallback(async () => {
    const u = auth.currentUser;
    if (!u) return;
    await u.reload();
    await u.getIdToken(true);
    await evaluate(auth.currentUser);
  }, [evaluate]);

  useEffect(() => {
    if (access !== 'ok') return;
    const q = query(collection(db, 'reports'), orderBy('savedAt', 'desc'), limit(500));
    return onSnapshot(q, snapq => { setHistory(snapq.docs.map(d => cleanEnvio(d.id, d.data()))); setHistState('ok'); }, () => setHistState('error'));
  }, [access]);

  useEffect(() => {
    if (access !== 'ok') return;
    const q = query(collection(db, 'rascunhos'), orderBy('updatedAt', 'desc'), limit(200));
    return onSnapshot(q, sq => setRascunhos(sq.docs.map(d => cleanRascunho(d.id, d.data()))), () => {});
  }, [access]);

  /** Grava a área de trabalho (drafts/{uid}) com o rascunho vinculado. */
  const persist = useCallback((st: ReportState, now = false) => {
    if (!user) return;
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    const write = async () => {
      try { await setDoc(doc(db, 'drafts', user.uid), { state: st, updatedAt: new Date().toISOString(), current: atualRef.current, alterado: alteradoRef.current }); } catch {}
      setSaving(false);
    };
    if (now) write(); else timer.current = setTimeout(write, 900);
  }, [user]);

  const setVinculo = (at: Atual | null, alt: boolean) => { atualRef.current = at; setAtualState(at); alteradoRef.current = alt; setAlteradoState(alt); };

  const replace = useCallback((st: ReportState) => { latest.current = st; setS(st); persist(st); }, [persist]);
  const update = useCallback((fn: (d: ReportState) => void) => {
    const next: ReportState = JSON.parse(JSON.stringify(latest.current));
    fn(next);
    if (!alteradoRef.current) { alteradoRef.current = true; setAlteradoState(true); }
    replace(next);
  }, [replace]);

  const quem = useCallback((): Autor => ({ uid: user?.uid || '', name: user?.displayName || user?.email || '' }), [user]);

  const salvarRascunho = useCallback(async (titulo: string, modo: 'atualizar' | 'novo', forcar = false): Promise<SalvarRascunho> => {
    if (!user) throw new Error('Faça login novamente.');
    const st: ReportState = JSON.parse(JSON.stringify(latest.current)), agora = new Date().toISOString();
    const at = atualRef.current;
    if (modo === 'atualizar' && at) {
      const ref = doc(db, 'rascunhos', at.id), remoto = await getDoc(ref);
      if (remoto.exists() && remoto.data().status !== 'enviado') {
        const r = cleanRascunho(at.id, remoto.data());
        if (!forcar && r.updatedAt !== at.base && r.updatedBy.uid !== user.uid) return { ok: false, conflito: { nome: r.updatedBy.name, em: r.updatedAt } };
        await updateDoc(ref, { titulo, state: st, updatedAt: agora, updatedBy: quem() });
        setVinculo({ id: at.id, titulo, base: agora }, false);
        persist(st, true);
        return { ok: true };
      }
    }
    const id = 'd' + Date.now();
    await setDoc(doc(db, 'rascunhos', id), { titulo, status: 'aberto', envioId: '', state: st, createdAt: agora, createdBy: quem(), updatedAt: agora, updatedBy: quem() });
    setVinculo({ id, titulo, base: agora }, false);
    persist(st, true);
    return { ok: true };
  }, [user, quem, persist]);

  const abrirRascunho = useCallback((r: Rascunho) => {
    const st = cleanState(r.state);
    setVinculo({ id: r.id, titulo: r.titulo, base: r.updatedAt }, false);
    latest.current = st; setS(st); persist(st, true);
  }, [persist]);

  const excluirRascunho = useCallback(async (id: string) => {
    await deleteDoc(doc(db, 'rascunhos', id));
    if (atualRef.current?.id === id) { setVinculo(null, true); persist(latest.current, true); }
  }, [persist]);

  const desvincular = useCallback(() => { setVinculo(null, true); persist(latest.current, true); }, [persist]);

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
    const envioId = 'r' + Date.now();
    await setDoc(doc(db, 'reports', envioId), body);
    const at = atualRef.current;
    if (at) {
      try { await updateDoc(doc(db, 'rascunhos', at.id), { status: 'enviado', envioId, updatedAt: new Date().toISOString(), updatedBy: quem() }); } catch {}
      setVinculo(null, false);
      persist(latest.current, true);
    }
  }, [user, history, quem, persist]);

  const deleteEnvio = useCallback(async (id: string) => { await deleteDoc(doc(db, 'reports', id)); }, []);

  const value = useMemo<Ctx>(() => ({ user, access, perfil, isMaster: perfil?.role === 'master' && perfil.status === 'ativo', recheck, S, ready, saving, update, replace, history, histState, saveEnvio, deleteEnvio, snap, setSnap, rascunhos, atual, alterado, salvarRascunho, abrirRascunho, excluirRascunho, desvincular }),
    [user, access, perfil, recheck, S, ready, saving, update, replace, history, histState, saveEnvio, deleteEnvio, snap, rascunhos, atual, alterado, salvarRascunho, abrirRascunho, excluirRascunho, desvincular]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Caminho tipo "rec.orc.3" para ler/escrever dentro do estado. */
export const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => a?.[k], o);
export function setPath(o: any, p: string, v: unknown) {
  const k = p.split('.'); const last = k.pop() as string;
  k.reduce((a, x) => a[x], o)[last] = v;
}
