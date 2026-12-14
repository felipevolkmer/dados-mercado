// Meu perfil: dados da pessoa (nome, cargo, telefone), informações da conta e troca de senha.
// Quem recebeu uma senha temporária do master é trazido para cá até trocá-la.
import React, { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { Perfil, ROLE_INFO, useApp } from '@/lib/store';
import { fmtD } from '@/lib/model';
import { authError, senhaForte, trocarSenha } from '@/lib/emailAuth';
import { RegrasSenha } from '@/components/Auth';
import { Btn, Card, Center, Field, Spinner, c, font, st } from '@/components/ui';
import { Avatar } from '@/components/Meta';

const Linha = ({ l, v }: { l: string; v: string }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 9, borderTopWidth: 1, borderColor: c.line }}>
    <Text style={[st.muted, { width: 170, fontSize: 13.5 }]}>{l}</Text>
    <Text style={[st.p, { fontSize: 14, flex: 1, minWidth: 160 }]}>{v || '–'}</Text>
  </View>
);
const Aviso = ({ tipo, children }: { tipo: 'ok' | 'erro' | 'info'; children: React.ReactNode }) => (
  <Text style={[st.p, { fontSize: 13.5, padding: 10, borderRadius: 8, color: tipo === 'ok' ? c.pos : tipo === 'erro' ? c.neg : '#7a4b0f', backgroundColor: tipo === 'ok' ? '#e3f3f0' : tipo === 'erro' ? '#f8e6e5' : '#fbeee2' }]}>{children}</Text>
);

export default function MeuPerfil() {
  const { perfil, user } = useApp();
  if (!perfil || !user) return <Center><Spinner /></Center>;
  return <Pagina key={perfil.uid} perfil={perfil} />;
}

function Pagina({ perfil }: { perfil: Perfil }) {
  const { width } = useWindowDimensions();
  const narrow = width < 720;
  const [nome, setNome] = useState(perfil.name);
  const [cargo, setCargo] = useState(perfil.cargo);
  const [tel, setTel] = useState(perfil.telefone);
  const [msgDados, setMsgDados] = useState<{ t: 'ok' | 'erro'; m: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [nova2, setNova2] = useState('');
  const [msgSenha, setMsgSenha] = useState<{ t: 'ok' | 'erro'; m: string } | null>(null);
  const [trocando, setTrocando] = useState(false);

  const porSenha = perfil.provider === 'senha';
  const mudouDados = nome.trim() !== perfil.name || cargo.trim() !== perfil.cargo || tel.trim() !== perfil.telefone;

  const salvarDados = async () => {
    if (!nome.trim()) { setMsgDados({ t: 'erro', m: 'O nome não pode ficar em branco.' }); return; }
    setSalvando(true); setMsgDados(null);
    try {
      await updateDoc(doc(db, 'users', perfil.uid), { name: nome.trim().slice(0, 120), cargo: cargo.trim().slice(0, 120), telefone: tel.trim().slice(0, 40) });
      if (auth.currentUser && auth.currentUser.displayName !== nome.trim()) await updateProfile(auth.currentUser, { displayName: nome.trim() }).catch(() => {});
      setMsgDados({ t: 'ok', m: 'Dados salvos.' });
    } catch { setMsgDados({ t: 'erro', m: 'Não foi possível salvar. Verifique sua conexão.' }); }
    setSalvando(false);
  };

  const salvarSenha = async () => {
    setMsgSenha(null);
    if (!atual) { setMsgSenha({ t: 'erro', m: perfil.senhaTemporaria ? 'Digite a senha temporária que você recebeu.' : 'Digite sua senha atual.' }); return; }
    if (!senhaForte(nova)) { setMsgSenha({ t: 'erro', m: 'A nova senha ainda não atende a todos os requisitos.' }); return; }
    if (nova !== nova2) { setMsgSenha({ t: 'erro', m: 'As senhas novas não conferem.' }); return; }
    if (nova === atual) { setMsgSenha({ t: 'erro', m: 'A nova senha precisa ser diferente da atual.' }); return; }
    setTrocando(true);
    try {
      await trocarSenha(atual, nova);
      if (perfil.senhaTemporaria) await updateDoc(doc(db, 'users', perfil.uid), { senhaTemporaria: false });
      setAtual(''); setNova(''); setNova2('');
      setMsgSenha({ t: 'ok', m: 'Senha alterada. Use a nova senha nos próximos acessos.' });
    } catch (e: any) {
      const code = e?.code || '';
      setMsgSenha({ t: 'erro', m: code === 'auth/invalid-credential' || code === 'auth/wrong-password' ? 'A senha atual está incorreta.' : authError(e) });
    }
    setTrocando(false);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 820, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar nome={perfil.name || perfil.email} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[st.h2, { fontSize: 26 }]}>Meu perfil</Text>
            <Text style={st.muted}>{perfil.email} · {ROLE_INFO[perfil.role].l}</Text>
          </View>
        </View>

        {perfil.senhaTemporaria ? (
          <Aviso tipo="info">Você entrou com uma senha temporária criada pelo master. Troque a senha abaixo para continuar usando o app.</Aviso>
        ) : null}

        <Card style={{ padding: 18, gap: 12, opacity: perfil.senhaTemporaria ? 0.55 : 1 }}>
          <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink }}>Seus dados</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Field label="Nome" value={nome} onChange={setNome} maxLength={120} editable={!perfil.senhaTemporaria} />
            <Field label="Cargo / área" value={cargo} onChange={setCargo} maxLength={120} placeholder="Ex.: Analista de Regulação" editable={!perfil.senhaTemporaria} />
            <Field label="Telefone" value={tel} onChange={setTel} maxLength={40} placeholder="(48) 0000-0000" keyboardType="phone-pad" editable={!perfil.senhaTemporaria} />
          </View>
          {msgDados ? <Aviso tipo={msgDados.t}>{msgDados.m}</Aviso> : null}
          <View style={{ flexDirection: 'row' }}>
            <Btn kind="pri" label={salvando ? 'Salvando…' : 'Salvar dados'} disabled={!mudouDados || salvando || perfil.senhaTemporaria} onPress={salvarDados} />
          </View>
        </Card>

        <Card style={{ padding: 18, gap: 12 }}>
          <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink }}>Senha</Text>
          {porSenha ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <Field label={perfil.senhaTemporaria ? 'Senha temporária' : 'Senha atual'} value={atual} onChange={setAtual} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <Field label="Nova senha" value={nova} onChange={setNova} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
                <Field label="Repita a nova senha" value={nova2} onChange={setNova2} secureTextEntry autoCapitalize="none" autoComplete="new-password" onSubmitEditing={salvarSenha} />
              </View>
              <View style={{ marginTop: 6 }}><RegrasSenha senha={nova} /></View>
              {msgSenha ? <Aviso tipo={msgSenha.t}>{msgSenha.m}</Aviso> : null}
              <View style={{ flexDirection: 'row' }}>
                <Btn kind="pri" label={trocando ? 'Alterando…' : 'Alterar senha'} disabled={trocando} onPress={salvarSenha} />
              </View>
            </>
          ) : (
            <Text style={st.p}>Você entra com a conta Google. A senha é gerenciada pelo Google, na sua conta Google.</Text>
          )}
        </Card>

        <Card style={{ padding: 18, gap: 4 }}>
          <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink, marginBottom: 6 }}>Conta</Text>
          <Linha l="E-mail" v={perfil.email} />
          <Linha l="Forma de entrar" v={porSenha ? 'E-mail e senha' : 'Google'} />
          <Linha l="Perfil de acesso" v={`${ROLE_INFO[perfil.role].l}: ${ROLE_INFO[perfil.role].d}`} />
          <Linha l="Cadastro" v={`${fmtD(perfil.createdAt)}${perfil.criadoPeloMaster ? ` · cadastrado por ${perfil.criadoPor || 'master'}` : ''}`} />
          {perfil.aprovadoPor ? <Linha l="Aprovado por" v={`${perfil.aprovadoPor}${perfil.aprovadoEm ? ` em ${fmtD(perfil.aprovadoEm)}` : ''}`} /> : null}
          <Text style={[st.muted, { fontSize: 12.5, marginTop: 8 }]}>E-mail e perfil de acesso só podem ser alterados pelo master.</Text>
        </Card>
      </View>
    </ScrollView>
  );
}
