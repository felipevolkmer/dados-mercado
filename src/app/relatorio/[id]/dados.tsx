// Aba Dados: entrada dos números em etapas, com o gráfico de cada seção ao vivo.
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useApp, setPath } from '@/lib/store';
import { MF, MS, N, ReportState, SecId, calc, missing, nf, parseNum, pcs, sg, yy } from '@/lib/model';
import { chClima, chDev, chInd, chMerc } from '@/lib/charts';
import { Btn, Card, Chart, Field, NumCell, c, font, st, tone } from '@/components/ui';

const SECS: { id: SecId; t: string }[] = [
  { id: 'parametros', t: 'Parâmetros' }, { id: 'mercado', t: 'Mercado faturado' }, { id: 'receita', t: 'Receita tarifária' },
  { id: 'clima', t: 'Clima' }, { id: 'industria', t: 'Produção industrial' }, { id: 'anomalia', t: 'Anomalia climática' }, { id: 'textos', t: 'Fechamento' },
];

export default function Dados() {
  const { S, update } = useApp();
  const params = useLocalSearchParams<{ s?: string; id: string }>();
  const idxOf = (s?: string) => Math.max(0, SECS.findIndex(x => x.id === s));
  const [cur, setCur] = useState(() => idxOf(params.s));
  const [lastParam, setLastParam] = useState(params.s);
  if (params.s !== lastParam) { setLastParam(params.s); if (params.s) setCur(idxOf(params.s)); }
  const { width } = useWindowDimensions();
  const wide = width >= 860;
  const m = missing(S);
  const sec = SECS[cur];
  const set = (p: string, v: unknown) => update(d => setPath(d, p, v));

  /** Cola uma grade do Excel a partir da célula (r0, c0), usando colPaths[c][r]. */
  const paste = (cols: string[][], r0: number, c0: number, disabled?: (r: number, c: number) => boolean) => (rows: string[][]) =>
    update(d => rows.forEach((row, i) => row.forEach((cell, j) => { const p = cols[c0 + j]?.[r0 + i]; if (p && !disabled?.(r0 + i, c0 + j)) setPath(d, p, parseNum(cell)); })));

  return (
    <ScrollView contentContainerStyle={{ padding: wide ? 28 : 14, paddingBottom: 64, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 1240, flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 14 }}>
        <ScrollView horizontal={!wide} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: wide ? 'column' : 'row', gap: 2, width: wide ? 230 : undefined }} showsHorizontalScrollIndicator={false}>
          {SECS.map((s, i) => {
            const on = i === cur, miss = m[s.id];
            return (
              <Pressable key={s.id} onPress={() => { setCur(i); router.setParams({ s: s.id }); }} style={({ hovered }: any) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9, minHeight: 44 }, hovered && { backgroundColor: c.surf2 }, on && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
                <View style={[{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line, backgroundColor: c.surf2 }, on && { backgroundColor: c.navy, borderColor: c.navy }]}>
                  <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '700', color: on ? '#fff' : c.ink }}>{i + 1}</Text>
                </View>
                <Text style={{ fontFamily: font, fontWeight: on ? '600' : '500', color: on ? c.ink : c.mute }}>{s.t}</Text>
                {wide ? <View style={{ marginLeft: 'auto', width: 8, height: 8, borderRadius: 4, backgroundColor: miss > 0 ? c.acc : miss < 0 ? 'transparent' : c.pos }} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flex: 1, gap: 18 }}>
          <Text style={st.h2}>{sec.t}</Text>
          {sec.id === 'parametros' && <Parametros S={S} set={set} />}
          {sec.id === 'mercado' && (
            <>
              <Text style={st.muted}>Faturamento de energia ({S.cfg.un}) em cada cenário. O crescimento é calculado ano contra ano. Na web, dá para colar uma linha inteira do Excel.</Text>
              <Preview title={`Faturamento de Energia (${S.cfg.un}) - Evolução`} xml={chMerc(S)} />
              <Card style={{ padding: 16 }}><Mercado S={S} set={set} paste={paste} /></Card>
            </>
          )}
          {sec.id === 'receita' && (
            <>
              <Text style={st.muted}>Valores em R$ milhões. Até {MF[S.cfg.ref - 1]} entra o realizado; {S.cfg.ref < 12 ? `de ${MF[S.cfg.ref]} em diante, a projeção do cenário atual` : 'o ano está todo realizado'}. Na web, cole uma coluna inteira do Excel em qualquer célula.</Text>
              <Preview title="Receita tarifária | Desvio do orçamento" sub="Realizado menos orçamento • R$ MM" xml={chDev(S)} />
              <Card style={{ padding: 16 }}><Receita S={S} set={set} paste={paste} /></Card>
            </>
          )}
          {sec.id === 'clima' && (
            <>
              <Text style={st.muted}>Sensação térmica média mensal em Santa Catarina (°C) e a posição de cada mês no ranking do histórico (1 = mais quente).</Text>
              <Preview title="Sensação Térmica Média" xml={chClima(S)} />
              <Card style={{ padding: 16, gap: 14 }}><Clima S={S} set={set} paste={paste} /></Card>
            </>
          )}
          {sec.id === 'industria' && (
            <>
              <Text style={st.muted}>Variação da produção industrial (%), Santa Catarina contra Brasil. O texto compara automaticamente o dado interanual.</Text>
              <Preview title="Produção industrial – SC x Brasil" xml={chInd(S)} />
              <Card style={{ padding: 16, gap: 14 }}><Industria S={S} set={set} paste={paste} /></Card>
            </>
          )}
          {sec.id === 'anomalia' && <Anomalia S={S} set={set} />}
          {sec.id === 'textos' && (
            <Card style={{ padding: 16, gap: 14 }}>
              <Text style={st.muted}>Marcadores substituídos automaticamente: {'{carga}'}, {'{cenario}'}, {'{ano}'}, {'{ano1}'}, {'{proxmes}'}.</Text>
              <Field label="Carga diária disponível até (AAAA-MM-DD)" value={S.txt.carga} onChange={v => set('txt.carga', v)} />
              <Field label="Parágrafo final" value={S.txt.fech} onChange={v => set('txt.fech', v)} multiline />
            </Card>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            {cur > 0 ? <Btn label={`← ${SECS[cur - 1].t}`} onPress={() => setCur(cur - 1)} /> : <View />}
            {cur < SECS.length - 1 ? <Btn label={`${SECS[cur + 1].t} →`} onPress={() => setCur(cur + 1)} /> : <Btn label="Ver relatório →" kind="pri" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: params.id } })} />}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

type SetFn = (p: string, v: unknown) => void;
type PasteFn = (cols: string[][], r0: number, c0: number, disabled?: (r: number, c: number) => boolean) => (rows: string[][]) => void;

function Preview({ title, sub, xml }: { title: string; sub?: string; xml: string }) {
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 16 }}>
      <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: '#17324d' }}>{title}</Text>
      {sub ? <Text style={[st.muted, { fontSize: 12.5, marginBottom: 6 }]}>{sub}</Text> : null}
      <Chart xml={xml} />
    </View>
  );
}

const Th = ({ children, w, left }: { children: React.ReactNode; w: number; left?: boolean }) => (
  <Text style={{ width: w, fontFamily: font, fontSize: 12, fontWeight: '600', color: c.mute, textAlign: left ? 'left' : 'right', paddingHorizontal: 4 }}>{children}</Text>
);
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, borderBottomWidth: 1, borderColor: '#eef1f4' }}>{children}</View>;
const Out = ({ v, w = 70, children }: { v?: number | null; w?: number; children: React.ReactNode }) => <Text style={[{ width: w, textAlign: 'right', fontFamily: font, fontSize: 14, fontVariant: ['tabular-nums'], color: c.ink }, tone(v)]}>{children}</Text>;

function Parametros({ S, set }: { S: ReportState; set: SetFn }) {
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <Text style={st.muted}>Período de referência, fontes e identificação do report. Definem até que mês a receita conta como realizada.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Field label="Título do report" value={S.cfg.titulo} onChange={v => set('cfg.titulo', v)} />
        <Field label="Ano de referência" value={String(S.cfg.ano)} inputMode="numeric" onChange={v => { const n = parseInt(v, 10); if (n > 1999 && n < 2100) set('cfg.ano', n); }} />
        <Field label="Data do report (AAAA-MM-DD)" value={S.cfg.data} onChange={v => set('cfg.data', v)} />
        <Field label="Orçamento aprovado em" value={S.cfg.orcEm} onChange={v => set('cfg.orcEm', v)} />
        <Field label="Unidade do mercado" value={S.cfg.un} onChange={v => set('cfg.un', v)} />
        <Field label="Fonte das variáveis econômicas" value={S.cfg.fEcon} onChange={v => set('cfg.fEcon', v)} />
        <Field label="Fonte das variáveis climáticas" value={S.cfg.fClima} onChange={v => set('cfg.fClima', v)} />
        <Field label="Classificação" value={S.cfg.classif} onChange={v => set('cfg.classif', v)} />
      </View>
      <Text style={st.lbl}>Realizado até</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {MS.map((m, i) => (
          <Pressable key={m} onPress={() => set('cfg.ref', i + 1)} style={[{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, S.cfg.ref === i + 1 && { backgroundColor: c.navy, borderColor: c.navy }]}>
            <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: S.cfg.ref === i + 1 ? '#fff' : c.ink }}>{m}/{yy(S.cfg.ano)}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function Mercado({ S, set, paste }: { S: ReportState; set: SetFn; paste: PasteFn }) {
  const K = calc(S), Y = S.cfg.ano;
  const cols = [0, 1, 2].map(j => [0, 1, 2].map(k => `merc.${k}.v.${j}`));
  return (
    <ScrollView horizontal>
      <View>
        <Row><Th w={210} left>Cenário</Th><Th w={130} left>Realizado até</Th><Th w={96}>{Y - 1}</Th><Th w={96}>{Y}</Th><Th w={96}>{Y + 1}</Th><Th w={70}>Δ {Y}</Th><Th w={70}>Δ {Y + 1}</Th></Row>
        {S.merc.map((cn, k) => (
          <Row key={k}>
            <View style={{ width: 210 }}><TextCell value={cn.nome} onChange={v => set(`merc.${k}.nome`, v)} /></View>
            <View style={{ width: 130 }}><TextCell value={cn.ate} placeholder={k ? 'ex.: outubro/26' : '—'} onChange={v => set(`merc.${k}.ate`, v)} /></View>
            {[0, 1, 2].map(j => <NumCell key={j} width={96} d={0} value={cn.v[j]} label={`${cn.nome} ${Y - 1 + j}`} onChange={v => set(`merc.${k}.v.${j}`, v)} onPasteGrid={paste(cols, k, j)} />)}
            {[1, 2].map(j => <Out key={j} v={K.g[k][j]}>{K.g[k][j] == null ? '–' : pcs(K.g[k][j] as number, 2)}</Out>)}
          </Row>
        ))}
      </View>
    </ScrollView>
  );
}

function Receita({ S, set, paste }: { S: ReportState; set: SetFn; paste: PasteFn }) {
  const K = calc(S), r = S.cfg.ref, Y = S.cfg.ano;
  const cols = ['orc', 'real', 'proj'].map(k => MS.map((_, i) => `rec.${k}.${i}`));
  const off = (i: number, col: number) => (col === 1 && i >= r) || (col === 2 && i < r);
  return (
    <ScrollView horizontal>
      <View>
        <Row><Th w={80} left>Mês</Th><Th w={100}>Orçamento</Th><Th w={100}>Realizado</Th><Th w={100}>Projeção</Th><Th w={70}>Desvio</Th><Th w={64}>%</Th></Row>
        {MS.map((m, i) => (
          <Row key={m}>
            <Text style={{ width: 80, fontFamily: font, fontSize: 14, color: c.ink }}>{m}/{yy(Y)}{i >= r ? <Text style={{ fontSize: 10.5, color: c.navy, fontWeight: '600' }}>  proj.</Text> : null}</Text>
            {(['orc', 'real', 'proj'] as const).map((k, col) => (
              <NumCell key={k} width={100} value={S.rec[k][i]} disabled={off(i, col)} label={`${k} ${m}`} onChange={v => set(`rec.${k}.${i}`, v)} onPasteGrid={paste(cols, i, col, (rr, cc) => off(rr, cc))} />
            ))}
            <Out v={K.dev[i]}>{K.dev[i] == null ? '' : sg(K.dev[i] as number) + nf(Math.abs(K.dev[i] as number), 1)}</Out>
            <Out w={64} v={K.dev[i]}>{K.dev[i] == null || !S.rec.orc[i] ? '' : pcs((K.dev[i] as number) / (S.rec.orc[i] as number))}</Out>
          </Row>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: c.line }}>
          <Text style={{ width: 80, fontFamily: font, fontWeight: '700' }}>Ano</Text>
          <Out w={100}>{nf(K.totOrc, 1)}</Out>
          <Text style={{ width: 206, textAlign: 'right', fontFamily: font, fontWeight: '700' }}>{nf(K.totProj, 1)} <Text style={{ fontSize: 11, color: c.mute }}>real + proj.</Text></Text>
          <Out v={K.desv}>{sg(K.desv) + nf(Math.abs(K.desv), 1)}</Out>
          <Out w={64} v={K.desv}>{pcs(K.desvPct)}</Out>
        </View>
      </View>
    </ScrollView>
  );
}

function Clima({ S, set, paste }: { S: ReportState; set: SetFn; paste: PasteFn }) {
  const Y = S.cfg.ano, keys = [['hist', 1], ['ant', 1], ['antR', 0], ['atu', 1], ['atuR', 0]] as const;
  const cols = keys.map(([k]) => MS.map((_, i) => `clima.${k}.${i}`));
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Field label="Anos no histórico" value={String(S.clima.n)} inputMode="numeric" onChange={v => set('clima.n', parseInt(v, 10) || 0)} />
        <Field label="Início do histórico" value={String(S.clima.ini)} inputMode="numeric" onChange={v => set('clima.ini', parseInt(v, 10) || 0)} />
      </View>
      <ScrollView horizontal>
        <View>
          <Row><Th w={50} left>Mês</Th><Th w={84}>Histórico</Th><Th w={84}>{Y - 1}</Th><Th w={64}>Rank</Th><Th w={84}>{Y}</Th><Th w={64}>Rank</Th></Row>
          {MS.map((m, i) => (
            <Row key={m}>
              <Text style={{ width: 50, fontFamily: font, fontSize: 14 }}>{m}</Text>
              {keys.map(([k, d], col) => <NumCell key={k} width={d ? 84 : 64} d={d} value={(S.clima as any)[k][i] as N} label={`${k} ${m}`} onChange={v => set(`clima.${k}.${i}`, v)} onPasteGrid={paste(cols, i, col)} />)}
            </Row>
          ))}
        </View>
      </ScrollView>
    </>
  );
}

function Industria({ S, set, paste }: { S: ReportState; set: SetFn; paste: PasteFn }) {
  const names = ['Mensal*', 'Interanual (YoY)', 'Acumulado no ano', 'Acumulado 12 meses'];
  const cols = ['sc', 'br'].map(k => names.map((_, i) => `ind.${k}.${i}`));
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Field label="Mês de referência" value={S.ind.mes} onChange={v => set('ind.mes', v)} />
        <Field label="Link da fonte (rodapé)" value={S.ind.link} onChange={v => set('ind.link', v)} autoCapitalize="none" />
      </View>
      <ScrollView horizontal>
        <View>
          <Row><Th w={170} left>Indicador</Th><Th w={110}>Santa Catarina</Th><Th w={110}>Brasil</Th></Row>
          {names.map((n, i) => (
            <Row key={n}>
              <Text style={{ width: 170, fontFamily: font, fontSize: 14 }}>{n}</Text>
              {(['sc', 'br'] as const).map((k, col) => <NumCell key={k} width={110} value={S.ind[k][i]} label={`${k} ${n}`} onChange={v => set(`ind.${k}.${i}`, v)} onPasteGrid={paste(cols, i, col)} />)}
            </Row>
          ))}
        </View>
      </ScrollView>
      <Field label="Contexto econômico (entra depois de “Além disso,”)" value={S.ind.ctx} onChange={v => set('ind.ctx', v)} multiline />
    </>
  );
}

function Anomalia({ S, set }: { S: ReportState; set: SetFn }) {
  const [err, setErr] = useState('');
  const pick = async (k: number) => {
    setErr('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const src = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : a.uri.startsWith('data:image/') ? a.uri : '';
    if (!src) { setErr('Não foi possível ler a imagem.'); return; }
    if (src.length > 350_000) { setErr('Imagem muito grande. Use um recorte menor (até ~250 KB).'); return; }
    set(`anom.imgs.${k}.src`, src);
  };
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <Text style={st.muted}>Mapas de previsão da {S.cfg.fClima} para os próximos meses e a premissa climática usada na revisão do ano seguinte.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Field label="Título da figura" value={S.anom.titulo} onChange={v => set('anom.titulo', v)} />
        <Field label="Legenda / fonte" value={S.anom.fonte} onChange={v => set('anom.fonte', v)} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {S.anom.imgs.map((im, k) => (
          <View key={k} style={{ flexBasis: 180, flexGrow: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, borderRadius: 10, padding: 10, gap: 8 }}>
            <TextCell value={im.l} onChange={v => set(`anom.imgs.${k}.l`, v)} />
            <View style={{ aspectRatio: 4 / 3, backgroundColor: c.surf2, borderRadius: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {im.src ? <Image source={{ uri: im.src }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <Text style={st.muted}>Sem imagem</Text>}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Btn small label="Enviar" style={{ flex: 1 }} onPress={() => pick(k)} />
              {im.src ? <Btn small label="Remover" style={{ flex: 1 }} onPress={() => set(`anom.imgs.${k}.src`, '')} /> : null}
            </View>
          </View>
        ))}
      </View>
      {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      <Field label="Premissa incorporada na revisão (entra depois de “incorporando”)" value={S.anom.premissa} onChange={v => set('anom.premissa', v)} multiline />
    </Card>
  );
}

/** Campo de texto na altura das células numéricas (36 px). */
function TextCell({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#98a3ad" style={[st.inp, { minHeight: 36, height: 36, paddingVertical: 0, fontSize: 14 }]} />;
}

