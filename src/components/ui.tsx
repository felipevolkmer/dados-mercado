import React, { useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { nf, parseNum, N } from '@/lib/model';

export const c = {
  bg: '#eef1f4', surf: '#ffffff', surf2: '#f6f8fa', ink: '#14212e', mute: '#5d6b78', line: '#dde3e9',
  navy: '#17324d', acc: '#e58a35', pos: '#0e7f6e', neg: '#c2413f',
};
export const font = Platform.select({ web: 'Inter, system-ui, sans-serif', default: undefined });
export const shadow: ViewStyle = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(16,32,48,.06), 0 4px 16px rgba(16,32,48,.06)' } as any,
  default: { shadowColor: '#10202f', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
}) as ViewStyle;

export function Btn({ label, onPress, kind = 'sec', disabled, small, icon, style }: { label: string; onPress?: () => void; kind?: 'pri' | 'sec' | 'danger' | 'ghost'; disabled?: boolean; small?: boolean; icon?: string; style?: ViewStyle }) {
  const pri = kind === 'pri';
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed, hovered }: any) => [st.btn, small && st.btnS, pri && st.btnPri, kind === 'danger' && st.btnDanger, kind === 'ghost' && st.btnGhost, (pressed || hovered) && !disabled && { opacity: 0.88 }, disabled && { opacity: 0.45 }, style]}>
      {icon ? <Text style={[st.btnTx, pri && { color: '#fff' }]}>{icon}</Text> : null}
      <Text style={[st.btnTx, small && { fontSize: 13 }, pri && { color: '#fff' }, kind === 'danger' && { color: c.neg }]}>{label}</Text>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) => <View style={[st.card, style as any]}>{children}</View>;

export function Field({ label, value, onChange, multiline, box, ...p }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; box?: ViewStyle } & Omit<TextInputProps, 'value' | 'onChange'>) {
  return (
    <View style={[{ gap: 5, flexGrow: 1, flexBasis: 220 }, box]}>
      <Text style={st.lbl}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline={multiline} style={[st.inp, multiline && { minHeight: 110, textAlignVertical: 'top' }]} placeholderTextColor="#98a3ad" {...p} />
    </View>
  );
}

const isoParaBr = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : '');
/** Converte dd/mm/aaaa em aaaa-mm-dd; '' se a data for inválida. */
export function brParaIso(br: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])], dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? `${m[3]}-${m[2]}-${m[1]}` : '';
}
const mascaraData = (t: string) => { const d = t.replace(/\D/g, '').slice(0, 8); return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

/** Campo de data no formato dd/mm/aaaa. Guarda o valor como aaaa-mm-dd. */
export function DateField({ label, value, onChange, style }: { label: string; value: string; onChange: (iso: string) => void; style?: any }) {
  const [raw, setRaw] = useState<string | null>(null);
  const shown = raw ?? isoParaBr(value);
  const invalida = raw != null && raw.length === 10 && !brParaIso(raw);
  return (
    <View style={[{ gap: 5, flexGrow: 1, flexBasis: 220 }, style]}>
      <Text style={st.lbl}>{label}</Text>
      <TextInput value={shown} placeholder="dd/mm/aaaa" placeholderTextColor="#98a3ad" inputMode="numeric" keyboardType="number-pad" maxLength={10}
        style={[st.inp, invalida && { borderColor: c.neg }]}
        onChangeText={t => { const v = mascaraData(t); setRaw(v); if (v === '') onChange(''); else { const iso = brParaIso(v); if (iso) onChange(iso); } }}
        onBlur={() => setRaw(null)} />
      {invalida ? <Text style={{ color: c.neg, fontSize: 12, fontFamily: font }}>Data inválida</Text> : null}
    </View>
  );
}

/** Célula numérica no padrão brasileiro. Colar várias células do Excel chama onPasteGrid. */
export function NumCell({ value, d = 1, onChange, onPasteGrid, disabled, width = 92, label }: { value: N; d?: number; onChange: (v: N) => void; onPasteGrid?: (rows: string[][]) => void; disabled?: boolean; width?: number; label?: string }) {
  const [raw, setRaw] = useState<string | null>(null);
  const shown = raw ?? (value == null ? '' : nf(value, d));
  return (
    <TextInput
      accessibilityLabel={label}
      editable={!disabled}
      value={shown}
      inputMode="decimal"
      keyboardType="numbers-and-punctuation"
      onFocus={() => setRaw(value == null ? '' : nf(value, d))}
      onBlur={() => setRaw(null)}
      onChangeText={t => {
        if (onPasteGrid && /[\t\n]/.test(t.trim())) {
          const rows = t.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
          setRaw(null); onPasteGrid(rows); return;
        }
        setRaw(t); onChange(parseNum(t));
      }}
      style={[st.num, { width }, disabled && st.numOff]}
    />
  );
}

/** Mostra um SVG gerado em lib/charts.ts ocupando a largura disponível. */
export function Chart({ xml }: { xml: string }) {
  if (!xml) return <Text style={{ color: c.mute, fontSize: 13, paddingVertical: 20 }}>Sem dados para o gráfico.</Text>;
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(xml);
  const ar = m ? +m[1] / +m[2] : 2;
  return <View style={{ width: '100%', aspectRatio: ar }}><SvgXml xml={xml} width="100%" height="100%" /></View>;
}

export const Pill = ({ v, children }: { v: number | null; children: React.ReactNode }) => (
  <Text style={[st.pill, v != null && v > 0 && { color: c.pos, backgroundColor: '#e3f3f0' }, v != null && v < 0 && { color: c.neg, backgroundColor: '#f8e6e5' }]}>{children}</Text>
);
export const tone = (v: number | null | undefined) => (v == null ? undefined : v > 0 ? { color: c.pos } : v < 0 ? { color: c.neg } : undefined);

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={st.ov} onPress={onClose}>
        <Pressable style={st.md} onPress={() => {}}>
          <Text style={st.mdT}>{title}</Text>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Lista suspensa: botão com o valor escolhido; abre as opções logo abaixo dele. */
export function Dropdown<T extends string>({ value, options, onChange, label, minWidth = 150 }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string; minWidth?: number }) {
  const ref = React.useRef<any>(null);
  const [pos, setPos] = useState<{ x: number; y: number; w: number } | null>(null);
  const atual = options.find(o => o.v === value);
  const abrir = () => ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => setPos({ x, y: y + h + 4, w: Math.max(w, minWidth) }));
  return (
    <>
      <Pressable ref={ref} onPress={abrir} accessibilityRole="button" accessibilityLabel={`${label}: ${atual?.l ?? ''}`}
        style={[st.inp, { minWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingRight: 10 }, value !== options[0]?.v && { borderColor: c.navy }]}>
        <Text numberOfLines={1} style={{ fontFamily: font, fontSize: 14, color: c.ink, fontWeight: value !== options[0]?.v ? '600' : '400', flexShrink: 1 }}>{atual?.l ?? label}</Text>
        <Text style={{ color: c.mute, fontSize: 11 }}>▼</Text>
      </Pressable>
      <Modal visible={!!pos} transparent onRequestClose={() => setPos(null)}>
        <Pressable style={{ flex: 1 }} onPress={() => setPos(null)}>
          {pos ? (
            <View style={[st.card, { position: 'absolute', left: pos.x, top: pos.y, width: pos.w, maxHeight: 320, paddingVertical: 4, overflow: 'hidden' }]}>
              <ScrollView>
                {options.map(o => (
                  <Pressable key={o.v} onPress={() => { onChange(o.v); setPos(null); }} style={({ hovered }: any) => [{ paddingHorizontal: 12, paddingVertical: 9 }, hovered && { backgroundColor: c.surf2 }, o.v === value && { backgroundColor: '#eef3f8' }]}>
                    <Text style={{ fontFamily: font, fontSize: 14, color: c.ink, fontWeight: o.v === value ? '600' : '400' }}>{o.l}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}

export const Center = ({ children }: { children: React.ReactNode }) => <View style={st.center}>{children}</View>;
export const Spinner = () => <ActivityIndicator color={c.navy} />;

export const st = StyleSheet.create({
  btn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 9, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  btnS: { minHeight: 36, paddingHorizontal: 11 },
  btnPri: { backgroundColor: c.navy, borderColor: c.navy },
  btnDanger: { borderColor: '#e3b4b3' },
  btnGhost: { borderColor: 'transparent', backgroundColor: 'transparent' },
  btnTx: { fontFamily: font, fontWeight: '600', fontSize: 14, color: c.ink },
  card: { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line, borderRadius: 12, ...shadow },
  lbl: { fontFamily: font, fontSize: 13, fontWeight: '500', color: c.mute },
  inp: { fontFamily: font, fontSize: 15, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf, paddingHorizontal: 11, paddingVertical: 9, minHeight: 42, borderRadius: 8, color: c.ink },
  num: { fontFamily: font, fontSize: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf, paddingHorizontal: 8, height: 36, borderRadius: 8, textAlign: 'right', color: c.ink, fontVariant: ['tabular-nums'] },
  numOff: { backgroundColor: c.surf2, borderStyle: 'dashed', color: c.mute },
  pill: { fontFamily: font, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 1, borderRadius: 99, fontWeight: '600', fontSize: 12, backgroundColor: c.surf2, color: c.mute, overflow: 'hidden' },
  ov: { flex: 1, backgroundColor: 'rgba(10,20,30,.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  md: { width: '100%', maxWidth: 520, backgroundColor: c.surf, borderRadius: 14, padding: 22, gap: 12 },
  mdT: { fontFamily: font, fontSize: 20, fontWeight: '600', color: c.ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: c.bg },
  h2: { fontFamily: font, fontSize: 26, fontWeight: '600', color: c.ink },
  p: { fontFamily: font, fontSize: 15, lineHeight: 22, color: c.ink },
  muted: { fontFamily: font, fontSize: 14, color: c.mute, lineHeight: 20 },
});
