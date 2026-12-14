// Curva de Sensibilidade: quanto a Parcela B varia quando a receita varia.
// Impacto = variação de receita (R$) × % da Parcela B sobre a receita (hoje 16%).
// Todos os perfis acessam. Aprovador e master alteram o percentual, que fica salvo para todos.
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { parseNum } from '@/lib/model';
import { brl, brlCurto, impactoPB, useConfigSens } from '@/lib/sensibilidade';
import { Btn, Card, c, font, st } from '@/components/ui';
import { quando } from '@/components/Meta';

const MI = 1e6;
const ESCALAS = [50, 200, 500, 1000].map(x => x * MI);
const ATALHOS = [1, 10, 50, 100, 250].map(x => x * MI);
const CENARIOS = [10, 50, 100, 200].map(x => x * MI);
const VERDE = '#0e7f6e', VERM = '#c2413f';

/** Posição horizontal do toque dentro de um elemento: no web pela posição do elemento na página, no nativo por locationX. */
function usePosicaoX() {
  const [el, setEl] = useState<any>(null);
  const x = (e: any) => (Platform.OS === 'web' && el?.getBoundingClientRect ? (e.nativeEvent.clientX ?? e.nativeEvent.pageX - (window.scrollX || 0)) - el.getBoundingClientRect().left : e.nativeEvent.locationX ?? 0);
  return { setEl, x };
}

export default function Sensibilidade() {
  const { cfg, podeAlterar, salvarPct } = useConfigSens();
  const { width } = useWindowDimensions();
  const narrow = width < 900;
  const [valor, setValor] = useState(-50 * MI);
  const [escalaSel, setEscalaSel] = useState(200 * MI);
  const pct = cfg.pct;
  const imp = impactoPB(valor, pct);
  // A escala cresce sozinha quando o valor passa do limite.
  const escala = Math.abs(valor) > escalaSel ? ESCALAS.find(e => e >= Math.abs(valor)) || Math.ceil(Math.abs(valor) / (500 * MI)) * 500 * MI : escalaSel;
  const cor = valor < 0 ? VERM : valor > 0 ? VERDE : c.navy;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 72 }} keyboardShouldPersistTaps="handled">
      <View style={[{ paddingHorizontal: narrow ? 14 : 28, paddingTop: narrow ? 18 : 26, paddingBottom: narrow ? 64 : 78, backgroundColor: c.navy }, { backgroundImage: 'linear-gradient(110deg,#17324d 0%,#24476b 55%,#c9862a 140%)' } as any]}>
        <View style={{ width: '100%', maxWidth: 1240, alignSelf: 'center', gap: 6 }}>
          <Text style={{ fontFamily: font, fontSize: 13, color: '#c9d6e3' }}>Diretoria de Regulação · simulador</Text>
          <Text style={{ fontFamily: font, fontSize: narrow ? 26 : 32, fontWeight: '700', color: '#fff' }}>Curva de Sensibilidade</Text>
          <Text style={{ fontFamily: font, fontSize: 14.5, color: '#dbe5ef', maxWidth: 760 }}>Quanto a Parcela B muda quando a receita muda. Digite a variação de receita, use os atalhos ou arraste o ponto na curva.</Text>
        </View>
      </View>

      <View style={{ width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: narrow ? 14 : 28, marginTop: narrow ? -46 : -56, gap: 16 }}>
        <View style={{ flexDirection: narrow ? 'column' : 'row', gap: 16 }}>
          <Entrada valor={valor} setValor={setValor} escala={escala} narrow={narrow} />
          <Resultado valor={valor} imp={imp} pct={pct} cor={cor} narrow={narrow} />
        </View>

        <Card style={{ padding: narrow ? 14 : 20, gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1, minWidth: 240, gap: 2 }}>
              <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>Curva de sensibilidade da Parcela B</Text>
              <Text style={[st.muted, { fontSize: 13 }]}>Variação de receita (eixo horizontal) × impacto na Parcela B (eixo vertical), com {nfp(pct)}% de Parcela B. Arraste para simular.</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[st.lbl, { alignSelf: 'center' }]}>Escala</Text>
              {ESCALAS.map(e => <Chip key={e} on={escala === e} l={`±${brlCurto(e).replace('R$ ', '')}`} onPress={() => setEscalaSel(e)} />)}
            </View>
          </View>
          <Curva valor={valor} setValor={setValor} pct={pct} escala={escala} cor={cor} narrow={narrow} />
        </Card>

        <View style={{ flexDirection: narrow ? 'column' : 'row', gap: 16 }}>
          <Card style={{ padding: 18, gap: 8, ...(narrow ? {} : { flex: 3 }) }}>
            <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>Cenários de referência</Text>
            <Text style={[st.muted, { fontSize: 13 }]}>Toque em um cenário para levá-lo à curva.</Text>
            <View style={{ flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line }}>
              <Text style={[st.lbl, { flex: 1 }]}>Variação de receita</Text>
              <Text style={[st.lbl, { flex: 1, textAlign: 'right' }]}>Redução → Parcela B</Text>
              <Text style={[st.lbl, { flex: 1, textAlign: 'right' }]}>Aumento → Parcela B</Text>
            </View>
            {CENARIOS.map(v => (
              <View key={v} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
                <Text style={{ flex: 1, fontFamily: font, fontSize: 14, color: c.ink, fontWeight: '600' }}>{brlCurto(v)}</Text>
                <Celula on={valor === -v} cor={VERM} l={brlCurto(impactoPB(-v, pct), true)} onPress={() => setValor(-v)} />
                <Celula on={valor === v} cor={VERDE} l={brlCurto(impactoPB(v, pct), true)} onPress={() => setValor(v)} />
              </View>
            ))}
          </Card>
          <Percentual pct={pct} cfg={cfg} podeAlterar={podeAlterar} salvar={salvarPct} narrow={narrow} />
        </View>
      </View>
    </ScrollView>
  );
}

const nfp = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

const Chip = ({ on, l, onPress, cor }: { on: boolean; l: string; onPress: () => void; cor?: string }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
    style={({ hovered }: any) => [{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, hovered && { backgroundColor: c.surf2 }, on && { backgroundColor: cor || c.navy, borderColor: cor || c.navy }]}>
    <Text style={{ fontFamily: font, fontSize: 13, fontWeight: '600', color: on ? '#fff' : c.ink }}>{l}</Text>
  </Pressable>
);
const Celula = ({ on, cor, l, onPress }: { on: boolean; cor: string; l: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={({ hovered }: any) => [{ flex: 1, alignItems: 'flex-end', paddingVertical: 7, paddingHorizontal: 8, borderRadius: 8 }, (hovered || on) && { backgroundColor: on ? cor + '18' : c.surf2 }]}>
    <Text style={{ fontFamily: font, fontSize: 14, fontWeight: '700', color: cor, fontVariant: ['tabular-nums'] }}>{l}</Text>
  </Pressable>
);

function Entrada({ valor, setValor, escala, narrow }: { valor: number; setValor: (v: number) => void; escala: number; narrow: boolean }) {
  const [raw, setRaw] = useState<string | null>(null);
  const sinal = valor < 0 ? -1 : 1, abs = Math.abs(valor);
  const mostra = raw ?? abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const passo = escala / 100;
  return (
    <Card style={{ padding: narrow ? 16 : 22, gap: 14, ...(narrow ? {} : { flex: 1 }) }}>
      <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>Variação de receita</Text>
      <View style={{ flexDirection: 'row', borderRadius: 12, backgroundColor: c.surf2, padding: 4, gap: 4 }}>
        {([[-1, '▼ Redução', VERM], [1, '▲ Aumento', VERDE]] as const).map(([s, l, cor]) => {
          const on = sinal === s && valor !== 0;
          return (
            <Pressable key={s} onPress={() => setValor(s * (abs || 10 * MI))} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={[{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 }, on && { backgroundColor: cor }]}>
              <Text style={{ fontFamily: font, fontWeight: '700', fontSize: 14, color: on ? '#fff' : c.mute }}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={st.lbl}>Valor em reais</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#fff' }}>
          <Text style={{ fontFamily: font, fontSize: 20, fontWeight: '600', color: c.mute }}>R$</Text>
          <TextInput value={mostra} inputMode="decimal" keyboardType="decimal-pad" accessibilityLabel="Variação de receita em reais"
            onFocus={() => setRaw(abs ? String(abs).replace('.', ',') : '')}
            onChangeText={t => { setRaw(t); const n = parseNum(t); if (n != null) setValor(sinal * Math.abs(n)); }}
            onBlur={() => setRaw(null)}
            style={[{ flex: 1, minWidth: 0, fontFamily: font, fontSize: narrow ? 21 : 26, fontWeight: '700', color: c.ink, paddingVertical: 12, paddingHorizontal: 8, textAlign: 'right' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]} />
        </View>
        <Text style={[st.muted, { fontSize: 13 }]}>{valor === 0 ? 'Sem variação' : `${valor < 0 ? 'Redução' : 'Aumento'} de ${brlCurto(abs)} na receita`}</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={st.lbl}>Atalhos</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {ATALHOS.map(a => <Chip key={a} on={abs === a} cor={sinal < 0 ? VERM : VERDE} l={brlCurto(a).replace('R$ ', 'R$ ')} onPress={() => setValor(sinal * a)} />)}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={st.lbl}>Ajuste fino</Text>
        <Deslizar valor={valor} setValor={setValor} escala={escala} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Btn small label={`– ${brlCurto(passo).replace('R$ ', '')}`} onPress={() => setValor(Math.round((valor - passo) / passo) * passo)} />
          <Pressable onPress={() => setValor(0)}><Text style={{ fontFamily: font, fontSize: 13, color: c.mute, textDecorationLine: 'underline' }}>zerar</Text></Pressable>
          <Btn small label={`+ ${brlCurto(passo).replace('R$ ', '')}`} onPress={() => setValor(Math.round((valor + passo) / passo) * passo)} />
        </View>
      </View>
    </Card>
  );
}

/** Barra deslizante de –escala a +escala, com o zero no meio. */
function Deslizar({ valor, setValor, escala }: { valor: number; setValor: (v: number) => void; escala: number }) {
  const [w, setW] = useState(0);
  const { setEl, x: posX } = usePosicaoX();
  const passo = escala / 100;
  const de = (x: number) => { const f = Math.min(1, Math.max(0, x / (w || 1))); setValor(Math.round(((f * 2 - 1) * escala) / passo) * passo); };
  const f = (Math.max(-escala, Math.min(escala, valor)) / escala + 1) / 2;
  const cor = valor < 0 ? VERM : valor > 0 ? VERDE : c.navy;
  return (
    <View ref={setEl} onLayout={e => setW(e.nativeEvent.layout.width)} accessibilityRole="adjustable" accessibilityLabel="Variação de receita"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => setValor(valor + (e.nativeEvent.actionName === 'increment' ? passo : -passo))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
      onResponderGrant={e => de(posX(e))} onResponderMove={e => de(posX(e))}
      style={[{ height: 36, justifyContent: 'center' }, Platform.OS === 'web' && ({ cursor: 'pointer', touchAction: 'none', userSelect: 'none' } as any)]}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: '#e4e9ee' }} />
      <View style={{ position: 'absolute', height: 8, borderRadius: 4, backgroundColor: cor, left: `${Math.min(f, 0.5) * 100}%`, width: `${Math.abs(f - 0.5) * 100}%` }} />
      <View style={{ position: 'absolute', left: '50%', width: 2, height: 16, marginLeft: -1, backgroundColor: '#9aa5b1' }} />
      <View style={[{ position: 'absolute', left: `${f * 100}%`, width: 24, height: 24, marginLeft: -12, borderRadius: 12, backgroundColor: '#fff', borderWidth: 3, borderColor: cor }, Platform.OS === 'web' && ({ boxShadow: '0 2px 6px rgba(0,0,0,.2)' } as any)]} />
    </View>
  );
}

function Resultado({ valor, imp, pct, cor, narrow }: { valor: number; imp: number; pct: number; cor: string; narrow: boolean }) {
  return (
    <Card style={{ padding: 22, gap: 12, borderTopWidth: 5, borderTopColor: cor, ...(narrow ? {} : { flex: 1 }) }}>
      <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>Impacto na Parcela B</Text>
      <Text style={{ fontFamily: font, fontSize: narrow ? 30 : 40, fontWeight: '800', color: cor, fontVariant: ['tabular-nums'] }} accessibilityLiveRegion="polite">{brl(imp, true)}</Text>
      <Text style={{ fontFamily: font, fontSize: 15, color: c.mute }}>{valor === 0 ? 'Sem variação de receita, sem impacto.' : `${imp < 0 ? 'Perda' : 'Ganho'} de ${brlCurto(Math.abs(imp))} na Parcela B`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.surf2 }}>
        <Text style={formula}>{brlCurto(valor, true)}</Text>
        <Text style={[formula, { color: c.mute }]}>×</Text>
        <Text style={formula}>{nfp(pct)}%</Text>
        <Text style={[formula, { color: c.mute }]}>=</Text>
        <Text style={[formula, { color: cor }]}>{brlCurto(imp, true)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <Mini l="A cada R$ 1 milhão de receita" v={`${brlCurto(impactoPB(MI, pct))} na Parcela B`} />
        <Mini l="Para perder R$ 1 milhão de Parcela B" v={`${brlCurto(MI / (pct / 100))} de receita a menos`} />
      </View>
    </Card>
  );
}
const formula = { fontFamily: font, fontSize: 16, fontWeight: '700' as const, color: c.ink, fontVariant: ['tabular-nums' as const] };
const Mini = ({ l, v }: { l: string; v: string }) => (
  <View style={{ flex: 1, minWidth: 180, gap: 2, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.line }}>
    <Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text>
    <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '700', color: c.ink }}>{v}</Text>
  </View>
);

/** Gráfico interativo: reta de sensibilidade, área até o ponto escolhido e ponto arrastável. */
function Curva({ valor, setValor, pct, escala, cor, narrow }: { valor: number; setValor: (v: number) => void; pct: number; escala: number; cor: string; narrow: boolean }) {
  const [W, setW] = useState(0);
  const { setEl, x: posX } = usePosicaoX();
  const H = narrow ? 260 : 330, pl = narrow ? 58 : 76, pr = 18, pt = 18, pb = 34;
  const yMax = escala * pct / 100;
  const X = (v: number) => pl + ((v + escala) / (2 * escala)) * (W - pl - pr);
  const Y = (v: number) => pt + ((yMax - v) / (2 * yMax || 1)) * (H - pt - pb);
  const passo = escala / 100;
  const de = (x: number) => { const f = Math.min(1, Math.max(0, (x - pl) / (W - pl - pr))); setValor(Math.round(((f * 2 - 1) * escala) / passo) * passo); };
  const v = Math.max(-escala, Math.min(escala, valor)), iv = v * pct / 100;
  const ticks = [-1, -0.5, 0, 0.5, 1];
  const rot = (n: number) => (n === 0 ? '0' : brlCurto(n, true).replace('R$ ', ''));
  const bolha = useMemo(() => {
    const t1 = `Receita ${brlCurto(valor, true)}`, t2 = `Parcela B ${brlCurto(valor * pct / 100, true)}`;
    const bw = Math.max(t1.length, t2.length) * 7.2 + 20, bh = 44;
    let bx = X(v) + 12, by = Y(iv) - bh - 10;
    if (bx + bw > W - pr) bx = X(v) - bw - 12;
    bx = Math.max(pl + 2, Math.min(bx, W - pr - bw));
    if (by < pt) by = Y(iv) + 12;
    return { t1, t2, bw, bh, bx, by };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, pct, W, escala]);
  return (
    <View ref={setEl} onLayout={e => setW(e.nativeEvent.layout.width)} style={[{ width: '100%', height: H }, Platform.OS === 'web' && ({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as any)]}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
      onResponderGrant={e => de(posX(e))} onResponderMove={e => de(posX(e))}
      accessibilityLabel={`Curva de sensibilidade. Receita ${brlCurto(valor, true)}, Parcela B ${brlCurto(valor * pct / 100, true)}`}>
      {W > 0 ? (
        <Svg width={W} height={H}>
          <Defs>
            <LinearGradient id="gNeg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={VERM} stopOpacity="0.05" /><Stop offset="1" stopColor={VERM} stopOpacity="0.28" /></LinearGradient>
            <LinearGradient id="gPos" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor={VERDE} stopOpacity="0.05" /><Stop offset="1" stopColor={VERDE} stopOpacity="0.28" /></LinearGradient>
          </Defs>
          <Rect x={pl} y={Y(0)} width={X(0) - pl} height={H - pb - Y(0)} fill="#fbeeee" />
          <Rect x={X(0)} y={pt} width={W - pr - X(0)} height={Y(0) - pt} fill="#eaf6f3" />
          {ticks.map(t => (
            <React.Fragment key={t}>
              <Line x1={pl} x2={W - pr} y1={Y(t * yMax)} y2={Y(t * yMax)} stroke={t === 0 ? '#9aa5b1' : '#e4e9ee'} strokeWidth={t === 0 ? 1.5 : 1} />
              <Line x1={X(t * escala)} x2={X(t * escala)} y1={pt} y2={H - pb} stroke={t === 0 ? '#9aa5b1' : '#e4e9ee'} strokeWidth={t === 0 ? 1.5 : 1} />
              <SvgText fontFamily="Inter, system-ui, sans-serif" x={pl - 8} y={Y(t * yMax) + 4} fontSize="11" fill="#5d6b78" textAnchor="end">{rot(t * yMax)}</SvgText>
              {narrow && Math.abs(t) === 0.5 ? null : <SvgText fontFamily="Inter, system-ui, sans-serif" x={X(t * escala)} y={H - pb + 18} fontSize="11" fill="#5d6b78" textAnchor={t === -1 ? 'start' : t === 1 ? 'end' : 'middle'}>{rot(t * escala)}</SvgText>}
            </React.Fragment>
          ))}
          {v !== 0 ? <Path d={`M${X(0)} ${Y(0)} L${X(v)} ${Y(iv)} L${X(v)} ${Y(0)} Z`} fill={v < 0 ? 'url(#gNeg)' : 'url(#gPos)'} /> : null}
          <Line x1={X(-escala)} y1={Y(-yMax)} x2={X(escala)} y2={Y(yMax)} stroke={c.navy} strokeWidth={3} strokeLinecap="round" />
          <Line x1={X(v)} x2={X(v)} y1={Y(iv)} y2={Y(0)} stroke={cor} strokeWidth={1.5} strokeDasharray="4 4" />
          <Line x1={pl} x2={X(v)} y1={Y(iv)} y2={Y(iv)} stroke={cor} strokeWidth={1.5} strokeDasharray="4 4" />
          <Circle cx={X(v)} cy={Y(iv)} r={14} fill={cor} opacity={0.18} />
          <Circle cx={X(v)} cy={Y(iv)} r={8} fill="#fff" stroke={cor} strokeWidth={3.5} />
          <Rect x={bolha.bx} y={bolha.by} width={bolha.bw} height={bolha.bh} rx={8} fill="#14212e" opacity={0.92} />
          <SvgText fontFamily="Inter, system-ui, sans-serif" x={bolha.bx + 10} y={bolha.by + 18} fontSize="12" fill="#c9d6e3">{bolha.t1}</SvgText>
          <SvgText fontFamily="Inter, system-ui, sans-serif" x={bolha.bx + 10} y={bolha.by + 35} fontSize="13" fontWeight="700" fill="#fff">{bolha.t2}</SvgText>
          <SvgText fontFamily="Inter, system-ui, sans-serif" x={X(0) + 8} y={pt + 14} fontSize="11.5" fill={VERDE} fontWeight="600">{narrow ? 'aumento → ganho' : 'aumento de receita → ganho'}</SvgText>
          <SvgText fontFamily="Inter, system-ui, sans-serif" x={X(0) - 8} y={H - pb - 8} fontSize="11.5" fill={VERM} textAnchor="end" fontWeight="600">{narrow ? 'redução → perda' : 'redução de receita → perda'}</SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

function Percentual({ pct, cfg, podeAlterar, salvar, narrow }: { narrow: boolean; pct: number; cfg: ReturnType<typeof useConfigSens>['cfg']; podeAlterar: boolean; salvar: (p: number) => Promise<void> }) {
  const [raw, setRaw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; m: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const novo = parseNum(raw);
  const valido = novo != null && novo > 0 && novo < 100;
  return (
    <Card style={{ padding: 18, gap: 10, ...(narrow ? {} : { flex: 2 }) }}>
      <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>Percentual da Parcela B</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ fontFamily: font, fontSize: 34, fontWeight: '800', color: c.navy }}>{nfp(pct)}%</Text>
        <Text style={[st.muted, { fontSize: 13 }]}>da receita</Text>
      </View>
      <Text style={[st.muted, { fontSize: 13 }]}>{cfg.updatedBy ? `Definido por ${cfg.updatedBy.name || '–'} ${quando(cfg.updatedAt)}.` : 'Valor padrão.'} Vale para todos os usuários.</Text>
      {podeAlterar ? (
        <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: c.line }}>
          <Text style={st.lbl}>Alterar percentual (aprovador e master)</Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 10, width: 130, backgroundColor: '#fff' }}>
              <TextInput value={raw} onChangeText={t => { setRaw(t); setMsg(null); }} placeholder={nfp(pct)} placeholderTextColor="#98a3ad" inputMode="decimal" keyboardType="decimal-pad" accessibilityLabel="Novo percentual da Parcela B"
                style={[{ width: 90, minWidth: 0, fontFamily: font, fontSize: 16, paddingVertical: 9, textAlign: 'right' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]} />
              <Text style={{ fontFamily: font, fontSize: 16, color: c.mute, marginLeft: 4 }}>%</Text>
            </View>
            <Btn kind="pri" label={ocupado ? 'Salvando…' : 'Salvar'} disabled={!valido || ocupado || novo === pct} onPress={async () => {
              setOcupado(true);
              try { await salvar(Math.round((novo as number) * 100) / 100); setRaw(''); setMsg({ ok: true, m: 'Percentual salvo para todos os usuários.' }); }
              catch { setMsg({ ok: false, m: 'Não foi possível salvar. Verifique sua conexão e permissão.' }); }
              setOcupado(false);
            }} />
          </View>
          {raw && !valido ? <Text style={{ fontFamily: font, fontSize: 13, color: c.neg }}>Use um número entre 0 e 100.</Text> : null}
          {msg ? <Text style={{ fontFamily: font, fontSize: 13, color: msg.ok ? c.pos : c.neg }}>{msg.m}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}
