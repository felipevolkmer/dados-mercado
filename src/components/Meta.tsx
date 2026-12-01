import React from 'react';
import { Text, View } from 'react-native';
import { font } from './ui';

export const quando = (iso: string) => {
  const d = new Date(iso);
  if (!iso || isNaN(+d)) return '';
  const hoje = new Date().toDateString() === d.toDateString();
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return hoje ? `hoje às ${h}` : `em ${d.toLocaleDateString('pt-BR')} às ${h}`;
};

export const Tag = ({ fg, bg, children }: { fg: string; bg: string; children: React.ReactNode }) => (
  <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '600', color: fg, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' }}>{children}</Text>
);


const CORES_AV = ['#17324d', '#0e7f6e', '#7a4fb8', '#b5562b', '#2f6db0', '#8a6a12'];
/** Círculo com as iniciais da pessoa. */
export const Avatar = ({ nome, size = 28 }: { nome: string; size?: number }) => {
  const ini = (nome || '?').trim().split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase() || '?';
  const cor = CORES_AV[[...(nome || '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % CORES_AV.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: cor, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font, fontSize: size * 0.4, fontWeight: '700', color: '#fff' }}>{ini}</Text>
    </View>
  );
};
