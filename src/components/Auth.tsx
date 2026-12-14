// Telas de acesso: entrar, criar conta, recuperar senha, confirmar e-mail e aguardar liberação.
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { signInWithGoogle, signOutAll } from '@/lib/googleAuth';
import { REGRAS_SENHA, authError, resendVerification, resetPassword, senhaForte, signInEmail, signUpEmail } from '@/lib/emailAuth';
import { useApp } from '@/lib/store';
import { auth } from '@/lib/firebase';
import { Btn, Spinner, c, font, st } from './ui';
import { Logo } from './Logo';

type Mode = 'entrar' | 'criar' | 'recuperar';

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.navy }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, backgroundColor: c.surf, borderRadius: 16, padding: 32, gap: 16 }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Input(p: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, ...rest } = p;
  return (
    <View style={{ gap: 5 }}>
      <Text style={st.lbl}>{label}</Text>
      <TextInput placeholderTextColor="#98a3ad" style={st.inp} {...rest} />
    </View>
  );
}

/** Lista dos requisitos da senha, marcando os já atendidos. */
export function RegrasSenha({ senha }: { senha: string }) {
  return (
    <View style={{ gap: 4, marginTop: -6 }} accessibilityLabel="Requisitos da senha">
      {REGRAS_SENHA.map(r => {
        const ok = r.ok(senha);
        return (
          <View key={r.l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ width: 16, textAlign: 'center', fontSize: 13, fontWeight: '700', color: ok ? c.pos : '#98a3ad' }}>{ok ? '✓' : '•'}</Text>
            <Text style={{ fontFamily: font, fontSize: 13, color: ok ? c.pos : c.mute }}>{r.l}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function Login() {
  const [mode, setMode] = useState<Mode>('entrar');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState<'' | 'google' | 'email'>('');

  const go = (m: Mode) => { setMode(m); setErr(''); setInfo(''); };
  const run = async (kind: 'google' | 'email', fn: () => Promise<void>) => {
    setErr(''); setInfo(''); setBusy(kind);
    try { await fn(); } catch (e) { setErr(authError(e)); }
    setBusy('');
  };
  const submit = () => {
    if (mode === 'recuperar') {
      if (!email.trim()) { setErr('Digite seu e-mail.'); return; }
      run('email', async () => { await resetPassword(email); setInfo('Se houver uma conta com este e-mail, você vai receber um link para criar uma nova senha.'); });
      return;
    }
    if (!email.trim() || !pass) { setErr('Preencha e-mail e senha.'); return; }
    if (mode === 'criar') {
      if (!name.trim()) { setErr('Digite seu nome.'); return; }
      if (!senhaForte(pass)) { setErr('A senha ainda não atende a todos os requisitos abaixo.'); return; }
      if (pass !== pass2) { setErr('As senhas não conferem.'); return; }
      run('email', () => signUpEmail(name, email, pass));
    } else run('email', () => signInEmail(email, pass));
  };

  return (
    <Frame>
      <Logo big />
      <View style={{ gap: 6 }}>
        <Text style={[st.h2, { fontSize: 28 }]}>{mode === 'criar' ? 'Criar conta' : mode === 'recuperar' ? 'Recuperar senha' : 'Dados Mercado'}</Text>
        <Text style={st.muted}>
          {mode === 'criar' ? 'Depois do cadastro, um administrador libera seu acesso.' : mode === 'recuperar' ? 'Enviaremos um link para você criar uma nova senha.' : 'Report semanal de mercado, receita tarifária e clima da Diretoria de Regulação.'}
        </Text>
      </View>

      {mode !== 'recuperar' ? (
        <>
          <Pressable disabled={!!busy} onPress={() => run('google', signInWithGoogle)}
            style={({ hovered }: any) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 48, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: hovered ? c.surf2 : c.surf }]}>
            <Text style={{ fontFamily: font, fontWeight: '800', fontSize: 17, color: '#4285F4' }}>G</Text>
            <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 15, color: c.ink }}>{busy === 'google' ? 'Abrindo o Google…' : mode === 'criar' ? 'Cadastrar com Google' : 'Entrar com Google'}</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
            <Text style={[st.muted, { fontSize: 12.5 }]}>ou com e-mail</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
          </View>
        </>
      ) : null}

      {mode === 'criar' ? <Input label="Nome" value={name} onChangeText={setName} autoComplete="name" textContentType="name" /> : null}
      <Input label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" onSubmitEditing={mode === 'recuperar' ? submit : undefined} />
      {mode !== 'recuperar' ? (
        <Input label="Senha" value={pass} onChangeText={setPass} secureTextEntry autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} textContentType={mode === 'criar' ? 'newPassword' : 'password'} onSubmitEditing={mode === 'entrar' ? submit : undefined} />
      ) : null}
      {mode === 'criar' ? (
        <RegrasSenha senha={pass} />
      ) : null}
      {mode === 'criar' ? <Input label="Confirme a senha" value={pass2} onChangeText={setPass2} secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={submit} /> : null}

      {err ? <Text style={{ color: c.neg, fontSize: 13.5, fontFamily: font }}>{err}</Text> : null}
      {info ? <Text style={{ color: c.pos, fontSize: 13.5, fontFamily: font }}>{info}</Text> : null}

      <Btn kind="pri" disabled={!!busy} label={busy === 'email' ? 'Aguarde…' : mode === 'criar' ? 'Criar conta' : mode === 'recuperar' ? 'Enviar link' : 'Entrar'} onPress={submit} style={{ minHeight: 46 }} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        {mode === 'entrar' ? (
          <>
            <Link onPress={() => go('recuperar')}>Esqueci minha senha</Link>
            <Link onPress={() => go('criar')}>Criar conta</Link>
          </>
        ) : (
          <Link onPress={() => go('entrar')}>← Já tenho conta</Link>
        )}
      </View>
    </Frame>
  );
}

const Link = ({ onPress, children }: { onPress: () => void; children: React.ReactNode }) => (
  <Pressable onPress={onPress} hitSlop={8}><Text style={{ fontFamily: font, fontSize: 14, fontWeight: '600', color: c.navy }}>{children}</Text></Pressable>
);

export function Verify() {
  const { user, recheck } = useApp();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Frame>
      <Logo big />
      <Text style={st.h2}>Confirme seu e-mail</Text>
      <Text style={st.muted}>Enviamos um link de confirmação para <Text style={{ color: c.ink, fontWeight: '600' }}>{user?.email}</Text>. Abra o e-mail (veja também o spam), clique no link e volte aqui.</Text>
      {msg ? <Text style={[st.muted, { color: c.ink }]}>{msg}</Text> : null}
      <Btn kind="pri" label={busy ? 'Verificando…' : 'Já confirmei'} disabled={busy} onPress={async () => {
        setBusy(true); setMsg('');
        try { await recheck(); if (!auth.currentUser?.emailVerified) setMsg('Ainda não recebemos a confirmação. Clique no link do e-mail e tente de novo.'); } catch { setMsg('Não foi possível verificar agora.'); }
        setBusy(false);
      }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Link onPress={async () => { try { await resendVerification(); setMsg('Enviamos um novo link.'); } catch (e) { setMsg(authError(e)); } }}>Reenviar e-mail</Link>
        <Link onPress={() => signOutAll()}>Sair</Link>
      </View>
    </Frame>
  );
}

export function Waiting({ kind }: { kind: 'pending' | 'blocked' | 'error' | 'loading' }) {
  const { user } = useApp();
  if (kind === 'loading') return <View style={{ flex: 1, backgroundColor: c.navy, alignItems: 'center', justifyContent: 'center' }}><Spinner /></View>;
  const t = {
    pending: ['Cadastro recebido', `Sua conta (${user?.email}) aguarda a aprovação de um aprovador ou master. Até lá, nenhum relatório fica visível. Esta tela se atualiza sozinha quando o acesso for aprovado.`],
    blocked: ['Acesso bloqueado', 'Esta conta foi bloqueada por um administrador. Se achar que é um engano, fale com o responsável pelo app.'],
    error: ['Não foi possível conectar', 'Verifique sua conexão e tente de novo.'],
  }[kind];
  return (
    <Frame>
      <Logo big />
      <Text style={st.h2}>{t[0]}</Text>
      <Text style={st.muted}>{t[1]}</Text>
      <Btn label="Sair e usar outra conta" onPress={() => signOutAll()} />
    </Frame>
  );
}
