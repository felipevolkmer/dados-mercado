// Gestão de usuários: aprovar cadastros, bloquear, definir o perfil (visualizador, editor, aprovador, master) e convidar.
// Master: tudo. Aprovador: só aprova ou recusa cadastros pendentes (também garantido em firestore.rules).
import { Redirect } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Perfil, ROLES, ROLE_INFO, Role, Status, cleanPerfil, cleanRole, useApp } from '@/lib/store';
import { fmtD } from '@/lib/model';
import { authError, criarContaPeloMaster, gerarSenhaTemporaria, senhaForte } from '@/lib/emailAuth';
import { RegrasSenha } from '@/components/Auth';
import { Btn, Card, Center, Field, Spinner, c, font, st } from '@/components/ui';

interface Convite { email: string; role: Role; createdAt: string; by: string }
type Filtro = 'pendente' | 'ativo' | 'bloqueado' | 'todos';

const STATUS: Record<Status, { l: string; fg: string; bg: string }> = {
  pendente: { l: 'Pendente', fg: '#9a5b14', bg: '#fbeee2' },
  ativo: { l: 'Ativo', fg: c.pos, bg: '#e3f3f0' },
  bloqueado: { l: 'Bloqueado', fg: c.neg, bg: '#f8e6e5' },
};
const Tag = ({ fg, bg, children }: { fg: string; bg: string; children: React.ReactNode }) => (
  <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '600', color: fg, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' }}>{children}</Text>
);
const Stat = ({ l, v, last }: { l: string; v: number; last?: boolean }) => (
  <View style={{ flexBasis: 120, flexGrow: 1, padding: 16, borderRightWidth: last ? 0 : 1, borderColor: c.line }}>
    <Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text>
    <Text style={{ fontFamily: font, fontSize: 24, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }}>{v}</Text>
  </View>
);
/** Seletor dos 4 perfis. */
function Perfis({ value, onChange, disabled }: { value: Role; onChange: (r: Role) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: c.line, borderRadius: 9, padding: 3, backgroundColor: c.surf2, opacity: disabled ? 0.5 : 1 }}>
      {ROLES.map(r => (
        <Pressable key={r} disabled={disabled} onPress={() => onChange(r)} accessibilityRole="radio" accessibilityState={{ checked: value === r }} accessibilityLabel={`${ROLE_INFO[r].l}: ${ROLE_INFO[r].d}`}
          style={[{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7 }, value === r && { backgroundColor: r === 'master' ? c.navy : c.surf, borderWidth: 1, borderColor: r === 'master' ? c.navy : c.line }]}>
          <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: value === r ? (r === 'master' ? '#fff' : c.ink) : c.mute }}>{ROLE_INFO[r].l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function Usuarios() {
  const { isMaster, user, perfil } = useApp();
  // Aprovador (não master) só vê e decide os cadastros pendentes.
  const soAprova = !isMaster && perfil?.role === 'aprovador' && perfil.status === 'ativo';
  const { width } = useWindowDimensions();
  const narrow = width < 720;
  const [users, setUsers] = useState<Perfil[] | null>(null);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [q, setQ] = useState('');
  const [armed, setArmed] = useState('');
  const [err, setErr] = useState('');
  const [novo, setNovo] = useState('');
  const [novoRole, setNovoRole] = useState<Role>('editor');
  // cadastro direto pelo master, com senha temporária
  const [cad, setCad] = useState({ nome: '', email: '', cargo: '', senha: '', role: 'visualizador' as Role });
  const [cadMsg, setCadMsg] = useState<{ t: 'ok' | 'erro'; m: string; senha?: string; email?: string } | null>(null);
  const [cadOcupado, setCadOcupado] = useState(false);

  useEffect(() => {
    if (soAprova) return onSnapshot(query(collection(db, 'users'), where('status', '==', 'pendente')), s => setUsers(s.docs.map(d => cleanPerfil(d.id, d.data()))), () => setErr('Não foi possível carregar os cadastros pendentes.'));
    if (!isMaster) return;
    const u1 = onSnapshot(collection(db, 'users'), s => setUsers(s.docs.map(d => cleanPerfil(d.id, d.data()))), () => setErr('Não foi possível carregar os usuários.'));
    const u2 = onSnapshot(collection(db, 'invites'), s => setConvites(s.docs.map(d => ({ email: d.id, role: cleanRole(d.data().role), createdAt: String(d.data().createdAt || ''), by: String(d.data().by || '') }))), () => {});
    return () => { u1(); u2(); };
  }, [isMaster, soAprova]);

  const list = useMemo(() => [...(users || [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [users]);
  const cnt = (s: Status) => list.filter(u => u.status === s).length;
  const masters = list.filter(u => u.role === 'master' && u.status === 'ativo').length;
  const f: Filtro = soAprova ? 'pendente' : filtro ?? (cnt('pendente') ? 'pendente' : 'todos');
  const ql = q.trim().toLowerCase();
  const shown = list.filter(u => (f === 'todos' || u.status === f) && (!ql || `${u.name} ${u.email}`.toLowerCase().includes(ql)));

  // Master e aprovador acessam; os demais perfis (visualizador e editor) voltam para o painel.
  if (!isMaster && !soAprova) return <Redirect href="/" />;
  if (!users) return <Center><Spinner /></Center>;

  const act = async (fn: () => Promise<void>) => { setErr(''); try { await fn(); } catch { setErr('A alteração não foi salva. Verifique sua conexão e permissões.'); } };
  const setStatus = (u: Perfil, status: Status) => act(() => updateDoc(doc(db, 'users', u.uid), u.status === 'pendente'
    ? { status, aprovadoPor: perfil?.name || user?.email || '', aprovadoEm: new Date().toISOString() }
    : { status }));
  const setRole = (u: Perfil, role: Role) => act(() => updateDoc(doc(db, 'users', u.uid), { role }));
  const arm = (key: string, fn: () => void) => { if (armed === key) { setArmed(''); fn(); } else { setArmed(key); setTimeout(() => setArmed(a => (a === key ? '' : a)), 4000); } };

  const cadastrar = async () => {
    const e = cad.email.trim().toLowerCase();
    setCadMsg(null);
    if (!cad.nome.trim()) { setCadMsg({ t: 'erro', m: 'Digite o nome da pessoa.' }); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { setCadMsg({ t: 'erro', m: 'Digite um e-mail válido.' }); return; }
    if (list.some(u => u.email === e)) { setCadMsg({ t: 'erro', m: 'Já existe um usuário com este e-mail na lista. Se estiver pendente, use “Aprovar”; se estiver ativo, ajuste o perfil.' }); return; }
    if (!senhaForte(cad.senha)) { setCadMsg({ t: 'erro', m: 'A senha temporária precisa atender a todos os requisitos (use “Gerar senha”).' }); return; }
    setCadOcupado(true);
    try {
      const uid = await criarContaPeloMaster(cad.nome, e, cad.senha);
      const agora = new Date().toISOString(), quem = perfil?.name || user?.email || '';
      try {
        await setDoc(doc(db, 'users', uid), {
          email: e, name: cad.nome.trim().slice(0, 120), cargo: cad.cargo.trim().slice(0, 120), telefone: '', provider: 'senha', createdAt: agora,
          status: 'ativo', role: cad.role, criadoPeloMaster: true, criadoPor: quem, senhaTemporaria: true, aprovadoPor: quem, aprovadoEm: agora,
        });
      } catch {
        setCadMsg({ t: 'erro', m: `A conta de ${e} foi criada, mas o perfil não foi salvo. Peça para a pessoa entrar com a senha temporária: ela vai aparecer aqui como pendente para você aprovar.` });
        setCadOcupado(false); return;
      }
      setCadMsg({ t: 'ok', m: `${cad.nome.trim()} cadastrado como ${ROLE_INFO[cad.role].l.toLowerCase()}, já aprovado.`, senha: cad.senha, email: e });
      setCad({ nome: '', email: '', cargo: '', senha: '', role: 'visualizador' });
    } catch (er) {
      setCadMsg({ t: 'erro', m: authError(er) || 'Não foi possível criar a conta.' });
    }
    setCadOcupado(false);
  };

  const convidar = () => {
    const e = novo.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { setErr('Digite um e-mail válido para o convite.'); return; }
    const existente = list.find(u => u.email === e);
    act(async () => {
      if (existente) {
        // Já tem cadastro: aplica direto no usuário.
        await updateDoc(doc(db, 'users', existente.uid), { status: 'ativo', role: novoRole });
      } else {
        await setDoc(doc(db, 'invites', e), { role: novoRole, createdAt: new Date().toISOString(), by: user?.email || '' });
      }
      setNovo('');
    });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 1040, gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text style={[st.h2, { fontSize: 28 }]}>Usuários</Text>
          <Text style={st.muted}>{soAprova
            ? 'Cadastros novos aguardando aprovação. Só depois de aprovada a pessoa consegue ver os relatórios (como visualizador). Perfis, bloqueios e convites ficam com o master.'
            : 'Novos cadastros só veem os relatórios depois de aprovados por um aprovador ou master. Aqui você também bloqueia acessos, define o perfil de cada pessoa e convida por e-mail (contas convidadas entram liberadas no primeiro login).'}</Text>
        </View>

        {!soAprova ? <Card style={{ overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Stat l="Usuários" v={list.length} />
            <Stat l="Ativos" v={cnt('ativo')} />
            <Stat l="Pendentes" v={cnt('pendente')} />
            <Stat l="Bloqueados" v={cnt('bloqueado')} />
            <Stat l="Masters" v={masters} last />
          </View>
        </Card> : null}

        {err ? <Text style={[st.muted, { backgroundColor: '#f8e6e5', color: c.neg, padding: 10, borderRadius: 8 }]}>{err}</Text> : null}

        {!soAprova ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {(['pendente', 'ativo', 'bloqueado', 'todos'] as Filtro[]).map(k => (
            <Pressable key={k} onPress={() => setFiltro(k)} style={[{ paddingHorizontal: 12, minHeight: 38, justifyContent: 'center', borderRadius: 99, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, f === k && { backgroundColor: c.navy, borderColor: c.navy }]}>
              <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13.5, color: f === k ? '#fff' : c.ink }}>
                {k === 'todos' ? `Todos (${list.length})` : `${STATUS[k].l}s (${cnt(k)})`}
              </Text>
            </Pressable>
          ))}
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar por nome ou e-mail" placeholderTextColor="#98a3ad" style={[st.inp, { flexGrow: 1, minWidth: 200, maxWidth: narrow ? undefined : 300, marginLeft: narrow ? 0 : 'auto' } as any]} />
        </View> : null}

        <Card>
          {shown.length ? shown.map((u, i) => {
            const me = u.uid === user?.uid, lastMaster = u.role === 'master' && u.status === 'ativo' && masters <= 1;
            return (
              <View key={u.uid} style={{ flexDirection: narrow ? 'column' : 'row', gap: 12, alignItems: narrow ? 'stretch' : 'center', padding: 16, borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', flex: 1 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: u.role === 'master' ? c.navy : c.surf2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: font, fontWeight: '700', color: u.role === 'master' ? '#fff' : c.navy }}>{(u.name || u.email).slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '600', color: c.ink }}>{u.name || u.email}</Text>
                      {me ? <Tag fg={c.navy} bg="#e8eef4">você</Tag> : null}
                      {u.senhaTemporaria && !soAprova ? <Tag fg="#9a5b14" bg="#fbeee2">Senha temporária</Tag> : null}
                      <Tag fg={STATUS[u.status].fg} bg={STATUS[u.status].bg}>{STATUS[u.status].l}</Tag>
                      <Tag fg={u.role === 'master' ? '#fff' : c.navy} bg={u.role === 'master' ? c.navy : '#e8eef4'}>{ROLE_INFO[u.role].l}</Tag>
                    </View>
                    <Text style={[st.muted, { fontSize: 13 }]}>{u.email} · {u.provider === 'senha' ? 'e-mail e senha' : 'Google'} · cadastro em {fmtD(u.createdAt)}{u.criadoPeloMaster ? ` por ${u.criadoPor || 'master'}` : ''}{u.aprovadoPor && u.status !== 'pendente' && !u.criadoPeloMaster ? ` · ${u.status === 'bloqueado' ? 'decidido' : 'aprovado'} por ${u.aprovadoPor}${u.aprovadoEm ? ` em ${fmtD(u.aprovadoEm)}` : ''}` : ''}</Text>
                  </View>
                </View>
                {me ? <Text style={[st.muted, { fontSize: 12.5 }]}>Você não pode alterar o próprio acesso.</Text> : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
                    {u.status === 'pendente' ? <>
                      <Btn small kind="pri" label="Aprovar como visualizador" onPress={() => setStatus(u, 'ativo')} />
                      <Btn small kind={armed === 'rec' + u.uid ? 'danger' : 'sec'} label={armed === 'rec' + u.uid ? 'Confirmar recusa' : 'Recusar'} onPress={() => arm('rec' + u.uid, () => setStatus(u, 'bloqueado'))} />
                    </> : null}
                    {u.status === 'ativo' ? <>
                      <Perfis value={u.role} disabled={lastMaster} onChange={r => { if (r === u.role) return; if (r === 'master') arm('mst' + u.uid, () => setRole(u, r)); else setRole(u, r); }} />
                      {armed === 'mst' + u.uid ? <Btn small kind="pri" label="Confirmar master" onPress={() => { setArmed(''); setRole(u, 'master'); }} /> : null}
                      <Btn small kind={armed === 'blq' + u.uid ? 'danger' : 'sec'} disabled={lastMaster} label={armed === 'blq' + u.uid ? 'Confirmar bloqueio' : 'Bloquear'} onPress={() => arm('blq' + u.uid, () => setStatus(u, 'bloqueado'))} />
                    </> : null}
                    {u.status === 'bloqueado' ? <Btn small label="Reativar" onPress={() => setStatus(u, 'ativo')} /> : null}
                  </View>
                )}
              </View>
            );
          }) : <Text style={[st.muted, { padding: 24, textAlign: 'center' }]}>{f === 'pendente' ? 'Nenhum cadastro aguardando aprovação.' : 'Nenhum usuário encontrado.'}</Text>}
        </Card>

        {!soAprova ? <Card style={{ padding: 18, gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink }}>Cadastrar usuário</Text>
            <Text style={st.muted}>Cria a conta com uma senha temporária. A pessoa entra já aprovada, com o perfil escolhido, sem precisar confirmar e-mail. No primeiro acesso, o app pede para ela trocar a senha.</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Field label="Nome" value={cad.nome} onChange={v => setCad({ ...cad, nome: v })} maxLength={120} />
            <Field label="E-mail" value={cad.email} onChange={v => setCad({ ...cad, email: v })} autoCapitalize="none" keyboardType="email-address" />
            <Field label="Cargo / área (opcional)" value={cad.cargo} onChange={v => setCad({ ...cad, cargo: v })} maxLength={120} />
          </View>
          <View style={{ gap: 5 }}>
            <Text style={st.lbl}>Perfil de acesso</Text>
            <View style={{ flexDirection: 'row' }}><Perfis value={cad.role} onChange={r => setCad({ ...cad, role: r })} /></View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
            <Field label="Senha temporária" value={cad.senha} onChange={v => setCad({ ...cad, senha: v })} autoCapitalize="none" autoComplete="off" box={{ flexBasis: 260, flexGrow: 0 }} />
            <Btn label="Gerar senha" onPress={() => setCad({ ...cad, senha: gerarSenhaTemporaria() })} />
          </View>
          <View style={{ marginTop: 6 }}><RegrasSenha senha={cad.senha} /></View>
          {cadMsg ? (
            <View style={{ padding: 12, borderRadius: 8, gap: 4, backgroundColor: cadMsg.t === 'ok' ? '#e3f3f0' : '#f8e6e5' }}>
              <Text style={[st.p, { fontSize: 14, color: cadMsg.t === 'ok' ? c.pos : c.neg, fontWeight: cadMsg.t === 'ok' ? '600' : '400' }]}>{cadMsg.m}</Text>
              {cadMsg.senha ? <>
                <Text style={[st.p, { fontSize: 14 }]} selectable>Repasse à pessoa por um canal seguro: e-mail <Text style={{ fontWeight: '700' }}>{cadMsg.email}</Text> · senha temporária <Text style={{ fontWeight: '700', fontFamily: 'monospace' }}>{cadMsg.senha}</Text></Text>
                <Text style={[st.muted, { fontSize: 12.5 }]}>A senha não fica guardada no app; anote antes de fechar este aviso.</Text>
                <View style={{ flexDirection: 'row' }}><Btn small label="Fechar aviso" onPress={() => setCadMsg(null)} /></View>
              </> : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row' }}>
            <Btn kind="pri" label={cadOcupado ? 'Cadastrando…' : 'Cadastrar usuário'} disabled={cadOcupado} onPress={cadastrar} />
          </View>
        </Card> : null}

        {!soAprova ? <Card style={{ padding: 18, gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink }}>Convidar por e-mail</Text>
            <Text style={st.muted}>A pessoa entra liberada no primeiro login, com Google ou com e-mail e senha (depois de confirmar o e-mail). Se já tiver cadastro, o acesso é liberado na hora.</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <TextInput value={novo} onChangeText={setNovo} placeholder="nome@empresa.com.br" autoCapitalize="none" keyboardType="email-address" placeholderTextColor="#98a3ad" onSubmitEditing={convidar} style={[st.inp, { flexGrow: 1, minWidth: 220 }]} />
            <Perfis value={novoRole} onChange={setNovoRole} />
            <Btn kind="pri" label="Convidar" onPress={convidar} />
          </View>
          {convites.length ? (
            <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 8 }}>
              {convites.map(cv => {
                const usado = list.some(u => u.email === cv.email);
                return (
                  <View key={cv.email} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, flexWrap: 'wrap' }}>
                    <Text style={[st.p, { fontSize: 14, flexShrink: 1 }]}>{cv.email}</Text>
                    <Tag fg={cv.role === 'master' ? '#fff' : c.navy} bg={cv.role === 'master' ? c.navy : '#e8eef4'}>{ROLE_INFO[cv.role].l}</Tag>
                    <Tag fg={usado ? c.pos : '#9a5b14'} bg={usado ? '#e3f3f0' : '#fbeee2'}>{usado ? 'Já cadastrado' : 'Aguardando primeiro login'}</Tag>
                    <View style={{ marginLeft: 'auto' }}>
                      <Btn small kind={armed === 'inv' + cv.email ? 'danger' : 'ghost'} label={armed === 'inv' + cv.email ? 'Confirmar' : 'Remover convite'} onPress={() => arm('inv' + cv.email, () => act(() => deleteDoc(doc(db, 'invites', cv.email))))} />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </Card> : null}

        <Card style={{ padding: 18, gap: 8 }}>
          <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink }}>Perfis de acesso</Text>
          {ROLES.map(r => <Text key={r} style={[st.p, { fontSize: 14 }]}><Text style={{ fontWeight: '700' }}>{ROLE_INFO[r].l}:</Text> {ROLE_INFO[r].d}</Text>)}
          <Text style={[st.muted, { fontSize: 12.5 }]}>Novos cadastros entram como visualizador, pendentes de aprovação: até um aprovador ou master aprovar, não veem nenhum relatório.</Text>
        </Card>

        {!soAprova ? <Text style={[st.muted, { fontSize: 12.5 }]}>Contas não são apagadas pelo app: bloquear tira o acesso aos dados na hora. Para excluir uma conta de vez, use o console do Firebase (Authentication → Usuários).</Text> : null}
      </View>
    </ScrollView>
  );
}
