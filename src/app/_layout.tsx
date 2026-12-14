import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Slot, router, usePathname } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, ROLE_INFO, useApp } from '@/lib/store';
import { firebaseConfigured } from '@/lib/firebaseConfig';
import { signOutAll } from '@/lib/googleAuth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Login, Verify, Waiting } from '@/components/Auth';
import { Btn, Center, c, font, st } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/Meta';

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
  const { access } = useApp();
  if (access === 'loading' || access === 'checking') return <Waiting kind="loading" />;
  if (access === 'signedOut') return <Login />;
  if (access === 'unverified') return <Verify />;
  if (access === 'pending' || access === 'blocked' || access === 'error') return <Waiting kind={access} />;
  return <Shell />;
}

const TABS = [{ href: '/', label: 'Painel', ic: '▦' }, { href: '/relatorios', label: 'Relatórios', ic: '☰' }, { href: '/usuarios', label: 'Usuários', ic: '◎' }] as const;

/** Moldura: barra lateral no computador, barra superior no celular. */
function Shell() {
  const path = usePathname();
  const { width } = useWindowDimensions();
  const { user, isMaster, perfil } = useApp();
  const aprovaUsuarios = isMaster || perfil?.role === 'aprovador' && perfil.status === 'ativo';
  const pend = usePendingCount(aprovaUsuarios);
  const lateral = width >= 1000;
  const narrow = width < 640;
  const [menu, setMenu] = useState(false);
  const tabs = TABS.filter(t => t.href !== '/usuarios' || aprovaUsuarios);
  // a página de um relatório (/relatorio/...) fica sob a aba Relatórios
  const ativo = (href: string) => (href === '/' ? path === '/' || path === '' : href === '/relatorios' ? path.startsWith('/relatorio') : path.startsWith(href));
  const nome = user?.displayName || user?.email || '';
  const perfilL = perfil ? ROLE_INFO[perfil.role].l : '';

  if (lateral) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, flexDirection: 'row', backgroundColor: c.bg }}>
        <View style={{ width: 236, backgroundColor: c.navy, paddingVertical: 18, paddingHorizontal: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, marginBottom: 22 }}>
            <Logo />
            <View>
              <Text style={{ fontFamily: font, fontWeight: '700', fontSize: 16, color: '#fff' }}>Dados Mercado</Text>
              <Text style={{ fontFamily: font, fontSize: 12, color: '#a9bccf' }}>Diretoria de Regulação</Text>
            </View>
          </View>
          {tabs.map(t => {
            const on = ativo(t.href);
            return (
              <Pressable key={t.href} accessibilityRole="link" onPress={() => router.navigate(t.href)} style={({ hovered }: any) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 8, borderLeftWidth: 3, borderColor: 'transparent' }, hovered && { backgroundColor: 'rgba(255,255,255,.06)' }, on && { backgroundColor: 'rgba(255,255,255,.11)', borderColor: '#f2a516' }]}>
                <Text style={{ fontSize: 15, color: on ? '#fff' : '#a9bccf', width: 18, textAlign: 'center' }}>{t.ic}</Text>
                <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14.5, color: on ? '#fff' : '#cfdbe7', flex: 1 }}>{t.label}</Text>
                {t.href === '/usuarios' && pend ? <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: c.acc, borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>{pend}</Text> : null}
              </Pressable>
            );
          })}
          <View style={{ flex: 1 }} />
          <View style={{ borderTopWidth: 1, borderColor: 'rgba(255,255,255,.12)', paddingTop: 14, paddingHorizontal: 6, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar nome={nome} size={34} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: font, fontWeight: '600', fontSize: 13.5, color: '#fff' }}>{nome}</Text>
                <Text style={{ fontFamily: font, fontSize: 12, color: '#a9bccf' }}>{perfilL}</Text>
              </View>
            </View>
            <Pressable onPress={() => signOutAll()} hitSlop={6}><Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: '#cfdbe7' }}>Sair</Text></Pressable>
          </View>
        </View>
        <View style={{ flex: 1 }}><Slot /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.surf }}>
      <View style={{ borderBottomWidth: 1, borderColor: c.line, backgroundColor: c.surf, paddingHorizontal: narrow ? 12 : 24, paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, zIndex: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 160 }}>
          <Logo />
          <View>
            <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 16, color: c.ink }}>Dados Mercado</Text>
            {!narrow ? <Text style={{ fontFamily: font, fontSize: 12.5, color: c.mute }}>Diretoria de Regulação</Text> : null}
          </View>
        </View>
        {tabs.length > 1 ? (
          <View style={{ flexDirection: 'row', backgroundColor: c.surf2, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 3, order: narrow ? 3 : 0, width: narrow ? '100%' : undefined } as any}>
            {tabs.map(t => {
              const on = ativo(t.href);
              return (
                <Pressable key={t.href} accessibilityRole="link" onPress={() => router.navigate(t.href)} style={[{ paddingHorizontal: narrow ? 6 : 16, paddingVertical: 8, borderRadius: 7, flex: narrow ? 1 : undefined, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }, on && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
                  <Text numberOfLines={1} style={{ fontFamily: font, fontWeight: '600', fontSize: narrow ? 13 : 14, color: on ? c.ink : c.mute }}>{t.label}</Text>
                  {t.href === '/usuarios' && pend ? <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: c.acc, borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>{pend}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <View style={{ flex: narrow ? 0 : 1, alignItems: 'flex-end' }}>
          <Pressable onPress={() => setMenu(!menu)} accessibilityLabel="Conta"><Avatar nome={nome} size={36} /></Pressable>
          {menu ? (
            <View style={{ position: 'absolute', top: 42, right: 0, backgroundColor: c.surf, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 12, gap: 8, minWidth: 220 }}>
              <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>{user?.displayName}</Text>
              <Text style={st.muted}>{user?.email}</Text>
              <Text style={[st.muted, { fontSize: 12.5 }]}>Perfil: {perfilL}</Text>
              <Btn label="Sair" small onPress={() => { setMenu(false); signOutAll(); }} />
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ flex: 1, backgroundColor: c.bg }}><Slot /></View>
    </SafeAreaView>
  );
}

/** Quantos cadastros aguardam aprovação (aprovador e master). */
function usePendingCount(isMaster: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!isMaster) return;
    return onSnapshot(query(collection(db, 'users'), where('status', '==', 'pendente')), s => setN(s.size), () => setN(0));
  }, [isMaster]);
  return isMaster ? n : 0;
}
