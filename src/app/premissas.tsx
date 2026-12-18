// Premissas V0: o cenário do orçamento de cada ano (V0-2026, V0-2027...). Todo relatório com ano de
// referência X é comparado ao V0-X aprovado, e os desvios saem automaticamente. Os campos são os
// mesmos do relatório (números e premissas). Aprovador e master editam, aprovam e reabrem.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { MS, N, PrevSnap, nf, parseNum } from '@/lib/model';
import { setPath, useApp } from '@/lib/store';
import { nomeV0 } from '@/lib/v0';
import { V0Doc, useV0, useVersoesV0 } from '@/lib/v0store';
import { Btn, Card, Center, Field, NumCell, Sheet, Spinner, c, font, st } from '@/components/ui';
import { COL, NumField, Out, Remover, Row, TextCell, Th } from '@/components/campos';
import { Tag, quando } from '@/components/Meta';

const SECS = [
  { id: 'mercado', t: 'Mercado', d: 'Mercado do ano e do ano seguinte no cenário do orçamento.' },
  { id: 'receita', t: 'Receita tarifária', d: 'Receita orçada mês a mês. Vira a coluna “Orçamento” de todos os relatórios do ano.' },
  { id: 'clima', t: 'Clima', d: 'Sensação térmica histórica e a premissa de cada mês.' },
  { id: 'economia', t: 'Economia', d: 'Premissas dos indicadores. Use o mesmo nome do indicador no relatório para que a comparação seja automática.' },
  { id: 'gd', t: 'Geração distribuída', d: 'Potência, energia compensada, saldo de créditos e tarifa B1.' },
  { id: 'acl', t: 'Mercado livre', d: 'Participação do ACL e migrações por mês.' },
  { id: 'contratacao', t: 'Contratação', d: 'Nível de contratação e limites regulatórios.' },
  { id: 'parcelab', t: 'Parcela B + perdas', d: 'Parcela B + perdas em relação ao orçamento.' },
  { id: 'premissas', t: 'Premissas (texto)', d: 'Premissas descritas em texto. Quando o valor no relatório for diferente, aparece como “alterada vs V0”.' },
] as const;
type SecId = typeof SECS[number]['id'];

const COR = { aprovado: { fg: '#0f6b5c', bg: '#e3f3f0' }, rascunho: { fg: '#9a5b14', bg: '#fbeee2' } };

export default function Premissas() {
  const { lista, pronto, podeEditar, criar, salvar, aprovar, reabrir } = useV0();
  const params = useLocalSearchParams<{ ano?: string }>();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const ano = Number(params.ano) || lista[0]?.ano || 0;
  const doc = lista.find(d => d.ano === ano) || null;
  const [novo, setNovo] = useState(false);
  const { pode } = useApp();

  // Visualizador não acessa (vê só relatórios enviados).
  if (pode.nivel > 0 && pode.nivel < 2) return <Redirect href="/" />;
  if (!pronto) return <Center><Spinner /></Center>;
  const ir = (a: number) => router.setParams({ ano: String(a) });

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 1240, gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text style={[st.h2, { fontSize: 26 }]}>Premissas V0</Text>
          <Text style={st.muted}>Cada ano tem o seu V0, com as premissas do orçamento. Os relatórios com ano de referência 2026 são comparados ao V0-2026, os de 2027 ao V0-2027, e os desvios são calculados automaticamente.</Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {lista.map(d => {
            const on = d.ano === ano;
            return (
              <Pressable key={d.ano} onPress={() => ir(d.ano)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, on && { borderColor: c.navy, backgroundColor: '#eef3f8' }]}>
                <Text style={{ fontFamily: font, fontWeight: '700', color: c.ink }}>{nomeV0(d.ano)}</Text>
                <Tag {...(d.status === 'aprovado' ? COR.aprovado : COR.rascunho)}>{d.status === 'aprovado' ? `aprovado · v${d.aprovado?.versao}` : 'rascunho'}</Tag>
              </Pressable>
            );
          })}
          {podeEditar ? <Btn small label="+ Novo V0" onPress={() => setNovo(true)} /> : null}
        </View>

        {!lista.length ? (
          <Card style={{ padding: 22, gap: 8 }}>
            <Text style={[st.p, { fontWeight: '600' }]}>Nenhum V0 cadastrado.</Text>
            <Text style={st.muted}>{podeEditar ? 'Crie o V0 do ano para que os relatórios passem a calcular os desvios em relação a ele.' : 'Um aprovador ou master precisa cadastrar o V0 do ano.'}</Text>
          </Card>
        ) : doc ? (
          <Editor key={doc.ano} d={doc} podeEditar={podeEditar} narrow={narrow}
            onSalvar={(stt, nota) => salvar(doc.ano, stt, nota, doc.versaoAtual)}
            onAprovar={(stt, nota) => aprovar(doc.ano, stt, nota, doc.versaoAtual)}
            onReabrir={motivo => reabrir(doc.ano, doc, motivo)} />
        ) : null}
      </View>
      <NovoV0 open={novo} onClose={() => setNovo(false)} lista={lista} onCriar={async (a, base) => { await criar(a, base); setNovo(false); ir(a); }} />
    </ScrollView>
  );
}

function NovoV0({ open, onClose, lista, onCriar }: { open: boolean; onClose: () => void; lista: V0Doc[]; onCriar: (ano: number, base: PrevSnap | null) => Promise<void> }) {
  const sugerido = Math.max(new Date().getFullYear(), ...lista.map(d => d.ano + 1));
  const [ano, setAno] = useState<N>(sugerido);
  const [base, setBase] = useState<number | 0>(lista[0]?.ano || 0);
  const [err, setErr] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const ok = ano != null && ano >= 2000 && ano <= 2100 && Number.isInteger(ano);
  const existe = lista.some(d => d.ano === ano);
  return (
    <Sheet open={open} onClose={onClose} title="Novo V0">
      <View style={{ gap: 12 }}>
        <NumField label="Ano" value={ano} d={0} w={120} onChange={setAno} />
        <Text style={st.lbl}>Começar</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Escolha on={base === 0} l="Em branco" onPress={() => setBase(0)} />
          {lista.map(d => <Escolha key={d.ano} on={base === d.ano} l={`Copiar do ${nomeV0(d.ano)}`} onPress={() => setBase(d.ano)} />)}
        </View>
        {existe ? <Text style={{ fontFamily: font, color: c.neg }}>{nomeV0(ano as number)} já existe.</Text> : null}
        {err ? <Text style={{ fontFamily: font, color: c.neg }}>{err}</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={onClose} />
          <Btn kind="pri" label={ocupado ? 'Criando…' : `Criar ${ok ? nomeV0(ano as number) : 'V0'}`} disabled={!ok || existe || ocupado} onPress={async () => {
            setOcupado(true); setErr('');
            try { const b = lista.find(d => d.ano === base); await onCriar(ano as number, b ? (b.aprovado?.state || b.state) : null); } catch { setErr('Não foi possível criar. Verifique sua conexão e permissão.'); }
            setOcupado(false);
          }} />
        </View>
      </View>
    </Sheet>
  );
}
const Escolha = ({ on, l, onPress }: { on: boolean; l: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, on && { backgroundColor: c.navy, borderColor: c.navy }]}>
    <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: on ? '#fff' : c.ink }}>{l}</Text>
  </Pressable>
);

function Editor({ d, podeEditar, narrow, onSalvar, onAprovar, onReabrir }: {
  d: V0Doc; podeEditar: boolean; narrow: boolean;
  onSalvar: (s: PrevSnap, nota: string) => Promise<number>; onAprovar: (s: PrevSnap, nota: string) => Promise<number>; onReabrir: (motivo: string) => Promise<number>;
}) {
  const [S, setS] = useState<PrevSnap>(() => JSON.parse(JSON.stringify(d.state)));
  const [sujo, setSujo] = useState(false);
  // Nova versão gravada (por mim ou por outra pessoa): sem edição pendente, mostra a nova.
  const [vista, setVista] = useState(d.versaoAtual);
  if (vista !== d.versaoAtual) { setVista(d.versaoAtual); if (!sujo) setS(JSON.parse(JSON.stringify(d.state))); }
  const [sec, setSec] = useState<SecId>('mercado');
  const [modal, setModal] = useState<null | 'salvar' | 'aprovar' | 'reabrir'>(null);
  const [nota, setNota] = useState('');
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const versoes = useVersoesV0(d.ano);
  const edita = podeEditar && d.status === 'rascunho';
  const set = (p: string, v: unknown) => { if (!edita) return; setS(o => { const n = JSON.parse(JSON.stringify(o)); setPath(n, p, v); return n; }); setSujo(true); };
  const upd = (fn: (x: PrevSnap) => void) => { if (!edita) return; setS(o => { const n = JSON.parse(JSON.stringify(o)); fn(n); return n; }); setSujo(true); };
  const info = SECS.find(x => x.id === sec)!;
  const Y = d.ano;

  const executar = async () => {
    setOcupado(true); setMsg('');
    try {
      if (modal === 'salvar') await onSalvar(S, nota);
      else if (modal === 'aprovar') await onAprovar(S, nota);
      else if (modal === 'reabrir') await onReabrir(nota);
      setModal(null); setNota(''); setSujo(false);
    } catch (e: any) {
      setMsg(e?.conflito ? `${e.conflito.nome || 'Outra pessoa'} salvou a v${e.conflito.n} enquanto você editava. Copie suas alterações, recarregue a página e aplique de novo.` : 'Não foi possível gravar. Verifique sua conexão e permissão.');
    }
    setOcupado(false);
  };

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ padding: 16, gap: 10, flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'stretch' : 'center' }}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Text style={[st.h2, { fontSize: 20 }]}>{nomeV0(Y)}</Text>
            <Tag {...(d.status === 'aprovado' ? COR.aprovado : COR.rascunho)}>{d.status === 'aprovado' ? 'Aprovado' : 'Em edição'}</Tag>
            <Tag fg={c.navy} bg="#e8eef4">v{d.versaoAtual}</Tag>
          </View>
          <Text style={[st.muted, { fontSize: 13 }]}>
            {d.aprovado
              ? `Em uso pelos relatórios de ${Y}: v${d.aprovado.versao}, aprovada por ${d.aprovado.aprovadoPor || '–'} ${quando(d.aprovado.aprovadoEm)}.`
              : `Ainda não aprovado: os relatórios de ${Y} só passam a comparar depois da aprovação.`}
            {d.status === 'rascunho' && d.aprovado ? ' As mudanças em edição só valem depois de aprovar de novo.' : ''}
          </Text>
        </View>
        {podeEditar ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {d.status === 'aprovado' ? <Btn label="Reabrir para edição" onPress={() => { setNota(''); setModal('reabrir'); }} /> : <>
              {sujo ? <Btn label="Descartar" onPress={() => { setS(JSON.parse(JSON.stringify(d.state))); setSujo(false); }} /> : null}
              <Btn label="Salvar versão" disabled={!sujo} onPress={() => { setNota(''); setModal('salvar'); }} />
              <Btn kind="pri" label="Aprovar" onPress={() => { setNota(''); setModal('aprovar'); }} />
            </>}
          </View>
        ) : null}
      </Card>
      {sujo ? <Text style={[st.p, { fontSize: 13.5, padding: 10, borderRadius: 8, backgroundColor: '#fbeee2', color: '#7a4b0f' }]}>Alterações não salvas. Salve uma versão (ou aprove) antes de sair desta página.</Text> : null}
      {!edita && podeEditar ? <Text style={[st.muted, { fontSize: 13 }]}>V0 aprovado fica travado. Para mudar, use “Reabrir para edição”: a mudança fica no histórico.</Text> : null}

      <View style={{ flexDirection: narrow ? 'column' : 'row', gap: narrow ? 12 : 24 }}>
        <ScrollView horizontal={narrow} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: narrow ? 'row' : 'column', gap: 2, width: narrow ? undefined : 240 }} showsHorizontalScrollIndicator={false}>
          {SECS.map(x => {
            const on = x.id === sec;
            return (
              <Pressable key={x.id} onPress={() => setSec(x.id)} style={({ hovered }: any) => [{ paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9 }, hovered && { backgroundColor: c.surf2 }, on && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
                <Text numberOfLines={1} style={{ fontFamily: font, fontWeight: on ? '600' : '500', color: on ? c.ink : c.mute }}>{x.t}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flex: 1, gap: 12 }} pointerEvents={edita ? 'auto' : 'box-none'}>
          <View style={{ gap: 3 }}>
            <Text style={st.h2}>{info.t}</Text>
            <Text style={st.muted}>{info.d}</Text>
          </View>
          <View style={{ opacity: edita ? 1 : 0.85 }} pointerEvents={edita ? 'auto' : 'none'}>
            {sec === 'mercado' && (
              <Card style={{ padding: 16, gap: 14 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <NumField label={`Mercado ${Y} (${S.cfg.un})`} value={S.merc.ano} d={0} onChange={v => set('merc.ano', v)} />
                  <NumField label={`Variação vs ${Y - 1} (%)`} value={S.merc.anoVar} w={120} onChange={v => set('merc.anoVar', v)} />
                  <NumField label={`Mercado ${Y + 1} (${S.cfg.un})`} value={S.merc.prox} d={0} onChange={v => set('merc.prox', v)} />
                  <NumField label={`Variação vs ${Y} (%)`} value={S.merc.proxVar} w={120} onChange={v => set('merc.proxVar', v)} />
                </View>
                <Field box={COL} label="Fonte / aprovação (ex.: Orçamento aprovado em nov/2025)" value={S.merc.aprovado} onChange={v => set('merc.aprovado', v)} />
              </Card>
            )}
            {sec === 'receita' && <Receita S={S} set={set} upd={upd} />}
            {sec === 'clima' && <ClimaV0 S={S} set={set} upd={upd} />}
            {sec === 'economia' && (
              <Card style={{ padding: 16, gap: 10 }}>
                <ScrollView horizontal>
                  <View>
                    <Row><Th w={300} left>Indicador (mesmo nome do relatório)</Th><Th w={130} left>SC</Th><Th w={130} left>Brasil</Th><Th w={30}> </Th></Row>
                    {S.eco.map((e, i) => (
                      <Row key={i}>
                        <TextCell w={300} value={e.nome} placeholder="ex.: PIB 2026 – Focus" onChange={v => set(`eco.${i}.nome`, v)} />
                        <TextCell w={130} value={e.sc} placeholder="ex.: 2,0%" onChange={v => set(`eco.${i}.sc`, v)} />
                        <TextCell w={130} value={e.br} placeholder="ex.: 1,8%" onChange={v => set(`eco.${i}.br`, v)} />
                        <Remover onPress={() => upd(x => { x.eco.splice(i, 1); })} />
                      </Row>
                    ))}
                  </View>
                </ScrollView>
                <Btn small label="+ Indicador" onPress={() => upd(x => { x.eco.push({ nome: '', sc: '', br: '', divulgacao: '', efeito: '', mexe: '' }); })} style={{ alignSelf: 'flex-start' }} />
              </Card>
            )}
            {sec === 'gd' && (
              <Card style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <NumField label="Potência instalada (MW)" value={S.gd.mw} d={0} onChange={v => set('gd.mw', v)} />
                  <NumField label="Energia compensada (GWh)" value={S.gd.comp} onChange={v => set('gd.comp', v)} />
                  <NumField label="Saldo de créditos (MWh)" value={S.gd.saldo} d={0} onChange={v => set('gd.saldo', v)} />
                  <NumField label="Tarifa B1 (R$/kWh)" value={S.gd.tarifa} d={5} onChange={v => set('gd.tarifa', v)} />
                </View>
              </Card>
            )}
            {sec === 'acl' && (
              <Card style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <NumField label="Participação do ACL (%)" value={S.acl.part} onChange={v => set('acl.part', v)} />
                  <NumField label="Migrações por mês (UCs)" value={S.acl.ucs} d={0} onChange={v => set('acl.ucs', v)} />
                  <NumField label="Migrações por mês (GWh/ano)" value={S.acl.gwh} onChange={v => set('acl.gwh', v)} />
                </View>
              </Card>
            )}
            {sec === 'contratacao' && (
              <Card style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <NumField label={`Contratação ${Y} (%)`} value={S.riscos.contr} onChange={v => set('riscos.contr', v)} />
                  <NumField label="Limite inferior (%)" value={S.riscos.limInf} d={0} w={120} onChange={v => set('riscos.limInf', v)} />
                  <NumField label="Limite superior (%)" value={S.riscos.limite} d={0} w={120} onChange={v => set('riscos.limite', v)} />
                </View>
              </Card>
            )}
            {sec === 'parcelab' && (
              <Card style={{ padding: 16 }}>
                <NumField label="Parcela B + perdas vs orçamento (R$ mi)" value={S.riscos.pb} w={220} onChange={v => set('riscos.pb', v)} />
              </Card>
            )}
            {sec === 'premissas' && (
              <Card style={{ padding: 16, gap: 10 }}>
                {S.premissas.map((p, i) => (
                  <View key={i} style={{ gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.line }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TextCell value={p.nome} onChange={v => set(`premissas.${i}.nome`, v)} placeholder="Premissa" />
                      <Remover onPress={() => upd(x => { x.premissas.splice(i, 1); })} />
                    </View>
                    <Field box={COL} label="Valor no V0" value={p.valor} onChange={v => set(`premissas.${i}.valor`, v)} />
                    <Field box={COL} label="Fonte / data" value={p.fonte} onChange={v => set(`premissas.${i}.fonte`, v)} />
                  </View>
                ))}
                <Btn small label="+ Premissa" onPress={() => upd(x => { x.premissas.push({ id: 'p' + Date.now().toString(36), nome: '', valor: '', fonte: '', alterada: '' }); })} style={{ alignSelf: 'flex-start' }} />
              </Card>
            )}
          </View>
        </View>
      </View>

      <Card style={{ padding: 16, gap: 6 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink, marginBottom: 4 }}>Histórico do {nomeV0(Y)}</Text>
        {versoes.map(v => (
          <View key={v.n} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingVertical: 7, borderTopWidth: 1, borderColor: c.line }}>
            <Tag fg={c.navy} bg="#e8eef4">v{v.n}</Tag>
            {v.acao === 'aprovacao' ? <Tag {...COR.aprovado}>aprovação</Tag> : v.acao === 'reabertura' ? <Tag {...COR.rascunho}>reaberto</Tag> : null}
            <Text style={[st.p, { fontSize: 13.5 }]}>{v.by.name || '–'} · {quando(v.at)}</Text>
            {v.nota ? <Text style={[st.muted, { fontSize: 13, flexBasis: '100%' }]}>“{v.nota}”</Text> : null}
          </View>
        ))}
      </Card>

      <Sheet open={!!modal} onClose={() => setModal(null)} title={modal === 'aprovar' ? `Aprovar ${nomeV0(Y)}` : modal === 'reabrir' ? `Reabrir ${nomeV0(Y)}` : 'Salvar versão'}>
        <View style={{ gap: 12 }}>
          <Text style={st.muted}>{modal === 'aprovar'
            ? `A partir da aprovação, os relatórios de ${Y} passam a ser comparados a esta versão (ao serem abertos para edição). O V0 fica travado.`
            : modal === 'reabrir'
              ? `O V0 volta para edição. Até a nova aprovação, os relatórios seguem usando a v${d.aprovado?.versao ?? '–'}. Diga o motivo: ele fica no histórico.`
              : 'A versão fica no histórico com o seu nome e a data. Os relatórios só usam o V0 depois de aprovado.'}</Text>
          <Field box={COL} label={modal === 'reabrir' ? 'Motivo' : 'Comentário (opcional)'} value={nota} onChange={setNota} multiline />
          {msg ? <Text style={{ fontFamily: font, color: c.neg }}>{msg}</Text> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Btn label="Cancelar" onPress={() => setModal(null)} />
            <Btn kind="pri" label={ocupado ? 'Gravando…' : modal === 'aprovar' ? 'Aprovar' : modal === 'reabrir' ? 'Reabrir' : `Salvar v${d.versaoAtual + 1}`} disabled={ocupado || (modal === 'reabrir' && !nota.trim())} onPress={executar} />
          </View>
        </View>
      </Sheet>
    </View>
  );
}

type SetFn = (p: string, v: unknown) => void;
type UpdFn = (fn: (x: PrevSnap) => void) => void;

function Receita({ S, set, upd }: { S: PrevSnap; set: SetFn; upd: UpdFn }) {
  const Y = S.cfg.ano, tot = S.rec.orc.reduce<number>((a, x) => a + (x ?? 0), 0);
  const paste = (r0: number) => (rows: string[][]) => upd(x => rows.forEach((row, i) => { if (r0 + i < 12) x.rec.orc[r0 + i] = parseNum(row[0]); }));
  return (
    <Card style={{ padding: 16, gap: 10 }}>
      <Text style={[st.muted, { fontSize: 13 }]}>Pode colar a coluna de 12 meses direto do Excel no primeiro mês.</Text>
      <View>
        <Row><Th w={90} left>Mês</Th><Th w={120}>Orçamento (R$ mi)</Th></Row>
        {MS.map((m, i) => (
          <Row key={m}>
            <Text style={{ width: 90, fontFamily: font, fontSize: 14, color: c.ink }}>{m}/{String(Y).slice(-2)}</Text>
            <NumCell width={120} value={S.rec.orc[i]} label={`Orçamento ${m}`} onChange={v => set(`rec.orc.${i}`, v)} onPasteGrid={paste(i)} />
          </Row>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10 }}>
          <Text style={{ width: 90, fontFamily: font, fontWeight: '700' }}>Ano</Text>
          <Out w={120}>{nf(tot, 1)}</Out>
        </View>
      </View>
    </Card>
  );
}

function ClimaV0({ S, set, upd }: { S: PrevSnap; set: SetFn; upd: UpdFn }) {
  const keys = [['hist', 'Histórico (°C)'], ['atu', 'Premissa V0 (°C)']] as const;
  const paste = (r0: number, c0: number) => (rows: string[][]) => upd(x => rows.forEach((row, i) => row.forEach((cell, j) => { const k = keys[c0 + j]?.[0]; if (k && r0 + i < 12) x.clima[k][r0 + i] = parseNum(cell); })));
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <NumField label="Anos no histórico" value={S.clima.n} d={0} w={120} onChange={v => set('clima.n', v ?? 27)} />
        <NumField label="Início do histórico" value={S.clima.ini} d={0} w={120} onChange={v => set('clima.ini', v ?? 2000)} />
      </View>
      <View>
        <Row><Th w={60} left>Mês</Th>{keys.map(([k, l]) => <Th key={k} w={130}>{l}</Th>)}</Row>
        {MS.map((m, i) => (
          <Row key={m}>
            <Text style={{ width: 60, fontFamily: font, fontSize: 14 }}>{m}</Text>
            {keys.map(([k], col) => <NumCell key={k} width={130} value={S.clima[k][i]} label={`${k} ${m}`} onChange={v => set(`clima.${k}.${i}`, v)} onPasteGrid={paste(i, col)} />)}
          </Row>
        ))}
      </View>
    </Card>
  );
}
