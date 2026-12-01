// Aba Histórico: envios salvos, agrupados por mês, com evolução do desvio.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { router } from 'expo-router';
import { Envio, useApp } from '@/lib/store';
import { MF, cleanState, fmtD, mm, nf, pc, pcs, sg } from '@/lib/model';
import { chEvo } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Center, Sheet, Spinner, c, font, st, tone } from '@/components/ui';
import { ListaRascunhos } from '@/components/Rascunhos';

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pDate = (d: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const isoWeek = (dt: Date) => { const d = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())); const n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((+d - +y0) / 864e5 + 1) / 7); };
const days = (a: string, b: string) => { const x = pDate(a), y = pDate(b); return x && y ? Math.round((+x - +y) / 864e5) : 0; };

const Stat = ({ l, v, s }: { l: string; v: string; s?: string }) => (
  <View style={{ flexBasis: 150, flexGrow: 1, padding: 16, borderRightWidth: 1, borderColor: c.line }}>
    <Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text>
    <Text style={{ fontFamily: font, fontSize: 24, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }}>{v}</Text>
    {s ? <Text style={[st.muted, { fontSize: 12.5 }]}>{s}</Text> : null}
  </View>
);

export default function Historico() {
  const { history, histState, deleteEnvio, setSnap, replace, rascunhos } = useApp();
  const nRasc = rascunhos.filter(r => r.status === 'aberto').length;
  const [aba, setAba] = useState<'rascunhos' | 'enviados' | null>(null);
  const vista = aba ?? (nRasc ? 'rascunhos' : 'enviados');
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const [yr, setYr] = useState('todos');
  const [load, setLoad] = useState<Envio | null>(null);
  const [armed, setArmed] = useState('');
  const [evoW, setEvoW] = useState(0);
  const narrow = width < 700;

  const items = useMemo(() => [...history].sort((x, y) => (y.dataReport + y.savedAt).localeCompare(x.dataReport + x.savedAt)), [history]);
  const years = [...new Set(items.map(i => i.dataReport.slice(0, 4)).filter(Boolean))].sort().reverse();
  const ql = q.toLowerCase();
  const list = items.filter(i => (yr === 'todos' || i.dataReport.startsWith(yr)) && (!ql || `${i.note} ${fmtD(i.dataReport)} ${MF[i.ref - 1] || ''} ${i.by.name}`.toLowerCase().includes(ql)));
  const asc = [...list].reverse(), last = list[0];
  const gaps: number[] = [];
  for (let i = 1; i < asc.length; i++) { const d = days(asc[i].dataReport, asc[i - 1].dataReport); if (d > 0) gaps.push(d); }
  const avg = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const ago = last ? days(new Date().toISOString().slice(0, 10), last.dataReport) : null;

  if (histState === 'loading') return <Center><Spinner /><Text style={st.muted}>Carregando histórico…</Text></Center>;

  const open = (e: Envio) => { setSnap(e); router.push('/'); };
  const del = async (e: Envio) => { if (armed !== e.id) { setArmed(e.id); setTimeout(() => setArmed(a => (a === e.id ? '' : a)), 4000); return; } setArmed(''); await deleteEnvio(e.id).catch(() => {}); };

  let curM = '';
  const rows: React.ReactNode[] = [];
  list.forEach((it, i) => {
    const d = pDate(it.dataReport) || new Date(it.savedAt), mk = `${d.getFullYear()}-${d.getMonth()}`;
    if (mk !== curM) {
      const n = list.filter(x => { const dd = pDate(x.dataReport); return dd && dd.getFullYear() === d.getFullYear() && dd.getMonth() === d.getMonth(); }).length;
      rows.push(
        <View key={'m' + mk} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 26, marginBottom: 4, paddingLeft: 4 }}>
          <Text style={{ fontFamily: font, fontSize: 17, fontWeight: '600', color: c.ink, textTransform: 'capitalize' }}>{MF[d.getMonth()]} {d.getFullYear()}</Text>
          <Text style={st.muted}>{n} {n > 1 ? 'envios' : 'envio'}</Text>
        </View>,
      );
      curM = mk;
    } else {
      const gap = days(list[i - 1].dataReport, it.dataReport);
      if (gap > 10) rows.push(
        <View key={'g' + it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 }}>
          <View style={{ flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.line }} />
          <Text style={[st.muted, { fontSize: 12 }]}>{gap} dias entre envios</Text>
          <View style={{ flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.line }} />
        </View>,
      );
    }
    const k = it.kpi, older = list.slice(i + 1).find(x => x.kpi.desv != null), dd = older && k.desv != null ? k.desv - (older.kpi.desv as number) : null;
    const sv = it.savedAt ? new Date(it.savedAt) : null;
    rows.push(
      <Card key={it.id} style={{ padding: 16, flexDirection: narrow ? 'column' : 'row', gap: 16, alignItems: narrow ? 'stretch' : 'center', marginTop: 10 }}>
        <View style={{ flexDirection: 'row', gap: 16, flex: 1, alignItems: 'center' }}>
          <View style={{ width: narrow ? 64 : 76, alignItems: 'center', borderRightWidth: 1, borderColor: c.line, paddingRight: 12 }}>
            <Text style={{ fontFamily: font, fontSize: narrow ? 24 : 30, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }}>{String(d.getDate()).padStart(2, '0')}</Text>
            <Text style={[st.muted, { fontSize: 12, textTransform: 'capitalize' }]}>{WD[d.getDay()]}</Text>
            <Text numberOfLines={1} style={{ marginTop: 5, fontFamily: font, fontSize: 11, fontWeight: '600', color: c.navy, backgroundColor: '#e8eef4', borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>sem {isoWeek(d)}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={{ fontFamily: font, fontSize: 15.5, fontWeight: '600', color: c.ink }}>Realizado até {MF[it.ref - 1]}/{it.ano}</Text>
              {it.version > 1 ? <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '600', color: c.navy, backgroundColor: '#e8eef4', borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>v{it.version}</Text> : null}
            </View>
            {it.note ? <Text style={st.muted}>{it.note}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 4 }}>
              <Text style={st.muted}>Assertividade <Text style={{ color: c.ink, fontWeight: '600' }}>{k.acc != null ? pc(k.acc) : '–'}</Text></Text>
              <Text style={st.muted}>Desvio no ano <Text style={[{ fontWeight: '600' }, tone(k.desv)]}>{k.desv != null ? mm(k.desv) : '–'}</Text></Text>
              <Text style={st.muted}>Mercado {it.ano} <Text style={{ color: c.ink, fontWeight: '600' }}>{k.merc != null ? nf(k.merc, 0) : '–'}</Text>{k.mercG != null ? ` (${pcs(k.mercG, 2)})` : ''}</Text>
              {dd != null && Math.abs(dd) >= 0.5 ? <Text style={st.muted}>vs envio anterior <Text style={[{ fontWeight: '600' }, tone(dd)]}>{sg(dd)}{nf(Math.abs(dd), 0)} MM</Text></Text> : null}
            </View>
            <Text style={[st.muted, { fontSize: 12, marginTop: 2 }]}>Salvo {sv && !isNaN(+sv) ? `em ${sv.toLocaleDateString('pt-BR')} às ${sv.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}{it.by.name ? ` por ${it.by.name}` : ''}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
          <Btn small kind="pri" label="Abrir" onPress={() => open(it)} />
          <Btn small label="PDF" onPress={() => exportPdf(cleanState(it.state)).catch(() => {})} />
          <Btn small label="Carregar nos dados" onPress={() => setLoad(it)} />
          <Btn small kind={armed === it.id ? 'danger' : 'sec'} label={armed === it.id ? 'Confirmar exclusão' : 'Excluir'} onPress={() => del(it)} />
        </View>
      </Card>,
    );
  });

  const evoPts = asc.filter(i => i.kpi.desv != null).slice(-26).map(i => ({ label: fmtD(i.dataReport).slice(0, 5), v: i.kpi.desv as number }));

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1040 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14, marginBottom: 18 }}>
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text style={[st.h2, { fontSize: 28 }]}>Histórico</Text>
            <Text style={st.muted}>Rascunhos que a equipe está preparando e os reports já enviados.</Text>
          </View>
          {vista === 'enviados' && items.length ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <TextInput value={q} onChangeText={setQ} placeholder="Buscar por data, mês ou observação" placeholderTextColor="#98a3ad" style={[st.inp, { width: narrow ? '100%' : 260 } as any]} />
              {years.length > 1 ? ['todos', ...years].map(y => (
                <Pressable key={y} onPress={() => setYr(y)} style={[{ paddingHorizontal: 12, justifyContent: 'center', minHeight: 42, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, yr === y && { backgroundColor: c.navy, borderColor: c.navy }]}>
                  <Text style={{ fontFamily: font, fontWeight: '600', color: yr === y ? '#fff' : c.ink }}>{y === 'todos' ? 'Todos' : y}</Text>
                </Pressable>
              )) : null}
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: c.surf2, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 3, marginBottom: 16 }}>
          {([['rascunhos', `Rascunhos em andamento (${nRasc})`], ['enviados', `Enviados (${items.length})`]] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setAba(k)} style={[{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 7 }, vista === k && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
              <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: vista === k ? c.ink : c.mute }}>{l}</Text>
            </Pressable>
          ))}
        </View>
        {vista === 'rascunhos' ? <ListaRascunhos narrow={narrow} /> : null}
        {vista === 'enviados' && histState === 'error' ? <Text style={[st.muted, { backgroundColor: '#fbeee2', padding: 12, borderRadius: 10, color: c.ink, marginBottom: 12 }]}>Não foi possível atualizar o histórico agora. Os envios mostrados podem estar desatualizados.</Text> : null}
        {vista !== 'enviados' ? null : !items.length ? (
          <Card style={{ padding: 48, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: font, fontSize: 18, fontWeight: '600', color: c.ink }}>Nenhum envio salvo ainda</Text>
            <Text style={[st.muted, { textAlign: 'center', maxWidth: 460 }]}>Quando um report for enviado, use “Salvar no histórico” na aba Relatório. Cada envio fica aqui com a data, os indicadores e o relatório completo.</Text>
          </Card>
        ) : (
          <>
            <Card style={{ overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderBottomWidth: evoPts.length > 1 ? 1 : 0, borderColor: c.line }}>
                <Stat l={`Envios${yr !== 'todos' ? ' em ' + yr : ''}`} v={String(list.length)} />
                <Stat l="Último envio" v={last ? fmtD(last.dataReport).slice(0, 5) : '–'} s={ago == null ? '' : ago <= 0 ? 'hoje' : ago === 1 ? 'há 1 dia' : `há ${ago} dias`} />
                <Stat l="Intervalo médio" v={avg == null ? '–' : `${avg} dias`} />
                <Stat l="Assertividade no último" v={last && last.kpi.acc != null ? pc(last.kpi.acc) : '–'} />
              </View>
              {evoPts.length > 1 ? (
                <View style={{ padding: 16, paddingBottom: 8 }} onLayout={e => setEvoW(e.nativeEvent.layout.width - 32)}>
                  <Text style={[st.muted, { fontSize: 13, fontWeight: '600' }]}>Desvio projetado da receita no ano, a cada envio (R$ MM)</Text>
                  {evoW > 0 ? <SvgXml xml={chEvo(evoPts, evoW, 190, { ink: c.navy, mute: c.mute, line: c.line, pos: c.pos, neg: c.neg, surf: c.surf })} width={evoW} height={190} /> : <View style={{ height: 190 }} />}
                </View>
              ) : null}
            </Card>
            {rows}
            {!list.length ? <Card style={{ padding: 32, alignItems: 'center', marginTop: 16 }}><Text style={st.muted}>Nenhum envio encontrado para essa busca.</Text></Card> : null}
          </>
        )}
      </View>
      <Sheet open={!!load} onClose={() => setLoad(null)} title="Carregar este envio nos dados?">
        <Text style={st.muted}>Seus dados atuais na aba Dados serão substituídos pelos do envio de {fmtD(load?.dataReport)}{load && load.version > 1 ? ` (v${load.version})` : ''}. O histórico não muda.</Text>
        {load?.noImgs ? <Text style={[st.muted, { color: c.ink }]}>Este envio foi salvo sem os mapas de anomalia.</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={() => setLoad(null)} />
          <Btn label="Substituir dados" kind="pri" onPress={() => { if (load) replace(cleanState(load.state)); setLoad(null); setSnap(null); router.push('/dados'); }} />
        </View>
      </Sheet>
    </ScrollView>
  );
}
