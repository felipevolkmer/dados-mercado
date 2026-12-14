// Aba Dados: preenchimento do Report Mercado semanal por seção. Cada seção mostra se
// mudou desde o report anterior; a planilha Excel (layout fixo) pode preencher tudo de uma vez.
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useApp, setPath } from '@/lib/store';
import {
  MS, N, PrevSnap, ReportState, nomeReport, SEMS, SEM_COR, SNA, SecId, calc, difere, fmtD, missing, mudancas, nf, parseNum, pcs, premissaMudou, premissasTodas, semaforoTxt, sg, yy,
  faixaContr,
} from '@/lib/model';
import { chClima, chDev } from '@/lib/charts';
import { gerarPlanilha, lerPlanilha } from '@/lib/planilha';
import { baixarArquivo, escolherArquivo, podeBaixar } from '@/lib/arquivo';
import { Btn, Card, Chart, DateField, Field, NumCell, Sheet, c, font, st, tone } from '@/components/ui';
import { COL, NumField, Opcoes, Out, Remover, Row, TextCell, Th } from '@/components/campos';
import { aplicarV0, compararV0, nomeV0, v0Desatualizado } from '@/lib/v0';
import { v0AprovadoDe } from '@/lib/v0store';

const SECS: { id: SecId; t: string; d: string }[] = [
  { id: 'cabecalho', t: 'Cabeçalho', d: 'Número, datas e semáforo dos três indicadores.' },
  { id: 'mudou', t: 'O que mudou', d: 'As tabelas são montadas sozinhas, comparando com o report anterior e com o V0 do ano. Escreva 2 ou 3 bullets de leitura.' },
  { id: 'premissas', t: 'Premissas vigentes', d: 'Painel fixo. Premissa alterada fica destacada e vai para a seção 1.' },
  { id: 'realizado', t: 'Realizado x projetado', d: 'Carga diária acumulada, último mês faturado e receita tarifária mês a mês.' },
  { id: 'clima', t: '4.1 Clima', d: 'Sensação térmica, ranking, previsão para os próximos meses e efeito estimado.' },
  { id: 'economia', t: '4.2 Economia', d: 'Focus, produção industrial, varejo e serviços: data da divulgação e se mexe na projeção.' },
  { id: 'gd', t: '4.3 Geração distribuída', d: 'Potência instalada, energia compensada, saldo de créditos e regulatório.' },
  { id: 'acl', t: '4.4 Mercado livre', d: 'Participação do ACL e migrações do mês.' },
  { id: 'riscos', t: 'Impactos e riscos', d: 'Contratação contra o limite, Parcela B + perdas e alertas.' },
  { id: 'marcos', t: 'Próximos marcos', d: 'Dados que saem na semana seguinte e a próxima revisão de cenário.' },
  { id: 'nota', t: 'Nota e assinatura', d: 'Nota metodológica fixa e assinatura.' },
];

type SetFn = (p: string, v: unknown) => void;

export default function Dados() {
  const { S, update, replace } = useApp();
  const params = useLocalSearchParams<{ s?: string; id: string }>();
  const idxOf = (s?: string) => Math.max(0, SECS.findIndex(x => x.id === s));
  const [cur, setCur] = useState(() => idxOf(params.s));
  const [lastParam, setLastParam] = useState(params.s);
  if (params.s !== lastParam) { setLastParam(params.s); if (params.s) setCur(idxOf(params.s)); }
  const [imp, setImp] = useState<{ nome: string; estado: ReportState; avisos: string[] } | null>(null);
  const [msg, setMsg] = useState('');
  const { width } = useWindowDimensions();
  const wide = width >= 860;
  const m = missing(S);
  const sec = SECS[cur];
  const set: SetFn = (p, v) => update(d => setPath(d, p, v));
  const mudou = mudouSec(S);

  const importar = async () => {
    setMsg('');
    try {
      const f = await escolherArquivo('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      if (!f) return;
      setImp({ nome: f.nome, ...lerPlanilha(f.bytes) });
    } catch (e: any) { setMsg(e?.message || 'Não foi possível ler a planilha.'); }
  };
  const baixar = () => baixarArquivo(`${nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data).split('/').join('-')}.xlsx`, gerarPlanilha(S), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return (
    <ScrollView contentContainerStyle={{ padding: wide ? 28 : 14, paddingBottom: 64, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 1240, flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 14 }}>
        <View style={{ width: wide ? 280 : '100%', gap: 10 }}>
          <ScrollView horizontal={!wide} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: wide ? 'column' : 'row', gap: 2 }} showsHorizontalScrollIndicator={false}>
            {SECS.map((s, i) => {
              const on = i === cur, miss = m[s.id];
              return (
                <Pressable key={s.id} onPress={() => { setCur(i); router.setParams({ s: s.id }); }} style={({ hovered }: any) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 9, minHeight: 42 }, hovered && { backgroundColor: c.surf2 }, on && { backgroundColor: c.surf, borderWidth: 1, borderColor: c.line }]}>
                  <View style={[{ minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line, backgroundColor: c.surf2, paddingHorizontal: 4 }, on && { backgroundColor: c.navy, borderColor: c.navy }]}>
                    <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '700', color: on ? '#fff' : c.ink }}>{i}</Text>
                  </View>
                  <Text numberOfLines={1} style={{ fontFamily: font, fontWeight: on ? '600' : '500', color: on ? c.ink : c.mute, flexShrink: 1 }}>{s.t}</Text>
                  {wide ? (
                    <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {S.prev && mudou[s.id] ? <Text style={{ fontFamily: font, fontSize: 10, fontWeight: '700', color: '#fff', backgroundColor: '#f2a516', borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>mudou</Text> : null}
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: miss > 0 ? c.acc : c.pos }} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
          {wide ? (
            <Card style={{ padding: 12, gap: 8 }}>
              <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Planilha Excel</Text>
              <Text style={[st.muted, { fontSize: 12.5 }]}>Layout fixo com todas as seções. Baixe com os dados atuais, atualize e importe de volta.</Text>
              {podeBaixar ? <Btn small label="Baixar planilha" onPress={baixar} /> : null}
              <Btn small label="Importar planilha…" onPress={importar} />
              {msg ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 12.5 }}>{msg}</Text> : null}
            </Card>
          ) : null}
        </View>
        <View style={{ flex: 1, gap: 16 }}>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={st.h2}>{sec.t}</Text>
              {S.prev ? <Selo mudou={mudou[sec.id]} /> : null}
            </View>
            <Text style={st.muted}>{sec.d}</Text>
          </View>
          {!wide ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Btn small label="Importar planilha…" onPress={importar} />
              {msg ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 12.5 }}>{msg}</Text> : null}
            </View>
          ) : null}
          {sec.id === 'cabecalho' && <Cabecalho S={S} set={set} />}
          {sec.id === 'mudou' && <Mudou S={S} set={set} />}
          {sec.id === 'premissas' && <Premissas S={S} set={set} update={update} />}
          {sec.id === 'realizado' && <Realizado S={S} set={set} update={update} />}
          {sec.id === 'clima' && <Clima S={S} set={set} update={update} />}
          {sec.id === 'economia' && <Economia S={S} set={set} update={update} />}
          {sec.id === 'gd' && <Gd S={S} set={set} />}
          {sec.id === 'acl' && <Acl S={S} set={set} />}
          {sec.id === 'riscos' && <Riscos S={S} set={set} update={update} />}
          {sec.id === 'marcos' && <Marcos S={S} set={set} update={update} />}
          {sec.id === 'nota' && (
            <Card style={{ padding: 16, gap: 14 }}>
              <Field box={COL} label="Nota metodológica (fixa, repete em todo report)" value={S.nota} onChange={v => set('nota', v)} multiline />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                <Field label="Assinatura – nome" value={S.assin.nome} onChange={v => set('assin.nome', v)} />
                <Field label="Assinatura – cargo" value={S.assin.cargo} onChange={v => set('assin.cargo', v)} />
              </View>
            </Card>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 8 }}>
            {cur > 0 ? <Btn label={`← ${SECS[cur - 1].t}`} onPress={() => setCur(cur - 1)} /> : <View />}
            {cur < SECS.length - 1 ? <Btn label={`${SECS[cur + 1].t} →`} onPress={() => setCur(cur + 1)} /> : <Btn label="Ver relatório →" kind="pri" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: params.id } })} />}
          </View>
        </View>
      </View>
      <Sheet open={!!imp} onClose={() => setImp(null)} title="Importar planilha">
        <Text style={st.muted}>Os dados de “{imp?.nome}” substituem os deste relatório. A comparação continua sendo com o report anterior, e as imagens dos mapas são mantidas.</Text>
        {imp?.avisos.map(a => <Text key={a} style={[st.muted, { color: c.acc, fontSize: 13 }]}>{a}</Text>)}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={() => setImp(null)} />
          <Btn label="Importar" kind="pri" onPress={() => {
            const novo = imp!.estado;
            // V0 continua o mesmo (e a receita orçada segue vindo dele, se houver)
            replace(aplicarV0({ ...novo, cfg: { ...novo.cfg, tipo: S.cfg.tipo, numero: S.cfg.numero, serieAno: S.cfg.serieAno }, clima: { ...novo.clima, imgs: S.clima.imgs }, prev: S.prev }, S.v0));
            setImp(null); setMsg('');
          }} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

/** Quais seções mudaram em relação ao report anterior. */
function mudouSec(S: ReportState): Record<SecId, boolean> {
  const d = (f: (x: PrevSnap) => unknown) => difere(S, f);
  return {
    cabecalho: d(x => [x.semaforo, x.cfg.dataBase]),
    mudou: mudancas(S).length > 0,
    premissas: premissasTodas(S).some(p => premissaMudou(S, p)) || d(x => x.cenarios),
    realizado: d(x => [x.carga, x.fat, x.rec, x.cfg.ref]),
    clima: d(x => [x.clima.meses, x.clima.atu, x.clima.atuR, x.clima.hist, x.clima.prevPeriodo, x.clima.prevTexto, x.clima.prevEfeito, x.clima.prevFonte]),
    economia: d(x => x.eco.map(e => [e.nome, e.sc, e.br, e.divulgacao, e.efeito])),
    gd: d(x => x.gd), acl: d(x => x.acl), riscos: d(x => x.riscos), marcos: d(x => x.marcos), nota: d(x => [x.nota, x.assin]),
  };
}

const Selo = ({ mudou }: { mudou: boolean }) => (
  <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '700', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2, overflow: 'hidden', color: mudou ? '#fff' : c.mute, backgroundColor: mudou ? '#f2a516' : c.surf2 }}>
    {mudou ? 'alterado nesta semana' : 'sem alteração'}
  </Text>
);

const SNA_OPC: { v: SNA; l: string }[] = [{ v: '', l: 'Automático' }, { v: 'sim', l: 'Sim' }, { v: 'nao', l: 'Não' }];
type UpdFn = (fn: (d: ReportState) => void) => void;

/** Desvios automáticos em relação ao V0 do ano de referência (vai também para o relatório). */
function DesviosV0({ S }: { S: ReportState }) {
  const { replace } = useApp();
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const linhas = compararV0(S), Y = S.cfg.ano;
  const atualizar = async () => {
    setOcupado(true); setMsg('');
    const v = await v0AprovadoDe(Y);
    if (!v) setMsg(`Ainda não há ${nomeV0(Y)} aprovado. Cadastre e aprove em Premissas V0.`);
    else if (!v0Desatualizado(S, v)) setMsg(`O relatório já usa a versão aprovada do ${nomeV0(Y)} (v${v.versao}).`);
    else { replace(aplicarV0(S, v)); setMsg(`Atualizado para o ${nomeV0(Y)} v${v.versao}. A coluna “Orçamento” da receita passou a vir dele.`); }
    setOcupado(false);
  };
  return (
    <Card style={{ padding: 16, gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink, flex: 1, minWidth: 220 }}>
          {S.v0 ? `Em relação ao ${nomeV0(S.v0.ano)} (v${S.v0.versao}, aprovado ${fmtD(S.v0.aprovadoEm.slice(0, 10))})` : `Em relação ao ${nomeV0(Y)}`}
        </Text>
        <Btn small label={ocupado ? 'Verificando…' : 'Atualizar V0'} disabled={ocupado} onPress={atualizar} />
      </View>
      {!S.v0 ? <Text style={st.muted}>Este relatório ainda não está ligado a um V0. Quando o {nomeV0(Y)} for aprovado (aba Premissas V0), os desvios aparecem aqui e no relatório.</Text>
        : S.v0.ano !== Y ? <Text style={{ fontFamily: font, color: c.neg }}>O ano de referência mudou para {Y}. Use “Atualizar V0”.</Text>
        : !linhas.length ? <Text style={st.muted}>Nenhum item preenchido nos dois lados para comparar.</Text> : (
          <ScrollView horizontal>
            <View>
              <Row><Th w={140} left>Seção</Th><Th w={250} left>Indicador</Th><Th w={125}>{nomeV0(S.v0.ano)}</Th><Th w={125}>Atual</Th><Th w={140}>Desvio</Th></Row>
              {linhas.map(l => (
                <Row key={l.id}>
                  <Text style={{ width: 140, fontFamily: font, fontSize: 13, color: c.mute }}>{l.secao}</Text>
                  <Text style={{ width: 250, fontFamily: font, fontSize: 13.5, color: c.ink }}>{l.nome}</Text>
                  <Text style={{ width: 125, textAlign: 'right', fontFamily: font, fontSize: 13.5, color: c.mute }}>{l.v0}</Text>
                  <Text style={{ width: 125, textAlign: 'right', fontFamily: font, fontSize: 13.5, fontWeight: '600', color: c.ink }}>{l.atual}</Text>
                  <Text style={{ width: 140, textAlign: 'right', fontFamily: font, fontSize: 13.5, fontWeight: '600', color: l.tom === 'bom' ? c.pos : l.tom === 'ruim' ? c.neg : c.ink }}>{l.delta}</Text>
                </Row>
              ))}
            </View>
          </ScrollView>
        )}
      {msg ? <Text style={[st.muted, { fontSize: 13 }]}>{msg}</Text> : null}
    </Card>
  );
}

/* ---------- seções ---------- */
function Cabecalho({ S, set }: { S: ReportState; set: SetFn }) {
  const t = semaforoTxt(S), Y = S.cfg.ano;
  return (
    <>
      <Card style={{ padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <DateField label="Data do report (emissão)" value={S.cfg.data} onChange={v => set('cfg.data', v)} style={{ flexBasis: 170 }} />
          <DateField label="Dados atualizados até" value={S.cfg.dataBase} onChange={v => set('cfg.dataBase', v)} style={{ flexBasis: 170 }} />
          <Field label="Ano de referência" value={String(S.cfg.ano)} inputMode="numeric" onChange={v => { const n = parseInt(v, 10); if (n > 1999 && n < 2100) set('cfg.ano', n); }} box={{ flexBasis: 120 }} />
        </View>
        <View style={{ gap: 4 }}>
          <Text style={st.lbl}>Nome do relatório (gerado automaticamente)</Text>
          <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }}>{nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data)}</Text>
        </View>
        <Field box={COL} label="Título da folha" value={S.cfg.titulo} onChange={v => set('cfg.titulo', v)} />
      </Card>
      <Card style={{ padding: 16, gap: 14 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Semáforo</Text>
        <Text style={[st.muted, { fontSize: 13 }]}>O valor ao lado de cada status vem dos dados do report. Atualize o status só quando ele mudar.</Text>
        {([['mercado', `Mercado ${Y}`], ['receita', `Receita tarifária ${Y}`], ['contratacao', `Contratação ${Y}`]] as const).map(([k, l]) => (
          <View key={k} style={{ gap: 6 }}>
            <Text style={st.lbl}>{l} · <Text style={{ color: c.ink, fontWeight: '600' }}>{t[k]}</Text></Text>
            <Opcoes value={S.semaforo[k]} onChange={v => set(`semaforo.${k}`, v)} options={SEMS.map(s => ({ v: s, l: s, cor: SEM_COR[s] }))} />
          </View>
        ))}
      </Card>
    </>
  );
}

function Mudou({ S, set }: { S: ReportState; set: SetFn }) {
  const lista = mudancas(S);
  return (
    <>
      {/* sem report anterior no app, não há tabela de comparação: o card não aparece */}
      {S.prev ? <Card style={{ padding: 16, gap: 10 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Indicadores que mudaram desde o report de {fmtD(S.prev.cfg.data)}</Text>
        {!lista.length ? <Text style={st.muted}>Nada mudou ainda. A tabela aparece conforme os dados forem atualizados nas outras seções.</Text> : (
          <ScrollView horizontal>
            <View>
              <Row><Th w={230} left>Indicador</Th><Th w={170} left>Anterior</Th><Th w={170} left>Atual</Th><Th w={200} left>Variação (pode ajustar)</Th></Row>
              {lista.map(m => (
                <Row key={m.id}>
                  <Text style={{ width: 230, fontFamily: font, fontSize: 13.5, color: c.ink }}>{m.nome}</Text>
                  <Text style={{ width: 170, fontFamily: font, fontSize: 13.5, color: c.mute }}>{m.antes}</Text>
                  <Text style={{ width: 170, fontFamily: font, fontSize: 13.5, fontWeight: '600', color: c.ink }}>{m.agora}</Text>
                  <TextCell w={200} value={S.mudou.obs[m.id] ?? ''} placeholder={m.variacao} onChange={v => set(`mudou.obs.${m.id}`, v)} />
                </Row>
              ))}
            </View>
          </ScrollView>
        )}
      </Card> : null}
      <Card style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Leitura da semana</Text>
        <Text style={[st.muted, { fontSize: 13 }]}>Dois ou três bullets curtos. Comece pela conclusão (ex.: “Cenário de mercado mantido.”).</Text>
        {S.mudou.bullets.map((b, i) => <Field box={COL} key={i} label={`Bullet ${i + 1}`} value={b} onChange={v => set(`mudou.bullets.${i}`, v)} multiline />)}
      </Card>
      <DesviosV0 S={S} />
    </>
  );
}

function Premissas({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  const Y = S.cfg.ano, auto = premissasTodas(S).slice(0, 3);
  return (
    <>
      <Card style={{ padding: 16, gap: 14 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Cenário oficial</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <NumField label={`Mercado ${Y} (${S.cfg.un})`} value={S.merc.ano} d={0} onChange={v => set('merc.ano', v)} />
          <NumField label={`Variação vs ${Y - 1} (%)`} value={S.merc.anoVar} w={120} onChange={v => set('merc.anoVar', v)} />
          <NumField label={`Mercado ${Y + 1} (${S.cfg.un})`} value={S.merc.prox} d={0} onChange={v => set('merc.prox', v)} />
          <NumField label={`Variação vs ${Y} (%)`} value={S.merc.proxVar} w={120} onChange={v => set('merc.proxVar', v)} />
        </View>
        <Field box={COL} label="Fonte / aprovação do cenário (ex.: Revisão nov/26, aprovada)" value={S.merc.aprovado} onChange={v => set('merc.aprovado', v)} />
        {auto.map(p => (
          <Text key={p.id} style={[st.muted, { fontSize: 13 }]}>
            {p.nome}: <Text style={{ color: c.ink }}>{p.valor || '–'}</Text>{premissaMudou(S, p) ? <Text style={{ color: '#b7791f', fontWeight: '700' }}>  · alterada</Text> : null}
          </Text>
        ))}
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Demais premissas</Text>
        <Text style={[st.muted, { fontSize: 13 }]}>“Alterada?” em automático compara com o report anterior; escolha Sim ou Não para forçar.</Text>
        {S.premissas.map((p, i) => {
          const mud = premissaMudou(S, p);
          return (
            <View key={i} style={[{ gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.line }, mud && { backgroundColor: '#fff6e0', borderColor: '#f3d08a' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextCell value={p.nome} onChange={v => set(`premissas.${i}.nome`, v)} placeholder="Premissa" />
                <Remover onPress={() => update(d => { d.premissas.splice(i, 1); })} />
              </View>
              <Field box={COL} label="Valor vigente" value={p.valor} onChange={v => set(`premissas.${i}.valor`, v)} />
              <Field box={COL} label="Fonte / data" value={p.fonte} onChange={v => set(`premissas.${i}.fonte`, v)} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Text style={st.lbl}>Alterada?</Text>
                <Opcoes value={p.alterada} options={SNA_OPC} onChange={v => set(`premissas.${i}.alterada`, v)} />
                <Text style={[st.muted, { fontSize: 12.5 }]}>{mud ? 'Vai destacada e entra na seção 1.' : 'Sem alteração.'}</Text>
              </View>
            </View>
          );
        })}
        <Btn small label="+ Premissa" onPress={() => update(d => { d.premissas.push({ id: 'p' + Date.now().toString(36), nome: '', valor: '', fonte: '', alterada: '' }); })} style={{ alignSelf: 'flex-start' }} />
      </Card>
      <Card style={{ padding: 16, gap: 8 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Histórico de cenários – mercado {Y}</Text>
        <ScrollView horizontal>
          <View>
            <Row><Th w={210} left>Cenário</Th><Th w={130} left>Data-base</Th><Th w={110}>{S.cfg.un}</Th><Th w={100}>Var. %</Th><Th w={30}> </Th></Row>
            {S.cenarios.map((cn, i) => (
              <Row key={i} on={difere(S, x => x.cenarios[i])}>
                <TextCell w={210} value={cn.nome} onChange={v => set(`cenarios.${i}.nome`, v)} />
                <TextCell w={130} value={cn.dataBase} placeholder="ex.: nov/2026" onChange={v => set(`cenarios.${i}.dataBase`, v)} />
                <NumCell width={110} d={0} value={cn.gwh} label={`${cn.nome} GWh`} onChange={v => set(`cenarios.${i}.gwh`, v)} />
                <NumCell width={100} value={cn.vari} label={`${cn.nome} variação`} onChange={v => set(`cenarios.${i}.vari`, v)} />
                <Remover onPress={() => update(d => { d.cenarios.splice(i, 1); })} />
              </Row>
            ))}
          </View>
        </ScrollView>
        <Btn small label="+ Cenário" onPress={() => update(d => { d.cenarios.push({ nome: '', dataBase: '', gwh: null, vari: null }); })} style={{ alignSelf: 'flex-start' }} />
      </Card>
    </>
  );
}

function Realizado({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  const K = calc(S), r = S.cfg.ref, Y = S.cfg.ano;
  const cols = ['orc', 'real', 'proj'].map(k => MS.map((_, i) => `rec.${k}.${i}`));
  // Orçamento vem do V0 aprovado do ano (quando ele tem receita): não se digita no relatório.
  const orcV0 = !!S.v0 && S.v0.ano === Y && S.v0.state.rec.orc.some(x => x != null);
  const off = (i: number, col: number) => (col === 0 && orcV0) || (col === 1 && i >= r) || (col === 2 && i < r);
  const paste = (r0: number, c0: number) => (rows: string[][]) => update(d => rows.forEach((row, i) => row.forEach((cell, j) => { const p = cols[c0 + j]?.[r0 + i]; if (p && !off(r0 + i, c0 + j)) setPath(d, p, parseNum(cell)); })));
  return (
    <>
      <Card style={{ padding: 16, gap: 14 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Carga diária – acumulado do mês até {fmtD(S.cfg.dataBase)}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
          <NumField label="Projetada (MWh)" value={S.carga.proj} d={0} onChange={v => set('carga.proj', v)} />
          <NumField label="Realizada (MWh)" value={S.carga.real} d={0} onChange={v => set('carga.real', v)} />
          <Text style={[{ fontFamily: font, fontSize: 15, fontWeight: '700', paddingBottom: 8 }, tone(K.cargaDesv)]}>{K.cargaDesv == null ? '' : `${pcs(K.cargaDesv)} vs projetado`}</Text>
        </View>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Último mês faturado</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
          <Field label="Mês (ex.: nov/26)" value={S.fat.mes} onChange={v => set('fat.mes', v)} box={{ flexBasis: 120, flexGrow: 0 }} />
          <NumField label={`Projetado (${S.cfg.un})`} value={S.fat.proj} onChange={v => set('fat.proj', v)} />
          <NumField label={`Realizado (${S.cfg.un})`} value={S.fat.real} onChange={v => set('fat.real', v)} />
          <NumField label="Dias faturados – proj." value={S.fat.diasProj} w={130} onChange={v => set('fat.diasProj', v)} />
          <NumField label="Dias faturados – real" value={S.fat.diasReal} w={130} onChange={v => set('fat.diasReal', v)} />
          <Text style={[{ fontFamily: font, fontSize: 15, fontWeight: '700', paddingBottom: 8 }, tone(K.fatDesv)]}>{K.fatDesv == null ? '' : pcs(K.fatDesv)}</Text>
        </View>
      </Card>
      <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 16 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: '#17324d' }}>Receita tarifária | desvio do orçamento</Text>
        <Chart xml={chDev(S)} />
      </View>
      <Card style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Receita tarifária mês a mês (R$ mi)</Text>
        <Text style={st.lbl}>Realizado até</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MS.map((m, i) => (
            <Pressable key={m} onPress={() => set('cfg.ref', i + 1)} style={[{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, r === i + 1 && { backgroundColor: c.navy, borderColor: c.navy }]}>
              <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: r === i + 1 ? '#fff' : c.ink }}>{m}/{yy(Y)}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView horizontal>
          <View>
            {orcV0 ? <Text style={[st.muted, { fontSize: 12.5, marginBottom: 4 }]}>Orçamento do {nomeV0(Y)} (v{S.v0!.versao}). Para mudar, ajuste o V0 em Premissas V0.</Text> : null}
            <Row><Th w={80} left>Mês</Th><Th w={100}>{orcV0 ? nomeV0(Y) : 'Orçamento'}</Th><Th w={100}>Realizado</Th><Th w={100}>Projeção</Th><Th w={80}>Desvio</Th><Th w={64}>%</Th></Row>
            {MS.map((m, i) => (
              <Row key={m}>
                <Text style={{ width: 80, fontFamily: font, fontSize: 14, color: c.ink }}>{m}/{yy(Y)}</Text>
                {(['orc', 'real', 'proj'] as const).map((k, col) => (
                  <NumCell key={k} width={100} value={S.rec[k][i]} disabled={off(i, col)} label={`${k} ${m}`} onChange={v => set(`rec.${k}.${i}`, v)} onPasteGrid={paste(i, col)} />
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
        <Field box={COL} label="Comentário sobre os maiores desvios do ano (opcional)" value={S.rec.obs} onChange={v => set('rec.obs', v)} multiline />
      </Card>
    </>
  );
}

function Clima({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  const Y = S.cfg.ano, keys = [['hist', 1], ['ant', 1], ['antR', 0], ['atu', 1], ['atuR', 0]] as const;
  const cols = keys.map(([k]) => MS.map((_, i) => `clima.${k}.${i}`));
  const paste = (r0: number, c0: number) => (rows: string[][]) => update(d => rows.forEach((row, i) => row.forEach((cell, j) => { const p = cols[c0 + j]?.[r0 + i]; if (p) setPath(d, p, parseNum(cell)); })));
  const [err, setErr] = useState('');
  const pick = async (k: number) => {
    setErr('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const src = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : a.uri.startsWith('data:image/') ? a.uri : '';
    if (!src) { setErr('Não foi possível ler a imagem.'); return; }
    if (src.length > 350_000) { setErr('Imagem muito grande. Use um recorte menor (até ~250 KB).'); return; }
    set(`clima.imgs.${k}.src`, src);
  };
  return (
    <>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Leitura por mês</Text>
        {S.clima.meses.map((m, i) => (
          <View key={i} style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: 8, borderRadius: 9, borderWidth: 1, borderColor: c.line }, difere(S, x => x.clima.meses[i]) && { backgroundColor: '#fff6e0', borderColor: '#f3d08a' }]}>
            <TextCell w={110} value={m.mes} placeholder="mês" onChange={v => set(`clima.meses.${i}.mes`, v)} />
            <TextCell value={m.sensacao} placeholder="Sensação vs média" onChange={v => set(`clima.meses.${i}.sensacao`, v)} />
            <TextCell w={90} value={m.ranking} placeholder="Ranking" onChange={v => set(`clima.meses.${i}.ranking`, v)} />
            <TextCell value={m.efeito} placeholder="Efeito no mercado" onChange={v => set(`clima.meses.${i}.efeito`, v)} />
            <Remover onPress={() => update(d => { d.clima.meses.splice(i, 1); })} />
          </View>
        ))}
        <Btn small label="+ Mês" onPress={() => update(d => { d.clima.meses.push({ mes: '', sensacao: '', ranking: '', efeito: '' }); })} style={{ alignSelf: 'flex-start' }} />
      </Card>
      <Card style={[{ padding: 16, gap: 12 }, difere(S, x => [x.clima.prevPeriodo, x.clima.prevTexto, x.clima.prevEfeito, x.clima.prevFonte]) ? { backgroundColor: '#fffaf0' } : {}]}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Previsão para os próximos 3 meses</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <Field label="Período (ex.: dez/26 a fev/27)" value={S.clima.prevPeriodo} onChange={v => set('clima.prevPeriodo', v)} />
          <Field label="Fonte / data (ex.: Climatempo, 05/11/2026)" value={S.clima.prevFonte} onChange={v => set('clima.prevFonte', v)} />
          <NumField label="Efeito estimado (GWh)" value={S.clima.prevEfeito} d={0} onChange={v => set('clima.prevEfeito', v)} />
        </View>
        <Field box={COL} label="Previsão" value={S.clima.prevTexto} onChange={v => set('clima.prevTexto', v)} multiline />
      </Card>
      <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 16 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: '#17324d' }}>Sensação térmica média</Text>
        <Chart xml={chClima(S)} />
      </View>
      <Card style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <NumField label="Anos no histórico" value={S.clima.n} d={0} w={120} onChange={v => set('clima.n', v ?? 27)} />
          <NumField label="Início do histórico" value={S.clima.ini} d={0} w={120} onChange={v => set('clima.ini', v ?? 2000)} />
        </View>
        <ScrollView horizontal>
          <View>
            <Row><Th w={50} left>Mês</Th><Th w={84}>Histórico</Th><Th w={84}>{Y - 1}</Th><Th w={64}>Rank</Th><Th w={84}>{Y}</Th><Th w={64}>Rank</Th></Row>
            {MS.map((m, i) => (
              <Row key={m}>
                <Text style={{ width: 50, fontFamily: font, fontSize: 14 }}>{m}</Text>
                {keys.map(([k, d], col) => <NumCell key={k} width={d ? 84 : 64} d={d} value={(S.clima as any)[k][i] as N} label={`${k} ${m}`} onChange={v => set(`clima.${k}.${i}`, v)} onPasteGrid={paste(i, col)} />)}
              </Row>
            ))}
          </View>
        </ScrollView>
      </Card>
      <Card style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Mapas de anomalia (opcional)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {S.clima.imgs.map((im, k) => (
            <View key={k} style={{ flexBasis: 180, flexGrow: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, borderRadius: 10, padding: 10, gap: 8 }}>
              <TextCell value={im.l} placeholder="Legenda (ex.: Jan/27)" onChange={v => set(`clima.imgs.${k}.l`, v)} />
              <View style={{ aspectRatio: 4 / 3, backgroundColor: c.surf2, borderRadius: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {im.src ? <Image source={{ uri: im.src }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <Text style={st.muted}>Sem imagem</Text>}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Btn small label="Enviar" style={{ flex: 1 }} onPress={() => pick(k)} />
                {im.src ? <Btn small label="Remover" style={{ flex: 1 }} onPress={() => set(`clima.imgs.${k}.src`, '')} /> : null}
              </View>
            </View>
          ))}
        </View>
        {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      </Card>
    </>
  );
}

function Economia({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  return (
    <Card style={{ padding: 16, gap: 10 }}>
      {S.eco.map((e, i) => (
        <View key={i} style={[{ gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.line }, difere(S, x => x.eco[i] && [x.eco[i].nome, x.eco[i].sc, x.eco[i].br, x.eco[i].divulgacao, x.eco[i].efeito]) && { backgroundColor: '#fff6e0', borderColor: '#f3d08a' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextCell value={e.nome} placeholder="Indicador" onChange={v => set(`eco.${i}.nome`, v)} />
            <Remover onPress={() => update(d => { d.eco.splice(i, 1); })} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <TextCell w={110} value={e.sc} placeholder="SC (ex.: –8,1%)" onChange={v => set(`eco.${i}.sc`, v)} />
            <TextCell w={110} value={e.br} placeholder="Brasil" onChange={v => set(`eco.${i}.br`, v)} />
            <TextCell w={120} value={e.divulgacao} placeholder="Divulgação" onChange={v => set(`eco.${i}.divulgacao`, v)} />
            <TextCell value={e.efeito} placeholder="Efeito na projeção" onChange={v => set(`eco.${i}.efeito`, v)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Text style={st.lbl}>Mexe na projeção?</Text>
            <Opcoes value={e.mexe} options={[{ v: '' as SNA, l: '–' }, { v: 'sim' as SNA, l: 'Sim' }, { v: 'nao' as SNA, l: 'Não' }]} onChange={v => set(`eco.${i}.mexe`, v)} />
          </View>
        </View>
      ))}
      <Btn small label="+ Indicador" onPress={() => update(d => { d.eco.push({ nome: '', sc: '', br: '', divulgacao: '', efeito: '', mexe: '' }); })} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}

function Gd({ S, set }: { S: ReportState; set: SetFn }) {
  const K = calc(S);
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <NumField label="Potência instalada (MW)" value={S.gd.mw} d={0} onChange={v => set('gd.mw', v)} />
        <NumField label="Acréscimo no mês (MW)" value={S.gd.mwMes} onChange={v => set('gd.mwMes', v)} />
        <NumField label="Energia compensada (GWh)" value={S.gd.comp} onChange={v => set('gd.comp', v)} />
        <NumField label="Compensada projetada (GWh)" value={S.gd.compProj} onChange={v => set('gd.compProj', v)} />
        <NumField label="Saldo de créditos (MWh)" value={S.gd.saldo} d={0} onChange={v => set('gd.saldo', v)} />
        <NumField label="Tarifa B1 (R$/kWh)" value={S.gd.tarifa} d={5} onChange={v => set('gd.tarifa', v)} />
        <NumField label="Efeito no faturado (GWh)" value={S.gd.efeito} onChange={v => set('gd.efeito', v)} />
      </View>
      {K.saldoRs != null ? <Text style={st.muted}>Saldo de créditos ≈ <Text style={{ color: c.ink, fontWeight: '600' }}>R$ {nf(K.saldoRs, 0)} mi</Text> à tarifa B1 vigente (calculado).</Text> : null}
      <Field box={COL} label="Regulatório (novidades, decisões da ANEEL)" value={S.gd.reg} onChange={v => set('gd.reg', v)} multiline />
    </Card>
  );
}

function Acl({ S, set }: { S: ReportState; set: SetFn }) {
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <NumField label="Participação do ACL (%)" value={S.acl.part} onChange={v => set('acl.part', v)} />
        <NumField label="Participação no mês anterior (%)" value={S.acl.partAnt} onChange={v => set('acl.partAnt', v)} />
        <NumField label="Migrações no mês (UCs)" value={S.acl.ucs} d={0} onChange={v => set('acl.ucs', v)} />
        <NumField label="Migrações no mês (GWh/ano)" value={S.acl.gwh} onChange={v => set('acl.gwh', v)} />
      </View>
      <Field box={COL} label="Observação (opcional)" value={S.acl.obs} onChange={v => set('acl.obs', v)} multiline />
    </Card>
  );
}

function Riscos({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  const fx = faixaContr(S.riscos.contr, S.riscos.limInf ?? 100, S.riscos.limite ?? 105);
  return (
    <>
      <Card style={{ padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
          <NumField label={`Contratação ${S.cfg.ano} (%)`} value={S.riscos.contr} onChange={v => set('riscos.contr', v)} />
          <NumField label="Limite inferior (%)" value={S.riscos.limInf} d={0} w={120} onChange={v => set('riscos.limInf', v)} />
          <NumField label="Limite superior (%)" value={S.riscos.limite} d={0} w={120} onChange={v => set('riscos.limite', v)} />
          <Text style={{ fontFamily: font, fontWeight: '700', paddingBottom: 8, color: fx === 'dentro' ? c.pos : c.neg }}>{fx == null ? '' : fx === 'dentro' ? 'Dentro da faixa' : fx === 'acima' ? 'Acima do limite superior' : 'Abaixo do limite inferior'}</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <NumField label="Parcela B + perdas vs orçamento (R$ mi)" value={S.riscos.pb} onChange={v => set('riscos.pb', v)} w={200} />
          <Field label="Período (ex.: jan–out/26)" value={S.riscos.pbPeriodo} onChange={v => set('riscos.pbPeriodo', v)} />
        </View>
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Alertas</Text>
        <Text style={[st.muted, { fontSize: 13 }]}>Marque quando o vetor puder exigir revisão de cenário: o alerta sai em destaque.</Text>
        {S.riscos.alertas.map((a, i) => (
          <View key={i} style={{ gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: a.revisao ? '#efb5b0' : c.line }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}><Field box={COL} label={`Alerta ${i + 1}`} value={a.texto} onChange={v => set(`riscos.alertas.${i}.texto`, v)} multiline /></View>
              <Remover onPress={() => update(d => { d.riscos.alertas.splice(i, 1); })} />
            </View>
            <Opcoes value={a.revisao ? 's' : 'n'} options={[{ v: 'n', l: 'Informativo' }, { v: 's', l: '⚠ Pode exigir revisão de cenário', cor: ['#b3261e', '#fbe4e2'] }]} onChange={v => set(`riscos.alertas.${i}.revisao`, v === 's')} />
          </View>
        ))}
        <Btn small label="+ Alerta" onPress={() => update(d => { d.riscos.alertas.push({ texto: '', revisao: false }); })} style={{ alignSelf: 'flex-start' }} />
      </Card>
    </>
  );
}

function Marcos({ S, set, update }: { S: ReportState; set: SetFn; update: UpdFn }) {
  return (
    <Card style={{ padding: 16, gap: 10 }}>
      {S.marcos.map((m, i) => (
        <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', paddingBottom: 8, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
          <DateField label="Data" value={/^\d{4}-\d{2}-\d{2}$/.test(m.data) ? m.data : ''} onChange={v => set(`marcos.${i}.data`, v)} style={{ flexBasis: 140, flexGrow: 0 }} />
          <Field label="Evento" value={m.evento} onChange={v => set(`marcos.${i}.evento`, v)} />
          <Field label="Relevância" value={m.relevancia} onChange={v => set(`marcos.${i}.relevancia`, v)} box={{ flexBasis: 160 }} />
          <Remover onPress={() => update(d => { d.marcos.splice(i, 1); })} />
        </View>
      ))}
      <Btn small label="+ Marco" onPress={() => update(d => { d.marcos.push({ data: '', evento: '', relevancia: '' }); })} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}
