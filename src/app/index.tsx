// Aba Relatório: o relatório final, com resumo ao lado e ações de PDF e histórico.
import React, { useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/lib/store';
import { MF, MS, PKey, ReportState, calc, cleanState, fmtD, missing, mm, nf, paragraphs, pc, pcs, sg } from '@/lib/model';
import { chClima, chDev, chInd, chMerc, chRec } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Chart, Field, Pill, Sheet, c, font, st, tone } from '@/components/ui';
import { RascunhoBar, SalvarRascunhoSheet } from '@/components/Rascunhos';

const SEC_NAMES: Record<string, string> = { mercado: 'Mercado faturado', receita: 'Receita tarifária', clima: 'Clima', industria: 'Produção industrial' };

export default function Relatorio() {
  const { S: draft, update, snap, setSnap, saveEnvio, history, atual } = useApp();
  const { width } = useWindowDimensions();
  const wide = width >= 1060;
  const S = useMemo(() => (snap ? cleanState(snap.state) : draft), [snap, draft]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [rascOpen, setRascOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const pdf = async () => { try { await exportPdf(S); } catch (e: any) { flash(e?.message || 'Não foi possível gerar o PDF.'); } };

  return (
    <ScrollView contentContainerStyle={{ padding: wide ? 28 : 14, paddingBottom: 64, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1180, gap: 16 }}>
        {snap ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: '#fbeee2', borderColor: '#efc79f', borderWidth: 1, borderRadius: 12, padding: 12 }}>
            <Text style={[st.p, { fontSize: 14 }]}><Text style={{ fontWeight: '700' }}>Envio salvo em {fmtD(snap.dataReport)}{snap.version > 1 ? ` · v${snap.version}` : ''}</Text> · somente leitura</Text>
            <Btn label="Voltar ao rascunho atual" kind="pri" small onPress={() => setSnap(null)} />
          </View>
        ) : null}
        {!snap ? <RascunhoBar /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
          {!snap ? <Btn label="Restaurar textos automáticos" kind="ghost" small onPress={() => update(d => { d.edits = {}; })} /> : null}
          <Btn label="Baixar PDF" onPress={pdf} />
          {!snap ? <Btn label="Salvar rascunho" onPress={() => setRascOpen(true)} /> : null}
          {!snap ? <Btn label="Salvar no histórico" kind="pri" onPress={() => setSaveOpen(true)} /> : null}
        </View>
        {msg ? <Text style={[st.muted, { textAlign: 'right' }]}>{msg}</Text> : null}
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
            <Paper S={S} editable={!snap} onEdit={(k, v) => update(d => { d.edits[k] = v; })} />
          </View>
          <View style={{ width: wide ? 300 : '100%', gap: 12 }}>
            <Resumo S={S} />
            {!snap ? <Pendencias S={S} /> : null}
          </View>
        </View>
      </View>
      <SalvarRascunhoSheet open={rascOpen} onClose={() => setRascOpen(false)} onSalvo={flash} />
      <SaveSheet atual={atual?.titulo} open={saveOpen} onClose={() => setSaveOpen(false)} S={draft} history={history} onSave={async note => { await saveEnvio(note); setSaveOpen(false); flash('Report salvo no histórico.'); }} />
    </ScrollView>
  );
}

function Paper({ S, editable, onEdit }: { S: ReportState; editable: boolean; onEdit: (k: PKey, v: string) => void }) {
  const P = paragraphs(S), Y = S.cfg.ano, r = S.cfg.ref, per = `Janeiro a ${MF[r - 1]} de ${Y}`;
  const para = (k: PKey) => <Para key={k} text={S.edits[k] ?? P[k]} edited={S.edits[k] != null} editable={editable} onSave={v => onEdit(k, v)} />;
  const imgs = S.anom.imgs.filter(i => i.src);
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 4, ...({ boxShadow: '0 1px 2px rgba(16,32,48,.08), 0 10px 30px rgba(16,32,48,.10)' } as any), elevation: 3 }}>
      <View style={{ paddingVertical: 48, paddingHorizontal: 28, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
        <Text style={{ fontFamily: font, fontSize: 20, fontWeight: '700', textAlign: 'center', color: c.ink, marginBottom: 20 }}>{S.cfg.titulo}</Text>
        {para('p1')}
        <Fig title={`Faturamento de Energia (${S.cfg.un}) - Evolução`} xml={chMerc(S)} />
        {para('p2')}{para('p3')}
        <Fig title="RECEITA TARIFÁRIA | ORÇAMENTO X REALIZADO" cap={`${per} • valores em bilhões`} legend={[['#24476b', 'Orçamento'], ['#e58a35', 'Realizado']]} xml={chRec(S)} />
        <Fig title="RECEITA TARIFÁRIA | DESVIO DO ORÇAMENTO" cap={`Realizado menos orçamento • ${per} • R$ MM`} legend={[['#169c89', 'Acima do orçamento'], ['#d65a5a', 'Abaixo do orçamento']]} xml={chDev(S)} />
        {para('p4')}
        <Fig title="Sensação Térmica Média" legend={[['dash', 'Histórico'], ['#1f3f99', String(Y - 1)], ['#e02424', String(Y)]]} xml={chClima(S)} src={`Ranking: posição de cada mês entre os ${S.clima.n} anos do histórico (${S.clima.ini}-${Y}), da maior para a menor sensação térmica.`} />
        {para('p5')}
        {imgs.length ? (
          <View style={{ marginVertical: 14 }}>
            <Text style={[figT, { textAlign: 'center' }]}>{S.anom.titulo}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {imgs.map((im, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                  <Text style={{ fontFamily: font, fontSize: 12, fontWeight: '700' }}>{im.l}</Text>
                  <Image source={{ uri: im.src }} style={{ width: '100%', aspectRatio: 0.8, borderWidth: 1, borderColor: '#ddd' }} resizeMode="contain" />
                </View>
              ))}
            </View>
            <Text style={srcT}>{S.anom.fonte}</Text>
          </View>
        ) : null}
        {para('p6')}
        <Fig title={`Produção industrial – Santa Catarina x Brasil | ${S.ind.mes}`} legend={[['#1f77b4', 'Santa Catarina'], ['#f28c28', 'Brasil']]} xml={chInd(S)} src="* Mensal: variação contra o mês anterior, com ajuste sazonal." />
        {para('p7')}{para('p8')}
        <View style={{ borderTopWidth: 1, borderColor: '#aab', width: 180, marginTop: 24, marginBottom: 6 }} />
        <Text style={srcT}>¹ As variáveis econômicas são obtidas por meio da empresa {S.cfg.fEcon} e as variáveis climáticas por meio da {S.cfg.fClima}.</Text>
        {/^https:\/\//.test(S.ind.link) ? <Text style={[srcT, { color: '#1a4fa0' }]} onPress={() => Linking.openURL(S.ind.link)}>² {S.ind.link}</Text> : null}
        <Text style={[srcT, { textAlign: 'center', marginTop: 24 }]}>Classificação: {S.cfg.classif}</Text>
      </View>
    </View>
  );
}
const figT = { fontFamily: font, fontSize: 14, fontWeight: '700' as const, color: '#17324d' };
const srcT = { fontFamily: font, fontSize: 11.5, color: '#5d6b78', marginTop: 4, lineHeight: 16 };

function Fig({ title, cap, legend, xml, src }: { title: string; cap?: string; legend?: [string, string][]; xml: string; src?: string }) {
  return (
    <View style={{ marginTop: 14, marginBottom: 18 }}>
      <Text style={figT}>{title}</Text>
      {cap ? <Text style={{ fontFamily: font, fontSize: 12, color: '#6b7785' }}>{cap}</Text> : null}
      {legend ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginVertical: 4 }}>
          {legend.map(([col, l]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {col === 'dash' ? <View style={{ width: 18, borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#999' }} /> : <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: col }} />}
              <Text style={{ fontFamily: font, fontSize: 12, color: '#333' }}>{l}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Chart xml={xml} />
      {src ? <Text style={srcT}>{src}</Text> : null}
    </View>
  );
}

function Para({ text, edited, editable, onSave }: { text: string; edited: boolean; editable: boolean; onSave: (v: string) => void }) {
  const [edit, setEdit] = useState<string | null>(null);
  const base = { fontFamily: font, fontSize: 14.5, lineHeight: 24, color: '#1c2530', textAlign: 'justify' as const };
  if (edit != null)
    return (
      <TextInput multiline autoFocus value={edit} onChangeText={setEdit} onBlur={() => { if (edit !== text) onSave(edit); setEdit(null); }}
        style={[base, { borderWidth: 2, borderColor: '#9cc3ea', borderRadius: 4, padding: 6, marginBottom: 12, minHeight: 120, textAlign: 'left' }]} />
    );
  return (
    <Pressable disabled={!editable} onPress={() => setEdit(text)} style={({ hovered }: any) => [{ marginBottom: 12, borderRadius: 3 }, hovered && editable && { backgroundColor: '#f4f8fc' }, edited && { borderLeftWidth: 3, borderColor: c.acc, paddingLeft: 8 }]}>
      <Text style={base}>{text}</Text>
    </Pressable>
  );
}

const KpiRow = ({ l, v, vt, d }: { l: string; v: string; vt?: number | null; d?: React.ReactNode }) => (
  <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderColor: c.line, flexGrow: 1, flexBasis: 170 }}>
    <Text style={st.muted}>{l}</Text>
    <Text style={[{ fontFamily: font, fontSize: 25, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }, tone(vt)]}>{v}</Text>
    {d ? <View style={{ marginTop: 3 }}>{d}</View> : null}
  </View>
);

function Resumo({ S }: { S: ReportState }) {
  const K = calc(S), Y = S.cfg.ano, r = S.cfg.ref, c2 = S.merc[2];
  return (
    <Card style={{ overflow: 'hidden' }}>
      <Text style={[st.muted, { padding: 16, paddingBottom: 8, fontWeight: '600', fontSize: 13 }]}>Resumo do mês</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <KpiRow l={`Assertividade da receita ${Y}`} v={pc(K.acc)} d={<Text style={[st.muted, { fontSize: 12.5 }]}>sobre R$ {nf(K.totOrc / 1000, 3)} bi orçados</Text>} />
        <KpiRow l="Desvio projetado no ano" v={mm(K.desv)} vt={K.desv} d={<Pill v={K.desvPct}>{pcs(K.desvPct)}</Pill>} />
        <KpiRow l={`Desvio realizado até ${MF[r - 1]}`} v={mm(K.ytd)} vt={K.ytd} d={K.iMaxAbs >= 0 ? <Text style={[st.muted, { fontSize: 12.5 }]}>Maior: {MS[K.iMaxAbs]} {sg(K.dev[K.iMaxAbs] as number)}{nf(Math.abs(K.dev[K.iMaxAbs] as number), 1)} MM</Text> : null} />
        <KpiRow l={`Mercado ${Y} · ${S.cfg.un}`} v={nf(c2.v[1], 0)} d={<Pill v={K.g[2][1]}>{pcs(K.g[2][1] ?? 0, 2)} a/a</Pill>} />
        <KpiRow l={`Mercado ${Y + 1} · ${S.cfg.un}`} v={nf(c2.v[2], 0)} d={<Text style={[st.muted, { fontSize: 12.5 }]}><Pill v={K.g[2][2]}>{pcs(K.g[2][2] ?? 0, 2)} a/a</Pill>  antes {pcs(K.g[1][2] ?? 0, 2)}</Text>} />
      </View>
    </Card>
  );
}

function Pendencias({ S }: { S: ReportState }) {
  const m = missing(S), pend = Object.entries(m).filter(([, v]) => v > 0);
  return (
    <Card style={{ padding: 16, gap: 8 }}>
      <Text style={[st.muted, { fontWeight: '600', fontSize: 13 }]}>Dados</Text>
      {pend.length ? pend.map(([k, v]) => (
        <Pressable key={k} onPress={() => router.push({ pathname: '/dados', params: { s: k } })} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.acc }} />
          <Text style={[st.p, { fontSize: 13.5, textDecorationLine: 'underline' }]}>{SEC_NAMES[k] || k}: {v} {v > 1 ? 'valores' : 'valor'} faltando</Text>
        </Pressable>
      )) : (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.pos }} /><Text style={[st.p, { fontSize: 13.5 }]}>Todos os valores preenchidos</Text></View>
      )}
      {m.anomalia < 0 ? (
        <Pressable onPress={() => router.push({ pathname: '/dados', params: { s: 'anomalia' } })} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.acc }} />
          <Text style={[st.p, { fontSize: 13.5, textDecorationLine: 'underline' }]}>Mapas de anomalia não enviados</Text>
        </Pressable>
      ) : null}
      <Text style={[st.muted, { fontSize: 12.5, marginTop: 4 }]}>Toque em um parágrafo do relatório para ajustar a redação. Trechos editados ficam marcados em laranja.</Text>
    </Card>
  );
}

const Sum = ({ l, v, t }: { l: string; v: string; t?: number }) => (
  <View style={{ flexBasis: '45%', flexGrow: 1 }}><Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text><Text style={[{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }, tone(t)]}>{v}</Text></View>
);

function SaveSheet({ atual, open, onClose, S, history, onSave }: { atual?: string; open: boolean; onClose: () => void; S: ReportState; history: { dataReport: string; version: number }[]; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const K = calc(S), same = history.filter(h => h.dataReport === S.cfg.data), ver = same.reduce((m, h) => Math.max(m, h.version), 0) + 1;
  const pend = Object.values(missing(S)).filter(v => v > 0).reduce((a, b) => a + b, 0);
  return (
    <Sheet open={open} onClose={onClose} title="Salvar no histórico">
      <Text style={st.muted}>Registra este report como enviado. Ele fica disponível na aba Histórico para toda a equipe.{atual ? ` O rascunho “${atual}” sai da lista de rascunhos em andamento.` : ''}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 14, backgroundColor: c.surf2, borderRadius: 10 }}>
        <Sum l="Data do report" v={fmtD(S.cfg.data)} />
        <Sum l="Período" v={`até ${MF[S.cfg.ref - 1]}/${S.cfg.ano}`} />
        <Sum l="Assertividade" v={pc(K.acc)} />
        <Sum l="Desvio no ano" v={mm(K.desv)} t={K.desv} />
      </View>
      {same.length ? <Text style={[st.muted, { backgroundColor: '#eef3f8', padding: 10, borderRadius: 8, color: c.ink }]}>Já {same.length > 1 ? `existem ${same.length} versões salvas` : 'existe uma versão salva'} para {fmtD(S.cfg.data)}. Esta será a v{ver}; as anteriores continuam no histórico.</Text> : null}
      {pend ? <Text style={[st.muted, { backgroundColor: '#fbeee2', padding: 10, borderRadius: 8, color: c.ink }]}>Há {pend} valor(es) sem preencher na aba Dados. Você pode salvar mesmo assim.</Text> : null}
      <Field label="Observação (opcional)" value={note} onChange={setNote} multiline maxLength={600} placeholder="Ex.: enviado à Diretoria após a reunião semanal" />
      {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Btn label="Cancelar" onPress={onClose} />
        <Btn label={busy ? 'Salvando…' : `Salvar${ver > 1 ? ' v' + ver : ''}`} kind="pri" disabled={busy} onPress={async () => {
          setBusy(true); setErr('');
          try { await onSave(note.trim()); setNote(''); } catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para salvar no histórico.' : 'Não foi possível salvar. Tente de novo.'); }
          setBusy(false);
        }} />
      </View>
    </Sheet>
  );
}
