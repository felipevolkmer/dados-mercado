// Página inicial: painel da Diretoria com os números do report escolhido (por padrão, o último
// enviado), gráficos e explicações curtas. Abaixo, num bloco retrátil, a lista e o histórico.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Relatorio, STATUS_REL, nomeRel, useApp } from '@/lib/store';
import { MS, ReportState, SEM_COR, calc, fmtD, mm, mudancas, nf, pc, pcs, semaforoTxt, sg } from '@/lib/model';
import { chClima, chDev, chDonut, chGauge, chPar, chSpark } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Center, Chart, Dropdown, Spinner, c, font, st, tone } from '@/components/ui';
import { Tag } from '@/components/Meta';
import { Avisos, ListaRelatorios } from '@/components/ListaRelatorios';

export default function Painel() {
  const { relatorios, listaPronta, pode, perfil, estadoDe } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const [escolhido, setEscolhido] = useState('');
  const [aberto, setAberto] = useState(false);
  const [filtroLista, setFiltroLista] = useState<'todos' | 'aprovacao'>('todos');
  const [S, setS] = useState<{ id: string; st: ReportState } | null>(null);
  const [erro, setErro] = useState('');

  // Reports do modelo semanal, do mais novo para o mais antigo. Enviados primeiro para o painel.
  const semanais = useMemo(() => relatorios.filter(r => r.origem === 'relatorio').sort((a, b) => (b.dataReport + b.createdAt).localeCompare(a.dataReport + a.createdAt)), [relatorios]);
  const enviados = semanais.filter(r => r.status === 'enviado');
  const atual: Relatorio | undefined = semanais.find(r => r.id === escolhido) || enviados[0] || semanais[0];

  useEffect(() => {
    if (!atual) return;
    let vivo = true;
    estadoDe(atual).then(st => { if (vivo) setS({ id: atual.id, st }); }).catch(() => { if (vivo) setErro('Não foi possível carregar os dados do report.'); });
    return () => { vivo = false; };
  }, [atual, estadoDe]);

  if (!listaPronta) return <Center><Spinner /></Center>;
  const pronto = S && atual && S.id === atual.id ? S.st : null;
  const pdf = async () => { if (!pronto) return; try { await exportPdf(pronto); } catch (e: any) { setErro(e?.message || 'Não foi possível gerar o PDF.'); } };
  const nome = (perfil?.name || '').split(' ')[0];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 72 }} keyboardShouldPersistTaps="handled">
      {/* faixa de boas-vindas */}
      <View style={[{ paddingHorizontal: narrow ? 14 : 28, paddingTop: narrow ? 18 : 26, paddingBottom: narrow ? 70 : 86, backgroundColor: c.navy }, { backgroundImage: 'linear-gradient(110deg,#17324d 0%,#24476b 55%,#c9862a 140%)' } as any]}>
        <View style={{ width: '100%', maxWidth: 1240, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14 }}>
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text style={{ fontFamily: font, fontSize: 13.5, color: '#cfdbe7' }}>{nome ? `Olá, ${nome}` : 'Bem-vindo'} · Diretoria de Regulação</Text>
            <Text style={{ fontFamily: font, fontSize: narrow ? 24 : 30, fontWeight: '700', color: '#fff' }}>Painel de mercado</Text>
            <Text style={{ fontFamily: font, fontSize: 13.5, color: '#cfdbe7' }}>
              {atual ? `${nomeRel(atual)}${pronto?.cfg.dataBase ? ` · dados até ${fmtD(pronto.cfg.dataBase)}` : ''}` : 'Nenhum report ainda'}
              {atual && atual.status !== 'enviado' ? ` · ${STATUS_REL[atual.status].l.toLowerCase()}` : ''}
            </Text>
          </View>
          {atual ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {semanais.length > 1 ? (
                <Dropdown label="Report" value={atual.id} minWidth={narrow ? 260 : 340} onChange={v => setEscolhido(v)}
                  options={semanais.filter(r => r.status === 'enviado' || pode.criar).map(r => ({ v: r.id, l: `${nomeRel(r)}${r.status !== 'enviado' ? ` (${STATUS_REL[r.status].l.toLowerCase()})` : ''}` }))} />
              ) : null}
              <Btn label={narrow ? "↓ PDF completo" : "↓ Baixar PDF do relatório completo"} kind="pri" disabled={!pronto} onPress={pdf} style={{ backgroundColor: '#f2a516', borderColor: '#f2a516', minHeight: 44 }} />
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: narrow ? 14 : 28, marginTop: narrow ? -54 : -66, gap: 16 }}>
        <Avisos onVerAguardando={() => { setFiltroLista('aprovacao'); setAberto(true); }} />
        {erro ? <Text style={{ color: c.neg, fontFamily: font, backgroundColor: c.surf, padding: 10, borderRadius: 8 }}>{erro}</Text> : null}
        {!atual ? (
          <Bloco titulo="Painel" w={1}>
            <Text style={st.p}>{pode.criar ? 'O primeiro report semanal é aberto automaticamente na segunda-feira. Depois de aprovado, os números aparecem aqui.' : 'Assim que o primeiro report for aprovado e enviado, os números aparecem aqui.'}</Text>
          </Bloco>
        ) : !pronto ? <View style={{ backgroundColor: c.surf, borderRadius: 12, padding: 40 }}><Spinner /></View> : (
          <Indicadores S={pronto} r={atual} enviados={enviados} />
        )}

        {/* bloco retrátil com a lista e o histórico */}
        <View style={[st.card, { overflow: 'hidden' }]}>
          <Pressable onPress={() => setAberto(!aberto)} accessibilityRole="button" accessibilityState={{ expanded: aberto }}
            style={({ hovered }: any) => [{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 16 }, hovered && { backgroundColor: c.surf2 }]}>
            <Text style={{ fontSize: 14, color: c.mute, width: 16 }}>{aberto ? '▾' : '▸'}</Text>
            <View style={{ flex: 1, minWidth: 200 }}>
              <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }}>Relatórios e histórico</Text>
              <Text style={[st.muted, { fontSize: 12.5 }]}>{enviados.length} {enviados.length === 1 ? 'report enviado' : 'reports enviados'}{pode.criar ? ` · ${semanais.length - enviados.length} em andamento` : ''} · {aberto ? 'toque para recolher' : 'toque para ver a lista, as versões e criar relatórios'}</Text>
            </View>
            {atual && pronto ? <Btn small label="↓ PDF completo" onPress={pdf} /> : null}
            {atual ? <Btn small label="Abrir relatório" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: atual.id } })} /> : null}
          </Pressable>
          {aberto ? (
            <View style={{ padding: narrow ? 12 : 16, paddingTop: 0, borderTopWidth: 1, borderColor: c.line }}>
              <View style={{ height: 14 }} />
              <ListaRelatorios key={filtroLista} embutido filtroInicial={filtroLista} />
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

/* ---------- cartões ---------- */
function Bloco({ titulo, dica, w, children, extra }: { titulo: string; dica?: string; w: 1 | 2 | 3; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <View style={[st.card, { padding: 16, gap: 10, flexGrow: w, flexBasis: w === 1 ? 300 : w === 2 ? 560 : 900, minWidth: 0 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '700', color: c.ink }}>{titulo}</Text>
        {extra}
      </View>
      {children}
      {dica ? <Text style={[st.muted, { fontSize: 12.5, lineHeight: 18 }]}>{dica}</Text> : null}
    </View>
  );
}
const Grade = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>{children}</View>;
const Num = ({ l, v, sub, vt, big }: { l: string; v: string; sub?: React.ReactNode; vt?: number | null; big?: boolean }) => (
  <View style={{ gap: 1, minWidth: 120, flexGrow: 1 }}>
    <Text style={[st.muted, { fontSize: 12 }]}>{l}</Text>
    <Text style={[{ fontFamily: font, fontSize: big ? 26 : 20, fontWeight: '700', color: c.ink, fontVariant: ['tabular-nums'] }, tone(vt)]}>{v}</Text>
    {sub ? <Text style={[st.muted, { fontSize: 12 }]}>{sub}</Text> : null}
  </View>
);
const Var = ({ v, d = 1, suf = '%' }: { v: number | null; d?: number; suf?: string }) => (v == null ? null : <Text style={[{ fontFamily: font, fontWeight: '700', fontSize: 12 }, tone(v)]}>{v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}{sg(v)}{nf(Math.abs(v), d)}{suf}</Text>);

function Indicadores({ S, r, enviados }: { S: ReportState; r: Relatorio; enviados: Relatorio[] }) {
  const K = calc(S), Y = S.cfg.ano, t = semaforoTxt(S), mud = mudancas(S), lim = S.riscos.limite ?? 105, inf = S.riscos.limInf ?? 100;
  const hist = [...enviados].reverse().filter(x => x.dataReport <= r.dataReport);
  const ptsDesv = hist.filter(x => x.kpi.desv != null).map(x => ({ label: fmtD(x.dataReport).slice(0, 5), v: x.kpi.desv as number }));
  const ptsContr = hist.filter(x => x.kpi.contr != null).map(x => ({ label: fmtD(x.dataReport).slice(0, 5), v: x.kpi.contr as number }));
  const alertas = S.riscos.alertas.filter(a => a.texto.trim());
  return (
    <>
      <Grade>
        <Bloco titulo="Semáforo da semana" w={1} dica="Status definido pela equipe a cada report. Muda só quando a situação muda.">
          {(['mercado', 'receita', 'contratacao'] as const).map(k => {
            const s = S.semaforo[k], [fg, bg] = SEM_COR[s];
            return (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: fg }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>{k === 'mercado' ? `Mercado ${Y}` : k === 'receita' ? `Receita tarifária ${Y}` : `Contratação ${Y}`}</Text>
                  <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{t[k]}</Text>
                </View>
                <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '800', color: fg, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' }}>{s}</Text>
              </View>
            );
          })}
        </Bloco>
        <Bloco titulo="O que mudou nesta semana" w={1} extra={S.prev ? <Text style={[st.muted, { fontSize: 12 }]}>vs {fmtD(S.prev.cfg.data)}</Text> : null}
          dica={S.prev ? 'Indicadores que mudaram desde o report anterior. O resto segue sem alteração.' : 'Primeiro report da série: ainda não há com o que comparar.'}>
          {S.mudou.bullets.filter(b => b.trim()).slice(0, 3).map((b, i) => <Text key={i} style={[st.p, { fontSize: 13.5 }]}>• {b}</Text>)}
          {mud.slice(0, 6).map(m => (
            <View key={m.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline', paddingVertical: 4, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: font, fontSize: 13, color: c.ink }}>{m.nome}</Text>
              <Text style={{ fontFamily: font, fontSize: 12.5, fontWeight: '700', color: '#b7791f' }}>{m.variacao}</Text>
            </View>
          ))}
          {mud.length > 6 ? <Text style={[st.muted, { fontSize: 12 }]}>+ {mud.length - 6} no relatório completo</Text> : null}
        </Bloco>
        <Bloco titulo="Contratação" w={1} dica={`Energia contratada sobre a carga de ${Y}. O Decreto 5.163/2004 exige contratação entre ${nf(inf, 0)}% e ${nf(lim, 0)}%: abaixo, há exposição ao mercado de curto prazo e penalidade; acima, a sobrecontratação pode não ser repassada à tarifa.`}>
          <Chart xml={chGauge(S.riscos.contr, inf, lim)} />
          {S.riscos.pb != null ? <Text style={[st.p, { fontSize: 13.5, textAlign: 'center' }]}>Parcela B + perdas: <Text style={[{ fontWeight: '700' }, tone(S.riscos.pb)]}>{mm(S.riscos.pb)}</Text> vs orçamento{S.riscos.pbPeriodo ? ` (${S.riscos.pbPeriodo})` : ''}</Text> : null}
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Receita tarifária" w={2} dica={`Desvio de cada mês entre o realizado e o orçamento aprovado (R$ mi). O desvio do ano soma o realizado até ${MS[S.cfg.ref - 1].toLowerCase()} e a projeção dos meses seguintes.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l={`Desvio projetado ${Y}`} v={K.totOrc ? mm(K.desv) : '–'} vt={K.totOrc ? K.desv : null} sub={K.totOrc ? `${pcs(K.desvPct)} do orçamento` : undefined} big />
            <Num l="Assertividade" v={K.totOrc ? pc(K.acc) : '–'} sub={K.totOrc ? `orçado R$ ${nf(K.totOrc / 1000, 3)} bi` : undefined} big />
            <Num l={`Realizado até ${MS[S.cfg.ref - 1].toLowerCase()}`} v={K.orcYtd ? mm(K.ytd) : '–'} vt={K.orcYtd ? K.ytd : null} sub="vs orçamento no período" big />
          </View>
          <Chart xml={chDev(S)} />
        </Bloco>
        <Bloco titulo="Mercado de energia" w={1} dica={`Cenário oficial de mercado faturado${S.merc.aprovado ? ` (${S.merc.aprovado})` : ''}. Variação contra o ano anterior.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l={`${Y} · ${S.cfg.un}`} v={nf(S.merc.ano, 0)} sub={<Var v={S.merc.anoVar} />} big />
            <Num l={`${Y + 1} · ${S.cfg.un}`} v={nf(S.merc.prox, 0)} sub={<Var v={S.merc.proxVar} />} big />
          </View>
          {S.cenarios.some(x => x.gwh != null) ? (
            <View style={{ gap: 2 }}>
              <Text style={[st.muted, { fontSize: 12, marginTop: 4 }]}>Revisões do cenário de {Y}</Text>
              {S.cenarios.filter(x => x.gwh != null).map((x, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
                  <Text style={{ fontFamily: font, fontSize: 13, color: c.ink }}>{x.nome} <Text style={{ color: c.mute }}>{x.dataBase}</Text></Text>
                  <Text style={{ fontFamily: font, fontSize: 13, fontWeight: '600', color: c.ink }}>{nf(x.gwh, 0)} <Var v={x.vari} /></Text>
                </View>
              ))}
            </View>
          ) : null}
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Realizado x projetado" w={1} dica={`Carga diária acumulada no mês até ${fmtD(S.cfg.dataBase)} e o último mês faturado, contra a projeção do cenário oficial.`}>
          <Text style={[st.muted, { fontSize: 12 }]}>Carga do mês (MWh) · <Text style={[{ fontWeight: '700' }, tone(K.cargaDesv)]}>{K.cargaDesv == null ? '–' : pcs(K.cargaDesv)}</Text></Text>
          <Chart xml={chPar([{ l: 'Projetada', v: S.carga.proj, cor: '#9fb3c8' }, { l: 'Realizada', v: S.carga.real, cor: '#24476b' }], v => nf(v, 0))} />
          <Text style={[st.muted, { fontSize: 12 }]}>Faturado {S.fat.mes} ({S.cfg.un}) · <Text style={[{ fontWeight: '700' }, tone(K.fatDesv)]}>{K.fatDesv == null ? '–' : pcs(K.fatDesv)}</Text>{S.fat.diasReal != null ? ` · ${nf(S.fat.diasReal, 1)} dias faturados` : ''}</Text>
          <Chart xml={chPar([{ l: 'Projetado', v: S.fat.proj, cor: '#f6c98a' }, { l: 'Realizado', v: S.fat.real, cor: '#e58a35' }], v => nf(v, 0))} />
        </Bloco>
        <Bloco titulo="Clima" w={2} dica={`Sensação térmica média em SC: histórico, ano anterior e ${Y}. Os números são a posição de cada mês no ranking de ${S.clima.n} anos (1ª = mais quente).`}>
          {S.clima.prevTexto ? (
            <View style={{ backgroundColor: '#f3f6fa', borderRadius: 8, padding: 10, gap: 2 }}>
              <Text style={{ fontFamily: font, fontSize: 12, fontWeight: '700', color: c.navy }}>Previsão {S.clima.prevPeriodo}{S.clima.prevFonte ? ` · ${S.clima.prevFonte}` : ''}</Text>
              <Text style={[st.p, { fontSize: 13.5 }]}>{S.clima.prevTexto}{S.clima.prevEfeito != null ? <Text style={[{ fontWeight: '700' }, tone(S.clima.prevEfeito)]}>  Efeito estimado: {sg(S.clima.prevEfeito)}{nf(Math.abs(S.clima.prevEfeito), 0)} GWh</Text> : null}</Text>
            </View>
          ) : null}
          <Chart xml={chClima(S)} />
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Mercado livre" w={1} dica="Participação do ambiente de contratação livre (ACL) na energia faturada. Quase metade do mercado: cada migração reduz o mercado cativo.">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 130 }}><Chart xml={chDonut(S.acl.part)} /></View>
            <View style={{ gap: 6, flex: 1 }}>
              <Text style={{ fontFamily: font, fontSize: 12.5, color: c.mute }}><Text style={{ color: '#f2a516' }}>●</Text> Livre  <Text style={{ color: '#24476b' }}>●</Text> Cativo</Text>
              <Num l="vs mês anterior" v={S.acl.part != null && S.acl.partAnt != null ? `${sg(S.acl.part - S.acl.partAnt)}${nf(Math.abs(S.acl.part - S.acl.partAnt), 1)} p.p.` : '–'} />
              <Num l="Migrações no mês" v={S.acl.ucs == null ? '–' : `${nf(S.acl.ucs, 0)} UCs`} sub={S.acl.gwh == null ? undefined : `${nf(S.acl.gwh, 1)} GWh/ano`} />
            </View>
          </View>
        </Bloco>
        <Bloco titulo="Geração distribuída" w={1} dica="Micro e minigeração na área de concessão. O saldo de créditos é energia que ainda pode ser compensada e reduzir o faturamento.">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l="Potência instalada" v={S.gd.mw == null ? '–' : `${nf(S.gd.mw, 0)} MW`} sub={S.gd.mwMes == null ? undefined : `${sg(S.gd.mwMes)}${nf(Math.abs(S.gd.mwMes), 1)} MW no mês`} />
            <Num l="Energia compensada" v={S.gd.comp == null ? '–' : `${nf(S.gd.comp, 1)} GWh`} sub={S.gd.comp != null && S.gd.compProj ? `${pcs(S.gd.comp / S.gd.compProj - 1)} vs projetado` : undefined} />
            <Num l="Saldo de créditos" v={S.gd.saldo == null ? '–' : `${nf(S.gd.saldo / 1000, 0)} mil MWh`} sub={K.saldoRs != null ? `≈ R$ ${nf(K.saldoRs, 0)} mi` : undefined} />
            <Num l="Efeito no faturado" v={S.gd.efeito == null ? '–' : `${sg(S.gd.efeito)}${nf(Math.abs(S.gd.efeito), 1)} GWh`} vt={S.gd.efeito} />
          </View>
          {S.gd.reg.trim() ? <Text style={[st.p, { fontSize: 13, backgroundColor: '#f3f6fa', borderRadius: 8, padding: 8 }]}>{S.gd.reg}</Text> : null}
        </Bloco>
        <Bloco titulo="Economia" w={1} dica="Últimas divulgações e se o dado mexe na projeção de mercado.">
          {S.eco.filter(e => e.nome && (e.sc || e.br)).map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font, fontSize: 13, color: c.ink }}>{e.nome}</Text>
                <Text style={[st.muted, { fontSize: 11.5 }]}>{e.divulgacao}{e.efeito ? ` · ${e.efeito}` : ''}</Text>
              </View>
              <Text style={{ fontFamily: font, fontSize: 13, fontWeight: '700', color: c.ink, textAlign: 'right' }}>{e.sc ? `SC ${e.sc}` : ''}{e.sc && e.br ? '\n' : ''}{e.br ? <Text style={{ color: c.mute, fontWeight: '600' }}>BR {e.br}</Text> : null}</Text>
              {e.mexe === 'sim' ? <Tag fg="#fff" bg="#f2a516">mexe</Tag> : null}
            </View>
          ))}
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Riscos e alertas" w={1} dica="Pontos que podem exigir revisão do cenário de mercado.">
          {alertas.length ? alertas.map((a, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, padding: 8, borderRadius: 8, backgroundColor: a.revisao ? '#fbe4e2' : '#f3f6fa' }}>
              <Text style={{ color: a.revisao ? c.neg : c.mute, fontWeight: '700' }}>{a.revisao ? '⚠' : '•'}</Text>
              <Text style={[st.p, { fontSize: 13.5, flex: 1 }]}>{a.texto}</Text>
            </View>
          )) : <Text style={st.muted}>Nenhum alerta nesta semana.</Text>}
        </Bloco>
        <Bloco titulo="Próximos marcos" w={1} dica="Dados que saem nos próximos dias e podem mudar o próximo report.">
          {S.marcos.length ? S.marcos.map((m, i) => {
            const iso = /^\d{4}-\d{2}-\d{2}$/.test(m.data);
            return (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
                <View style={{ width: 44, alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingVertical: 3, borderLeftWidth: 3, borderLeftColor: '#f2a516' }}>
                  <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '700', color: c.ink }}>{iso ? m.data.slice(8, 10) : '–'}</Text>
                  <Text style={{ fontFamily: font, fontSize: 10, color: c.mute }}>{iso ? MS[Number(m.data.slice(5, 7)) - 1].toLowerCase() : m.data}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font, fontSize: 13.5, color: c.ink }}>{m.evento}</Text>
                  <Text style={[st.muted, { fontSize: 12 }]}>{m.relevancia}</Text>
                </View>
              </View>
            );
          }) : <Text style={st.muted}>Nenhum marco informado.</Text>}
        </Bloco>
        <Bloco titulo="Evolução semana a semana" w={1} dica="Desvio projetado da receita do ano em cada report enviado. Mostra se a projeção está melhorando ou piorando.">
          {ptsDesv.length >= 2 ? <Chart xml={chSpark(ptsDesv, { cor: '#24476b', fmt: v => mm(v), zero: true, W: 360, H: 150 })} /> : <Text style={st.muted}>Aparece a partir do segundo report enviado.</Text>}
          {ptsContr.length >= 2 ? (
            <>
              <Text style={[st.muted, { fontSize: 12 }]}>Contratação (%)</Text>
              <Chart xml={chSpark(ptsContr, { cor: '#e58a35', fmt: v => nf(v, 1) + '%', W: 360, H: 120 })} />
            </>
          ) : null}
        </Bloco>
      </Grade>
    </>
  );
}
