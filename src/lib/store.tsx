// Estado global do app.
//
// Modelo de dados (Firestore):
//   relatorios/{rid}                 resumo do relatório (sem o estado completo)
//     titulo, modelo, status ('rascunho' | 'aprovacao' | 'enviado'), dataReport, ano, ref, kpi,
//     createdAt/createdBy, updatedAt/updatedBy, versaoAtual, enviadoAt/enviadoBy, nota
//   relatorios/{rid}/versoes/{n}     cada versão salva: n, state, at, by, nota
//   drafts/{uid}                     edição em andamento de cada pessoa: rid, base, state, alterado
//   v0/{ano}                         premissas V0 do ano (ver lib/v0store.tsx); o relatório guarda uma cópia em state.v0
//   reports/*, rascunhos/*           formatos antigos (somente leitura / conversão)
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, setDoc, where, writeBatch, deleteDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { ReportState, TipoRel, emptyState, cleanState, cleanV0Snap, calc, mesclarEdicao, nomeReport, resumoAlteracoes, proximoDe, quintaDe, segundaDe, semanaIso } from './model';
import { comFocus } from './focus';
import { MODELO_PADRAO, MODELOS } from '@/modelos';
import { aplicarV0, v0Desatualizado } from './v0';

const n = (v: unknown) => (v == null || !isFinite(Number(v)) ? null : Number(v));
const s = (v: unknown) => (v == null ? '' : String(v));

export interface Autor { uid: string; name: string }
const autor = (a: any): Autor => ({ uid: s(a?.uid), name: s(a?.name) });

export interface Kpi { acc: number | null; desv: number | null; desvPct: number | null; ytd: number | null; merc: number | null; mercG: number | null; next: number | null; nextG: number | null; contr: number | null }
const cleanKpi = (k: any): Kpi => ({ acc: n(k?.acc), desv: n(k?.desv), desvPct: n(k?.desvPct), ytd: n(k?.ytd), merc: n(k?.merc), mercG: n(k?.mercG), next: n(k?.next), nextG: n(k?.nextG), contr: n(k?.contr) });
export function kpiDe(st: ReportState): Kpi {
  const K = calc(st), tem = K.totOrc !== 0;
  return { acc: tem ? K.acc : null, desv: tem ? K.desv : null, desvPct: tem ? K.desvPct : null, ytd: tem ? K.ytd : null, merc: st.merc.ano, mercG: st.merc.anoVar, next: st.merc.prox, nextG: st.merc.proxVar, contr: st.riscos.contr };
}

export type Origem = 'relatorio' | 'envio-antigo' | 'rascunho-antigo';
export type StatusRel = 'rascunho' | 'aprovacao' | 'enviado';
export const STATUS_REL: Record<StatusRel, { l: string; fg: string; bg: string }> = {
  rascunho: { l: 'Rascunho', fg: '#9a5b14', bg: '#fbeee2' },
  aprovacao: { l: 'Em aprovação', fg: '#5b3fa0', bg: '#efeafb' },
  enviado: { l: 'Enviado', fg: '#0e7f6e', bg: '#e3f3f0' },
};
const cleanStatus = (v: unknown): StatusRel => (v === 'enviado' ? 'enviado' : v === 'aprovacao' ? 'aprovacao' : 'rascunho');
export interface Relatorio {
  id: string; origem: Origem; titulo: string; modelo: string; status: StatusRel;
  /** Nome próprio dado na aba Dados (vazio = nome automático). */
  nomeProprio: string;
  /** Report semanal: número, segunda-feira da semana e se foi aberto automaticamente. */
  numero: number | null; semana: string; automatico: boolean;
  /** Semanal (numero = semana do ano) ou extraordinário (numero = sequência do ano). */
  tipo: TipoRel; serieAno: number;
  dataReport: string; ano: number; ref: number; kpi: Kpi;
  createdAt: string; createdBy: Autor; updatedAt: string; updatedBy: Autor;
  versaoAtual: number; enviadoAt: string; enviadoBy: Autor; nota: string;
  state?: unknown; // só nos formatos antigos
}
/** O que a pessoa fez ao gerar a versão. */
export type Acao = 'criacao' | 'edicao' | 'aprovacao' | 'devolucao' | 'envio' | 'restauracao' | 'reabertura';
export const ACAO_L: Record<Acao, string> = {
  criacao: 'Criou o relatório', edicao: 'Salvou alterações', aprovacao: 'Enviou para aprovação',
  devolucao: 'Devolveu para rascunho', envio: 'Aprovou e enviou', restauracao: 'Restaurou uma versão', reabertura: 'Reabriu para correção',
};
export interface Versao { n: number; at: string; by: Autor; nota: string; acao: Acao; state: unknown }
/** Versões gravadas antes do campo "acao": deduz pela nota padrão. */
function acaoDe(d: any): Acao {
  if (typeof d?.acao === 'string' && d.acao in ACAO_L) return d.acao as Acao;
  const t = s(d?.nota);
  if (n(d?.n) === 1) return 'criacao';
  if (t === 'Aprovado e enviado' || t === 'Versão enviada') return 'envio';
  if (t === 'Enviado para aprovação') return 'aprovacao';
  if (t === 'Devolvido para ajustes') return 'devolucao';
  if (t.startsWith('Restaurada a partir')) return 'restauracao';
  return 'edicao';
}

function cleanRel(id: string, d: any): Relatorio {
  d = d || {};
  return {
    id, origem: 'relatorio', nomeProprio: s(d.nomeProprio).slice(0, 120), titulo: s(d.titulo).slice(0, 120) || 'Sem título', modelo: s(d.modelo) || 'mercado', status: cleanStatus(d.status),
    ...(() => {
      const semana = s(d.semana).slice(0, 10), tipo: TipoRel = d.tipo === 'extraordinario' ? 'extraordinario' : 'semanal';
      // Reports semanais antigos sem número: a semana do ano vem da segunda-feira.
      const w = tipo === 'semanal' && /^\d{4}-\d{2}-\d{2}$/.test(semana) ? semanaIso(semana) : null;
      return { tipo, semana, numero: n(d.numero) ?? w?.semana ?? null, serieAno: n(d.serieAno) || w?.ano || Number(s(d.dataReport).slice(0, 4)) || 0, automatico: d.automatico === true };
    })(),
    dataReport: s(d.dataReport).slice(0, 10), ano: n(d.ano) || 0, ref: n(d.ref) || 1, kpi: cleanKpi(d.kpi),
    createdAt: s(d.createdAt), createdBy: autor(d.createdBy), updatedAt: s(d.updatedAt), updatedBy: autor(d.updatedBy),
    versaoAtual: n(d.versaoAtual) || 1, enviadoAt: s(d.enviadoAt), enviadoBy: autor(d.enviadoBy), nota: s(d.nota).slice(0, 600),
  };
}
/** Nome exibido: "Report Semana X de ANO - dd/mm/aaaa" ou "Relatório Extraordinário Y de ANO - dd/mm/aaaa". */
export const nomeRel = (r: Relatorio | null | undefined) => (!r ? '' : r.nomeProprio ? r.nomeProprio : r.origem === 'relatorio' && r.numero != null ? nomeReport(r.tipo, r.numero, r.serieAno, r.dataReport) : r.titulo);
/** Garante no estado o tipo e o número do relatório (reports criados antes do nome novo). */
function comNome(st: ReportState, r: Relatorio | null | undefined): ReportState {
  if (r && r.origem === 'relatorio' && st.cfg.numero == null && r.numero != null) st.cfg = { ...st.cfg, tipo: r.tipo, numero: r.numero, serieAno: r.serieAno };
  return st;
}

/** Envios do formato antigo (coleção reports) aparecem como enviados, somente leitura. */
function legadoEnvio(id: string, d: any): Relatorio {
  d = d || {}; const b = autor(d.by);
  return {
    id, origem: 'envio-antigo', nomeProprio: '', titulo: `Report ${s(d.dataReport).slice(0, 10).split('-').reverse().join('/')}`, modelo: 'mercado', status: 'enviado', numero: null, semana: '', automatico: false, tipo: 'semanal', serieAno: 0,
    dataReport: s(d.dataReport).slice(0, 10), ano: n(d.ano) || 0, ref: n(d.ref) || 1, kpi: cleanKpi(d.kpi),
    createdAt: s(d.savedAt), createdBy: b, updatedAt: s(d.savedAt), updatedBy: b, versaoAtual: n(d.version) || 1,
    enviadoAt: s(d.savedAt), enviadoBy: b, nota: s(d.note).slice(0, 600), state: d.state,
  };
}
/** Rascunhos do formato anterior: só servem para o modelo antigo, que saiu do app. */
function legadoRascunho(_id: string, _d: unknown): Relatorio | null { return null; }

export type Status = 'pendente' | 'ativo' | 'bloqueado';
/** Perfis de acesso, do menor para o maior. "membro" (formato anterior) vale como editor. */
export type Role = 'visualizador' | 'editor' | 'aprovador' | 'master';
export const ROLES: Role[] = ['visualizador', 'editor', 'aprovador', 'master'];
export const ROLE_INFO: Record<Role, { l: string; d: string }> = {
  visualizador: { l: 'Visualizador', d: 'Vê apenas os relatórios já enviados.' },
  editor: { l: 'Editor', d: 'Cria relatórios e edita os próprios em rascunho ou em aprovação.' },
  aprovador: { l: 'Aprovador', d: 'Edita qualquer relatório em rascunho ou em aprovação, aprova para envio e aprova novos cadastros.' },
  master: { l: 'Master', d: 'Tudo o que o aprovador faz, gerencia usuários e exclui relatórios enviados.' },
};
export const cleanRole = (v: unknown): Role => (v === 'master' || v === 'aprovador' || v === 'visualizador' ? v : v === 'editor' || v === 'membro' ? 'editor' : 'visualizador');
export const nivel = (r: Role | undefined) => (r ? ROLES.indexOf(r) + 1 : 0);
export interface Perfil {
  uid: string; email: string; name: string; provider: string; status: Status; role: Role; createdAt: string; aprovadoPor: string; aprovadoEm: string;
  cargo: string; telefone: string;
  /** Conta cadastrada pelo master (entra sem confirmar e-mail). */ criadoPeloMaster: boolean; criadoPor: string;
  /** Precisa trocar a senha temporária no primeiro acesso. */ senhaTemporaria: boolean;
}
export const cleanPerfil = (uid: string, d: any): Perfil => ({
  uid, email: s(d?.email), name: s(d?.name), provider: s(d?.provider), createdAt: s(d?.createdAt),
  status: (['pendente', 'ativo', 'bloqueado'].includes(d?.status) ? d.status : 'pendente') as Status,
  role: cleanRole(d?.role), aprovadoPor: s(d?.aprovadoPor), aprovadoEm: s(d?.aprovadoEm),
  cargo: s(d?.cargo), telefone: s(d?.telefone), criadoPeloMaster: d?.criadoPeloMaster === true, criadoPor: s(d?.criadoPor), senhaTemporaria: d?.senhaTemporaria === true,
});

/** O que cada perfil pode fazer (as mesmas regras valem no servidor, em firestore.rules). */
export interface Permissoes {
  nivel: number; criar: boolean; aprovar: boolean;
  /** Enviado → rascunho: só o master. */
  reabrir: (r: Relatorio | null) => boolean;
  editar: (r: Relatorio | null) => boolean; excluir: (r: Relatorio | null) => boolean;
}
export function permissoes(p: Perfil | null): Permissoes {
  const nv = p && p.status === 'ativo' && !p.senhaTemporaria ? nivel(p.role) : 0, uid = p?.uid;
  const aberto = (r: Relatorio) => r.origem !== 'envio-antigo' && r.status !== 'enviado';
  const meu = (r: Relatorio) => r.createdBy.uid === uid;
  return {
    nivel: nv, criar: nv >= 2, aprovar: nv >= 3,
    reabrir: r => !!r && nv === 4 && r.origem === 'relatorio' && r.status === 'enviado',
    // Editor: os próprios e os reports abertos automaticamente na segunda-feira.
    editar: r => !!r && aberto(r) && (nv >= 3 || (nv === 2 && (meu(r) || r.automatico))),
    excluir: r => !!r && r.origem !== 'rascunho-antigo' && (nv === 4 || r.origem === 'relatorio' && (aberto(r) && (nv === 3 || (nv === 2 && meu(r))))),
  };
}

type Access = 'loading' | 'signedOut' | 'unverified' | 'checking' | 'pending' | 'blocked' | 'ok' | 'error';
export type Resultado = { ok: true; n?: number } | { ok: false; conflito: { n: number; nome: string; em: string } };
export interface NovoRelatorio {
  /** Ignorado: o nome é gerado (semana do ano ou sequência de extraordinários). */
  titulo: string; data: string; ref: number; modelo?: string; base: string /* id do relatório, 'excel' ou 'branco' */; estado?: ReportState; arquivo?: string;
  /** Report semanal (ordinário): id, segunda-feira da semana e se foi criado à mão (recriação). */
  auto?: { id: string; semana: string; manual?: boolean };
}

export interface Mesclada { de: number; para: number; por: string; conflitos: string[]; prefere: 'meu' | 'deles' }

interface Ctx {
  user: User | null; access: Access; perfil: Perfil | null; isMaster: boolean; pode: Permissoes; recheck: () => Promise<void>;
  relatorios: Relatorio[]; listaPronta: boolean;
  /** Relatório em que tenho alterações ainda não salvas como versão (se houver). */
  pendente: string | null;
  /** Dados da área de trabalho do formato anterior (antes dos relatórios versionados). */
  areaAntiga: boolean;
  // editor do relatório aberto
  rid: string | null; meta: Relatorio | null; S: ReportState; ready: boolean; saving: boolean;
  alterado: boolean; base: number; vendoVersao: number | null; somenteLeitura: boolean;
  /** Edição minha feita sobre uma versão antiga, aplicada por cima da versão atual ao abrir. */
  mesclada: Mesclada | null; resolverConflitos: (prefere: 'meu' | 'deles') => void; fecharMesclada: () => void;
  abrir: (rid: string, versao?: number | null) => Promise<void>;
  update: (fn: (d: ReportState) => void) => void; replace: (s: ReportState) => void;
  salvarVersao: (nota: string, forcar?: boolean) => Promise<Resultado>;
  /** Nota sugerida: o que mudou desde a versão aberta. */
  resumoAlteracoes: () => string;
  /** Rascunho → em aprovação. */
  pedirAprovacao: (nota: string) => Promise<Resultado>;
  /** Em aprovação → rascunho (devolver para ajustes). */
  devolver: (nota: string) => Promise<Resultado>;
  /** Enviado → rascunho, para correção (só master, com motivo). A versão enviada fica no histórico. */
  reabrir: (motivo: string) => Promise<Resultado>;
  /** Em aprovação → enviado (só aprovador e master). */
  aprovar: (nota: string) => Promise<Resultado>;
  descartar: () => Promise<void>;
  restaurar: (v: Versao) => Promise<void>;
  criar: (o: NovoRelatorio) => Promise<string>;
  excluir: (rid: string) => Promise<void>;
  carregarVersoes: (rid: string) => Promise<Versao[]>;
  estadoDe: (r: Relatorio) => Promise<ReportState>;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('fora do AppProvider'); return c; };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<Access>('loading');
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const perfilUnsub = useRef<Unsubscribe | null>(null);

  const [rels, setRels] = useState<Relatorio[]>([]);
  const [antigos, setAntigos] = useState<Relatorio[]>([]);
  const [rascAntigos, setRascAntigos] = useState<Relatorio[]>([]);
  const [listaPronta, setListaPronta] = useState(false);
  const [pendente, setPendente] = useState<string | null>(null);
  const [areaAntiga, setAreaAntiga] = useState(false);

  const [rid, setRid] = useState<string | null>(null);
  const [S, setS] = useState<ReportState>(emptyState);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alterado, setAlterado] = useState(false);
  const [base, setBase] = useState(0);
  const [vendoVersao, setVendoVersao] = useState<number | null>(null);
  const [mesclada, setMesclada] = useState<Mesclada | null>(null);
  const mesclaRef = useRef<{ base: ReportState; meu: ReportState; deles: ReportState } | null>(null);
  const inicialRef = useRef<ReportState | null>(null);
  const latest = useRef(S);
  const ctxRef = useRef({ rid: null as string | null, base: 0, alterado: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const perfilRef = useRef<Perfil | null>(null);
  const antigosRef = useRef<Relatorio[]>([]);
  useEffect(() => { perfilRef.current = perfil; }, [perfil]);

  /* ---------- acesso ---------- */
  const evaluate = useCallback(async (u: User | null) => {
    perfilUnsub.current?.(); perfilUnsub.current = null;
    setUser(u); setPerfil(null); setRid(null); setReady(false);
    if (!u) { setAccess('signedOut'); return; }
    const isPassword = u.providerData.some(p => p.providerId === 'password') && !u.providerData.some(p => p.providerId === 'google.com');
    setAccess('checking');
    if (isPassword && !u.emailVerified) {
      // Conta cadastrada pelo master com senha temporária entra sem confirmar o e-mail.
      let peloMaster = false;
      try { const d = await getDoc(doc(db, 'users', u.uid)); peloMaster = d.exists() && d.data().criadoPeloMaster === true; } catch {}
      if (!peloMaster) { setAccess('unverified'); return; }
    }
    const email = (u.email || '').toLowerCase();
    try {
      const ref = doc(db, 'users', u.uid);
      if (!(await getDoc(ref)).exists()) {
        let inv: any = null;
        try { const i = await getDoc(doc(db, 'invites', email)); if (i.exists()) inv = i.data(); } catch {}
        await setDoc(ref, {
          email, name: u.displayName || email.split('@')[0], provider: isPassword ? 'senha' : 'google', createdAt: new Date().toISOString(),
          status: inv ? 'ativo' : 'pendente', role: inv ? cleanRole(inv.role) : 'visualizador',
        });
      }
      perfilUnsub.current = onSnapshot(ref, snapP => {
        const p = cleanPerfil(u.uid, snapP.data());
        setPerfil(p);
        setAccess(p.status === 'pendente' ? 'pending' : p.status === 'bloqueado' ? 'blocked' : 'ok');
      }, () => setAccess('error'));
    } catch { setAccess('error'); }
  }, []);
  useEffect(() => onAuthStateChanged(auth, u => { evaluate(u); }), [evaluate]);
  useEffect(() => () => perfilUnsub.current?.(), []);
  const recheck = useCallback(async () => {
    const u = auth.currentUser; if (!u) return;
    await u.reload(); await u.getIdToken(true); await evaluate(auth.currentUser);
  }, [evaluate]);

  /* ---------- listas ---------- */
  const nv = perfil && perfil.status === 'ativo' && !perfil.senhaTemporaria ? nivel(perfil.role) : 0;
  const editorOuMais = nv >= 2;
  useEffect(() => {
    if (access !== 'ok' || !nv) return;
    // Visualizador só pode ler os enviados: a consulta precisa pedir só eles.
    const qRel = editorOuMais ? query(collection(db, 'relatorios'), orderBy('updatedAt', 'desc'), limit(500)) : query(collection(db, 'relatorios'), where('status', '==', 'enviado'), limit(500));
    // Se a leitura for recusada (por exemplo, logo depois da aprovação do cadastro ou da troca da senha
    // temporária, antes de o banco registrar a mudança), tenta de novo em alguns segundos em vez de
    // deixar a lista vazia até a página ser recarregada.
    let vivo = true, tentativa = 0, espera: ReturnType<typeof setTimeout> | null = null;
    let u1: () => void = () => {}, u2: () => void = () => {};
    const ouvir = () => {
      u1 = onSnapshot(qRel, q => { tentativa = 0; setRels(q.docs.map(d => cleanRel(d.id, d.data()))); setListaPronta(true); }, () => {
        setListaPronta(true);
        if (vivo && tentativa < 6) { tentativa++; espera = setTimeout(() => { if (vivo) { u1(); u2(); ouvir(); } }, 1500 * tentativa); }
      });
      u2 = onSnapshot(query(collection(db, 'reports'), orderBy('savedAt', 'desc'), limit(500)), q => setAntigos(q.docs.map(d => legadoEnvio(d.id, d.data()))), () => {});
    };
    ouvir();
    const u3 = editorOuMais ? onSnapshot(collection(db, 'rascunhos'), q => setRascAntigos(q.docs.map(d => legadoRascunho(d.id, d.data())).filter((x): x is Relatorio => !!x)), () => {}) : () => {};
    const u4 = user && editorOuMais ? onSnapshot(doc(db, 'drafts', user.uid), d => { const x = d.data(); setPendente(x && x.alterado && x.rid ? String(x.rid) : null); setAreaAntiga(!!(x && !x.rid && x.state)); }, () => {}) : () => {};
    return () => { vivo = false; if (espera) clearTimeout(espera); u1(); u2(); u3(); u4(); };
  }, [access, user, nv, editorOuMais]);
  useEffect(() => { antigosRef.current = antigos; }, [antigos]);
  // Só entram os relatórios de modelos ativos; os do modelo antigo ficam guardados no banco.
  const relatorios = useMemo(() => [...rels, ...rascAntigos, ...antigos].filter(r => MODELOS.some(m => m.id === r.modelo)), [rels, rascAntigos, antigos]);
  const meta = useMemo(() => (rid ? relatorios.find(r => r.id === rid) || null : null), [rid, relatorios]);

  /* ---------- edição em andamento (drafts/{uid}) ---------- */
  const gravarDraft = useCallback((st: ReportState, agora = false) => {
    if (!user || !ctxRef.current.rid) return;
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    const { rid: r, base: b, alterado: a } = ctxRef.current;
    const write = async () => {
      try { await setDoc(doc(db, 'drafts', user.uid), { rid: r, base: b, alterado: a, state: st, updatedAt: new Date().toISOString() }); } catch {}
      setSaving(false);
    };
    if (agora) write(); else timer.current = setTimeout(write, 900);
  }, [user]);

  const definir = (r: string | null, st: ReportState, b: number, alt: boolean, orig?: ReportState) => {
    inicialRef.current = orig ?? st;
    ctxRef.current = { rid: r, base: b, alterado: alt };
    latest.current = st; setRid(r); setS(st); setBase(b); setAlterado(alt); setMesclada(null);
  };

  const versaoState = async (r: string, v: number) => {
    const d = await getDoc(doc(db, 'relatorios', r, 'versoes', String(v)));
    return d.exists() ? cleanState(d.data().state) : emptyState();
  };

  /** Liga um report não enviado ao V0 aprovado do ano de referência (desvios e receita orçada). */
  const comV0 = async (st: ReportState) => {
    let v = null;
    try { const d = await getDoc(doc(db, 'v0', String(st.cfg.ano))); v = d.exists() ? cleanV0Snap(d.data().aprovado) : null; } catch {}
    return v0Desatualizado(st, v) ? { st: aplicarV0(st, v), mudou: true } : { st, mudou: false };
  };

  const estadoDe = useCallback(async (r: Relatorio): Promise<ReportState> => {
    if (r.origem !== 'relatorio') return cleanState(r.state);
    const st = comNome(await versaoState(r.id, r.versaoAtual), r);
    // Enviado fica como foi aprovado; os demais usam sempre o V0 aprovado e o Focus mais recentes.
    return r.status === 'enviado' ? st : comFocus((await comV0(st)).st);
  }, []);

  /** Abre um relatório. Se houver edição minha em andamento nele, retoma de onde parei. */
  const abrir = useCallback(async (r: string, versao: number | null = null) => {
    if (!user) return;
    setReady(false); setVendoVersao(versao);
    let m;
    try { m = await getDoc(doc(db, 'relatorios', r)); } catch { m = null; }
    if (!m || !m.exists()) {
      // Envio do formato antigo: abre só para leitura, com o estado salvo nele.
      const leg = antigosRef.current.find(x => x.id === r);
      if (leg) definir(r, cleanState(leg.state), leg.versaoAtual, false); else setRid(r);
      setReady(true); return;
    }
    const mt = cleanRel(r, m.data());
    if (versao != null) { definir(r, comNome(await versaoState(r, versao), mt), versao, false); setReady(true); return; }
    let st: ReportState | null = null, b = mt.versaoAtual, alt = false, info: Mesclada | null = null;
    mesclaRef.current = null;
    if (permissoes(perfilRef.current).editar(mt)) {
      const d = await getDoc(doc(db, 'drafts', user.uid));
      const dd = d.exists() ? d.data() : null;
      if (dd && dd.rid === r && dd.alterado) {
        const meu = cleanState(dd.state), db0 = n(dd.base) || mt.versaoAtual;
        if (db0 < mt.versaoAtual) {
          // Minha edição foi feita sobre uma versão antiga e alguém salvou depois: aplico só o que eu
          // mudei por cima da versão atual, em vez de esconder o que foi salvo depois.
          const [base0, deles] = await Promise.all([versaoState(r, db0), versaoState(r, mt.versaoAtual)]);
          const m = mesclarEdicao(base0, meu, deles, 'meu');
          mesclaRef.current = { base: base0, meu, deles };
          st = m.estado; b = mt.versaoAtual; alt = m.mudou;
          info = { de: db0, para: mt.versaoAtual, por: mt.updatedBy.name, conflitos: m.conflitos, prefere: 'meu' };
        } else { st = meu; b = db0; alt = true; }
      }
    }
    if (!st) st = await versaoState(r, mt.versaoAtual);
    st = comNome(st, mt);
    // Versão salva, sem minhas alterações: base da nota sugerida ao salvar.
    const orig: ReportState = alt ? comNome(await versaoState(r, mt.versaoAtual), mt) : JSON.parse(JSON.stringify(st));
    if (permissoes(perfilRef.current).editar(mt)) {
      const x = await comV0(st);
      if (x.mudou) { st = x.st; alt = true; }
    }
    if (mt.status !== 'enviado') {
      st = await comFocus(st);
      // "Mudou na semana?" passou a ser só automático: tira o sim/não marcado à mão.
      st = { ...st, premissas: st.premissas.map(p => ({ ...p, alterada: '' })) };
    }
    definir(r, st, b, alt, orig);
    setMesclada(info);
    if (info) gravarDraft(st, true);
    setReady(true);
  }, [user, gravarDraft]);

  const replace = useCallback((st: ReportState) => {
    latest.current = st; setS(st);
    if (!ctxRef.current.alterado) { ctxRef.current.alterado = true; setAlterado(true); }
    gravarDraft(st);
  }, [gravarDraft]);
  const update = useCallback((fn: (d: ReportState) => void) => {
    const next: ReportState = JSON.parse(JSON.stringify(latest.current));
    fn(next); replace(next);
  }, [replace]);

  const quem = useCallback((): Autor => ({ uid: user?.uid || '', name: user?.displayName || user?.email || '' }), [user]);

  /** Grava uma nova versão (n = atual + 1) e atualiza o resumo, numa única operação. */
  const gravarVersao = useCallback(async (r: string, st: ReportState, nota: string, extra: Record<string, unknown> = {}, forcar = false): Promise<Resultado> => {
    const ref = doc(db, 'relatorios', r), atual = await getDoc(ref);
    if (!atual.exists()) throw new Error('Relatório não encontrado.');
    const mt = cleanRel(r, atual.data());
    const reabrindo = mt.status === 'enviado' && extra.status === 'rascunho';
    if (mt.status === 'enviado' && !reabrindo) throw new Error('Este relatório já foi enviado.');
    if (!forcar && mt.versaoAtual !== ctxRef.current.base && mt.updatedBy.uid !== user?.uid)
      return { ok: false, conflito: { n: mt.versaoAtual, nome: mt.updatedBy.name, em: mt.updatedAt } };
    const nv = mt.versaoAtual + 1, agora = new Date().toISOString(), eu = quem();
    const b = writeBatch(db);
    const acao: Acao = reabrindo ? 'reabertura' : extra.status === 'enviado' ? 'envio' : extra.status === 'aprovacao' ? 'aprovacao' : extra.status === 'rascunho' ? 'devolucao' : nota.startsWith('Restaurada a partir') ? 'restauracao' : 'edicao';
    b.set(doc(db, 'relatorios', r, 'versoes', String(nv)), { n: nv, state: st, at: agora, by: eu, nota, acao });
    // nomeProprio só vai quando muda (a reabertura pelo master não aceita outros campos).
    const nome = (st.cfg.nome || '').trim();
    b.update(ref, { versaoAtual: nv, updatedAt: agora, updatedBy: eu, kpi: kpiDe(st), dataReport: st.cfg.data, ano: st.cfg.ano, ref: st.cfg.ref, numero: st.cfg.numero, ...(nome !== mt.nomeProprio ? { nomeProprio: nome } : {}), ...extra });
    await b.commit();
    return { ok: true, n: nv };
  }, [user, quem]);

  const salvarVersao = useCallback(async (nota: string, forcar = false) => {
    const r = ctxRef.current.rid; if (!r) throw new Error('Nenhum relatório aberto.');
    const st = latest.current, res = await gravarVersao(r, st, nota, {}, forcar);
    if (res.ok) { definir(r, st, res.n!, false); gravarDraft(st, true); }
    return res;
  }, [gravarVersao, gravarDraft]);

  const mudarStatus = useCallback(async (status: StatusRel, nota: string, padrao: string) => {
    const r = ctxRef.current.rid; if (!r) throw new Error('Nenhum relatório aberto.');
    const st = latest.current, agora = new Date().toISOString();
    const extra: Record<string, unknown> = { status, nota };
    if (status === 'enviado') { extra.enviadoAt = agora; extra.enviadoBy = quem(); }
    const res = await gravarVersao(r, st, nota || padrao, extra, false);
    if (res.ok) { definir(r, st, res.n!, false); gravarDraft(st, true); }
    return res;
  }, [gravarVersao, gravarDraft, quem]);
  const pedirAprovacao = useCallback((nota: string) => mudarStatus('aprovacao', nota, 'Enviado para aprovação'), [mudarStatus]);
  const devolver = useCallback((nota: string) => mudarStatus('rascunho', nota, 'Devolvido para ajustes'), [mudarStatus]);
  const reabrir = useCallback((motivo: string) => mudarStatus('rascunho', motivo, motivo), [mudarStatus]);
  const aprovar = useCallback((nota: string) => mudarStatus('enviado', nota, 'Aprovado e enviado'), [mudarStatus]);

  /** Nos campos que os dois mudaram, fica a minha versão ou a versão salva por outra pessoa. */
  const resolverConflitos = useCallback((prefere: 'meu' | 'deles') => {
    const m = mesclaRef.current, r = ctxRef.current.rid; if (!m || !r) return;
    const res = mesclarEdicao(m.base, m.meu, m.deles, prefere);
    const mt = relatorios.find(x => x.id === r);
    const st = mt ? comNome(res.estado, mt) : res.estado;
    ctxRef.current.alterado = res.mudou; setAlterado(res.mudou);
    latest.current = st; setS(st); gravarDraft(st, true);
    setMesclada(x => (x ? { ...x, prefere } : x));
  }, [relatorios, gravarDraft]);
  const fecharMesclada = useCallback(() => setMesclada(null), []);

  const descartar = useCallback(async () => {
    const r = ctxRef.current.rid; if (!r) return;
    setMesclada(null); mesclaRef.current = null;
    const m = await getDoc(doc(db, 'relatorios', r)); const mt = cleanRel(r, m.data());
    const st = await versaoState(r, mt.versaoAtual);
    definir(r, st, mt.versaoAtual, false); gravarDraft(st, true);
  }, [gravarDraft]);

  /** Restaurar = gravar o conteúdo de uma versão antiga como nova versão. */
  const restaurar = useCallback(async (v: Versao) => {
    const r = ctxRef.current.rid; if (!r) return;
    const st = cleanState(v.state);
    ctxRef.current.base = (await getDoc(doc(db, 'relatorios', r))).data()?.versaoAtual;
    const res = await gravarVersao(r, st, `Restaurada a partir da v${v.n}`, {}, true);
    if (res.ok) { definir(r, st, res.n!, false); gravarDraft(st, true); }
  }, [gravarVersao, gravarDraft]);

  const criar = useCallback(async (o: NovoRelatorio) => {
    // Nome: semanal = semana do ano da segunda-feira; extraordinário = próximo número do ano
    // (maior número vigente + 1, então o número de um extraordinário excluído no fim da fila é reaproveitado).
    let tipo: TipoRel, numero: number, serieAno: number;
    if (o.auto) { const w = semanaIso(o.auto.semana); tipo = 'semanal'; numero = w.semana; serieAno = w.ano; }
    else {
      tipo = 'extraordinario'; serieAno = Number(o.data.slice(0, 4));
      numero = 1 + Math.max(0, ...relatorios.filter(r => r.origem === 'relatorio' && r.tipo === 'extraordinario' && r.serieAno === serieAno).map(r => r.numero || 0));
    }
    const id0 = { data: o.data, tipo, numero, serieAno };
    // Base: outro relatório (vira o "anterior" para marcar o que mudou), planilha ou em branco.
    const base = relatorios.find(x => x.id === o.base);
    const ultimo = [...relatorios].filter(r => r.origem === 'relatorio').sort((a, b) => (b.dataReport + b.createdAt).localeCompare(a.dataReport + a.createdAt))[0];
    let st: ReportState;
    if (o.base === 'excel' && o.estado) {
      const ant = ultimo ? await estadoDe(ultimo) : null;
      const { prev: _p, ...imp } = cleanState(o.estado);
      st = ant ? { ...proximoDe(ant, id0), ...imp } : cleanState(o.estado);
    } else if (base) st = proximoDe(await estadoDe(base), id0);
    else st = emptyState();
    st.cfg = { ...st.cfg, data: o.data, ref: o.ref, tipo, numero, serieAno };
    const titulo = nomeReport(tipo, numero, serieAno, o.data);
    const id = o.auto?.id || 'r' + Date.now().toString(36), agora = new Date().toISOString(), eu = quem();
    const b = writeBatch(db);
    b.set(doc(db, 'relatorios', id), {
      titulo, tipo, serieAno, modelo: o.modelo || MODELO_PADRAO, status: 'rascunho', dataReport: st.cfg.data, ano: st.cfg.ano, ref: st.cfg.ref, kpi: kpiDe(st),
      numero: st.cfg.numero, semana: o.auto?.semana || segundaDe(new Date(o.data + 'T12:00:00')), automatico: !!o.auto,
      createdAt: agora, createdBy: eu, updatedAt: agora, updatedBy: eu, versaoAtual: 1, enviadoAt: '', enviadoBy: { uid: '', name: '' }, nota: '',
      baseDe: o.base,
    });
    const nota = o.auto ? `${o.auto.manual ? 'Criado manualmente' : 'Aberto automaticamente'}${base ? ` com os dados de “${nomeRel(base)}”` : o.base === 'excel' ? ` a partir da planilha “${(o.arquivo || 'Excel').slice(0, 80)}”` : o.base === 'branco' ? ' em branco' : ''}` : base ? `Criado a partir de “${nomeRel(base)}”` : o.base === 'excel' ? `Importado da planilha “${(o.arquivo || 'Excel').slice(0, 80)}”` : 'Criado em branco';
    b.set(doc(db, 'relatorios', id, 'versoes', '1'), { n: 1, state: st, at: agora, by: eu, acao: 'criacao', nota });
    await b.commit();
    return id;
  }, [relatorios, estadoDe, quem]);

  /* ---------- abertura automática do report da semana ---------- */
  const autoTentado = useRef('');
  useEffect(() => {
    if (!listaPronta || !user || nv < 2) return;
    const seg = segundaDe(), id = `semanal-${seg}`;
    if (autoTentado.current === id) return;
    if (relatorios.some(r => r.id === id || (r.modelo === MODELO_PADRAO && r.semana === seg))) return;
    autoTentado.current = id;
    const ant = relatorios.filter(r => r.modelo === MODELO_PADRAO && r.origem === 'relatorio').sort((a, b) => (b.semana + b.dataReport).localeCompare(a.semana + a.dataReport))[0];
    const quinta = quintaDe(seg);
    // O id fixo impede dois reports na mesma semana: se outra pessoa abriu antes, o banco recusa este.
    // Se o report da semana foi excluído, o histórico dele continua no banco e bloqueia o id fixo:
    // então, sem report desta semana na lista, abre com um id novo.
    const o = { titulo: '', data: quinta, ref: ant?.ref || Math.max(1, new Date().getMonth()), base: ant ? ant.id : 'branco' };
    criar({ ...o, auto: { id, semana: seg } }).catch(() => criar({ ...o, auto: { id: `${id}-${Date.now().toString(36)}`, semana: seg } }).catch(() => {}));
  }, [listaPronta, user, nv, relatorios, criar]);

  const excluir = useCallback(async (r: string) => {
    const leg = antigosRef.current.some(x => x.id === r);
    await deleteDoc(doc(db, leg ? 'reports' : 'relatorios', r));
  }, []);

  const carregarVersoes = useCallback(async (r: string) => {
    const q = await getDocs(query(collection(db, 'relatorios', r, 'versoes'), orderBy('n', 'desc'), limit(200)));
    return q.docs.map(d => ({ n: n(d.data().n) || 0, at: s(d.data().at), by: autor(d.data().by), nota: s(d.data().nota), acao: acaoDe(d.data()), state: d.data().state }));
  }, []);

  const pode = useMemo(() => permissoes(perfil), [perfil]);
  const somenteLeitura = !pode.editar(meta) || vendoVersao != null;
  const resumoAlt = useCallback(() => resumoAlteracoes(inicialRef.current, latest.current), []);

  const value = useMemo<Ctx>(() => ({
    user, access, perfil, isMaster: pode.nivel === 4, pode, recheck,
    relatorios, listaPronta, pendente, areaAntiga, rid, meta, S, ready, saving, alterado, base, vendoVersao, somenteLeitura,
    mesclada, resolverConflitos, fecharMesclada,
    abrir, update, replace, salvarVersao, pedirAprovacao, devolver, reabrir, aprovar, descartar, restaurar, criar, excluir, carregarVersoes, estadoDe, resumoAlteracoes: resumoAlt,
  }), [user, access, perfil, pode, recheck, relatorios, listaPronta, pendente, areaAntiga, rid, meta, S, ready, saving, alterado, base, vendoVersao, somenteLeitura,
    mesclada, resolverConflitos, fecharMesclada,
    abrir, update, replace, salvarVersao, pedirAprovacao, devolver, reabrir, aprovar, descartar, restaurar, criar, excluir, carregarVersoes, estadoDe, resumoAlt]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Caminho tipo "rec.orc.3" para ler/escrever dentro do estado. */
export const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => a?.[k], o);
export function setPath(o: any, p: string, v: unknown) {
  const k = p.split('.'); const last = k.pop() as string;
  k.reduce((a, x) => a[x], o)[last] = v;
}
