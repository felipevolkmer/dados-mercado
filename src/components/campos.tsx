// Peças de formulário compartilhadas pela aba Dados do relatório e pela página de Premissas V0.
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { N } from '@/lib/model';
import { NumCell, c, font, st, tone } from '@/components/ui';

/** Campo dentro de coluna: sem a largura-base de 220 px (que viraria altura). */
export const COL = { flexBasis: 'auto' as const, flexGrow: 0 };
export const Th = ({ children, w, left }: { children: React.ReactNode; w: number; left?: boolean }) => (
  <Text style={{ width: w, fontFamily: font, fontSize: 12, fontWeight: '600', color: c.mute, textAlign: left ? 'left' : 'right', paddingHorizontal: 4 }}>{children}</Text>
);
export const Row = ({ children, on }: { children: React.ReactNode; on?: boolean }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, borderBottomWidth: 1, borderColor: '#eef1f4' }, on && { backgroundColor: '#fff6e0' }]}>{children}</View>
);
export const Out = ({ v, w = 80, children }: { v?: number | null; w?: number; children: React.ReactNode }) => <Text style={[{ width: w, textAlign: 'right', fontFamily: font, fontSize: 14, fontVariant: ['tabular-nums'], color: c.ink }, tone(v)]}>{children}</Text>;
export function TextCell({ value, onChange, placeholder, w }: { value: string; onChange: (v: string) => void; placeholder?: string; w?: number }) {
  return <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#98a3ad" style={[st.inp, { minHeight: 36, height: 36, paddingVertical: 0, fontSize: 14 }, w ? { width: w } : { flex: 1 }]} />;
}
/** Campo numérico com rótulo. */
export function NumField({ label, value, onChange, d = 1, w = 150 }: { label: string; value: N; onChange: (v: N) => void; d?: number; w?: number }) {
  return (
    <View style={{ gap: 5, minWidth: w }}>
      <Text style={st.lbl}>{label}</Text>
      <NumCell value={value} d={d} width={w} label={label} onChange={onChange} />
    </View>
  );
}
export function Opcoes<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string; cor?: [string, string] }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map(o => {
        const on = o.v === value;
        return (
          <Pressable key={o.v} onPress={() => onChange(o.v)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={[{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, on && { backgroundColor: o.cor ? o.cor[1] : c.navy, borderColor: o.cor ? o.cor[0] : c.navy }]}>
            <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: on ? (o.cor ? o.cor[0] : '#fff') : c.ink }}>{o.l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export const Remover = ({ onPress }: { onPress: () => void }) => (
  <Pressable onPress={onPress} hitSlop={6} accessibilityLabel="Remover linha" style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: c.mute, fontSize: 18 }}>×</Text>
  </Pressable>
);
