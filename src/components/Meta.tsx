import React from 'react';
import { Text } from 'react-native';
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

