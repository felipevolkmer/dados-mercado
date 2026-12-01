import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Slot, router, usePathname } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from '@/lib/store';
import { firebaseConfigured } from '@/lib/firebaseConfig';
import { signInWithGoogle, signOutAll } from '@/lib/googleAuth';
import { Btn, Center, Spinner, c, font, st } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { MF, fmtD } from '@/lib/model';

export default function Root() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {firebaseConfigured ? <AppProvider><Gate /></AppProvider> : <NoConfig />}
    </SafeAreaProvider>
  );
}

function NoConfig() {
  return (
    <Center>
      <Text style={st.h2}>Firebase não configurado</Text>
      <Text style={[st.muted, { textAlign: 'center', maxWidth: 460 }]}>Copie o arquivo .env.example para .env, preencha com os dados do seu projeto Firebase e reinicie o app. O passo a passo está no README.</Text>
    </Center>
  );
}

function Gate() {
  const { access, user } = useApp();
  if (access === 'loading' || access === 'checking') return <Center><Spinner /></Center>;
  if (access === 'signedOut') return <Login />;
  if (access === 'denied' || access === 'error') {
    return (
      <Center>
        <Logo big />
        <Text style={st.h2}>{access === 'denied' ? 'Acesso ainda não liberado' : 'Não foi possível conectar'}</Text>
        <Text style={[st.muted, { textAlign: 'center', maxWidth: 460 }]}>
          {access === 'denied'
            ? `A conta ${user?.email} ainda não está na lista de acesso. Peça ao administrador para incluir este e-mail em "members" no Firestore.`
            : 'Verifique sua conexão e tente de novo.'}
        </Text>
        <Btn label="Sair e usar outra conta" onPress={() => signOutAll()} />
      </Center>
    );
  }
  return <Shell />;
}

function Login() {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.navy, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <View style={[{ width: '100%', maxWidth: 420, backgroundColor: c.surf, borderRadius: 16, padding: 32, gap: 16 }]}>
        <Logo big />
        <View style={{ gap: 6 }}>
          <Text style={[st.h2, { fontSize: 28 }]}>Dados Mercado</Text>
          <Text style={st.muted}>Report semanal de mercado, receita tarifária e clima da Diretoria de Regulação.</Text>
        </View>
        <Pressable
          disabled={busy}
          onPress={async () => { setErr(''); setBusy(true); try { await signInWithGoogle(); } catch (e: any) { setErr(e?.code === 'auth/popup-closed-by-user' ? '' : e?.message || 'Falha no login.'); } setBusy(false); }}
          style={({ hovered }: any) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 48, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: hovered ? c.surf2 : c.surf }]}>
          <GoogleG />
          <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 15, color: c.ink }}>{busy ? 'Entrando…' : 'Entrar com Google'}</Text>
        </Pressable>
        {err ? <Text style={{ color: c.neg, fontSize: 13, fontFamily: font }}>{err}</Text> : null}
        <Text style={[st.muted, { fontSize: 12.5 }]}>Somente contas liberadas pelo administrador acessam os dados.</Text>
      </View>
    </View>
  );
}

const TABS = [{ href: '/', label: 'Relatório' }, { href: '/dados', label: 'Dados' }, { href: '/historico', label: 'Histórico' }] as const;

function Shell() {
  const path = usePathname();
  const { width } = useWindowDimensions();
  const { S, history, user, saving } = useApp();
  const narrow = width < 640;
  const [menu, setMenu] = useState(false);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.surf }}>
      <View style={{ borderBottomWidth: 1, borderColor: c.line, backgroundColor: c.surf, paddingHorizontal: narrow ? 12 : 24, paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, zIndex: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 160 }}>
          <Logo />
          <View>
            <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 16, color: c.ink }}>Dados Mercado</Text>
            {!narrow ? <Text style={{ fontFamily: font, fontSize: 12.5, color: c.mute }}>Realizado até {MF[S.cfg.ref - 1]}/{S.cfg.ano} · {fmtD(S.cfg.data)}{saving ? ' · salvando…' : ''}</Text> : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', backgroundColor: c.surf2, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 3, order: narrow ? 3 : 0, width: narrow ? '100%' : undefined } as any}>
          {TABS.map(t => {
            const on = t.href === '/' ? path === '/' : path.startsWith(t.href);
            return (
                <Pressable key={t.href} accessibilityRole="link" onPress={() => router.navigate(t.href)} style={[{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 7, flex: narrow ? 1 : undefined, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }, on && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
                  <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: on ? c.ink : c.mute }}>{t.label}</Text>
                  {t.href === '/historico' && history.length ? <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: c.navy, borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>{history.length}</Text> : null}
                </Pressable>
            );
          })}
        </View>
        <View style={{ flex: narrow ? 0 : 1, alignItems: 'flex-end' }}>
          <Pressable onPress={() => setMenu(!menu)} accessibilityLabel="Conta" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surf2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font, fontWeight: '700', color: c.navy }}>{(user?.displayName || user?.email || '?').slice(0, 1).toUpperCase()}</Text>
          </Pressable>
          {menu ? (
            <View style={{ position: 'absolute', top: 42, right: 0, backgroundColor: c.surf, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 12, gap: 8, minWidth: 220 }}>
              <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>{user?.displayName}</Text>
              <Text style={st.muted}>{user?.email}</Text>
              <Btn label="Sair" small onPress={() => { setMenu(false); signOutAll(); }} />
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ flex: 1, backgroundColor: c.bg }}><Slot /></View>
    </SafeAreaView>
  );
}

function GoogleG() {
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font, fontWeight: '800', fontSize: 17, color: '#4285F4' }}>G</Text>
    </View>
  );
}

