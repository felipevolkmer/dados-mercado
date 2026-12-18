// Página inicial: painel da Diretoria com os números do report escolhido (por padrão, o último
// enviado), gráficos e explicações curtas e o botão do PDF completo. A lista fica na aba Relatórios.
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { Relatorio, STATUS_REL, nomeRel, useApp } from '@/lib/store';
import { MS, ReportState, cabecalhoTxt, calc, fmtD, mercVsV0, mm, mudancas, nf, pc, pcs, sg } from '@/lib/model';
import { compararV0, nomeV0 } from '@/lib/v0';
import { chClima, chDev, chDonut, chGauge, chPar, chSpark } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Center, Chart, Dropdown, Spinner, c, font, st, tone } from '@/components/ui';
import { Tag } from '@/components/Meta';
import { Avisos } from '@/components/ListaRelatorios';

export default function Painel() {
  const { relatorios, listaPronta, pode, perfil, estadoDe } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const [escolhido, setEscolhido] = useState('');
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
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, width: narrow ? '100%' : undefined }}>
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
        <Avisos onVerAguardando={() => router.push({ pathname: '/relatorios', params: { f: 'aprovacao' } })} />
        {erro ? <Text style={{ color: c.neg, fontFamily: font, backgroundColor: c.surf, padding: 10, borderRadius: 8 }}>{erro}</Text> : null}
        {!atual ? (
          <Bloco titulo="Painel" w={1}>
            <Text style={st.p}>{pode.criar ? 'O primeiro report semanal é aberto automaticamente na segunda-feira. Depois de aprovado, os números aparecem aqui.' : 'Assim que o primeiro report for aprovado e enviado, os números aparecem aqui.'}</Text>
          </Bloco>
        ) : !pronto ? <View style={{ backgroundColor: c.surf, borderRadius: 12, padding: 40 }}><Spinner /></View> : (
          <Indicadores S={pronto} r={atual} enviados={enviados} />
        )}

      </View>
    </ScrollView>
  );
}

/* ---------- cartões ---------- */
function Bloco({ titulo, dica, w, children, extra }: { titulo: string; dica?: string; w: 1 | 2 | 3; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <View style={[st.card, { padding: 16, gap: 10, flexGrow: w, flexShrink: 1, flexBasis: w === 1 ? 300 : w === 2 ? 560 : 900, minWidth: 0, maxWidth: '100%' }]}>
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

/* ---------- ícones e economia ---------- */
type TipoIcone = 'fabrica' | 'pib' | 'juros' | 'precos' | 'cambio' | 'varejo' | 'servicos' | 'grafico' | 'sol' | 'raio' | 'bateria' | 'fatura';
const ICONE_COR: Record<TipoIcone, [string, string]> = {
  fabrica: ['#24476b', '#e6edf5'], pib: ['#0e7f6e', '#e3f3f0'], juros: ['#8a4fbf', '#f1e9f8'], precos: ['#c2413f', '#f8e6e5'],
  cambio: ['#b7791f', '#fbf1e1'], varejo: ['#d0621f', '#fcebe0'], servicos: ['#3a6ea5', '#e6eef7'], grafico: ['#5d6b78', '#eef1f4'],
  sol: ['#d39b00', '#fdf3d6'], raio: ['#e58a35', '#fcebe0'], bateria: ['#0e7f6e', '#e3f3f0'], fatura: ['#24476b', '#e6edf5'],
};
const ICONE_PATH: Record<TipoIcone, string> = {
  fabrica: 'M3 21V10l6 4V10l6 4V5h3v16H3zm4-3h2v-2H7v2zm4 0h2v-2h-2v2zm4 0h2v-2h-2v2z',
  pib: 'M4 20h16v1.5H4zM5 17h3v-5H5zm5 0h3V9h-3zm5 0h3V5h-3z',
  juros: 'M7.5 10a2.5 2.5 0 110-5 2.5 2.5 0 010 5zm9 9a2.5 2.5 0 110-5 2.5 2.5 0 010 5zM6 19.5L18 4.5l1.2 1L7.2 20.5z',
  precos: 'M3 4h2.2l2.4 10.2h10.2L20 7H7.6l-.5-2H21.5l-3 11.2H6.4L4 6H3zm5 15.5a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0zm7 0a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0z',
  cambio: 'M4 8h11l-3-3 1.4-1.4L19 9.2l-5.6 5.6L12 13.4l3-3H4zm16 8H9l3 3-1.4 1.4L5 14.8l5.6-5.6L12 10.6l-3 3h11z',
  varejo: 'M6 7h12l1 14H5L6 7zm3 0a3 3 0 016 0h-1.6a1.4 1.4 0 00-2.8 0z',
  servicos: 'M9 5h6v2h5v12H4V7h5zm1.6 2h2.8V6.6h-2.8zM4 12h16v1.5H4z',
  grafico: 'M4 19h16v1.5H4zm1-3l4-5 4 3 6-8 1.2.9-7 9.3-4-3-3 3.9z',
  sol: 'M12 7a5 5 0 110 10 5 5 0 010-10zm-.8-5h1.6v3h-1.6zm0 17h1.6v3h-1.6zM2 11.2h3v1.6H2zm17 0h3v1.6h-3zM4.4 5.5l1.1-1.1 2.1 2.1-1.1 1.1zm12 12l1.1-1.1 2.1 2.1-1.1 1.1zm-12 1l2.1-2.1 1.1 1.1-2.1 2.1zm12-12l2.1-2.1 1.1 1.1-2.1 2.1z',
  raio: 'M13 2L4 14h6l-1 8 9-12h-6z',
  bateria: 'M7 4h3V2h4v2h3v18H7zm2 9h6v7H9z',
  fatura: 'M6 2h12v20l-3-2-3 2-3-2-3 2zm3 5v1.6h6V7zm0 4v1.6h6V11zm0 4v1.6h4V15z',
};
function Icone({ tipo, size = 40 }: { tipo: TipoIcone; size?: number }) {
  const [fg, bg] = ICONE_COR[tipo];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24"><Path d={ICONE_PATH[tipo]} fill={fg} /></Svg>
    </View>
  );
}
const tipoEco = (nome: string): TipoIcone => {
  const n = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /produc|industr/.test(n) ? 'fabrica' : /pib/.test(n) ? 'pib' : /selic|juros/.test(n) ? 'juros' : /ipca|infla|preco/.test(n) ? 'precos'
    : /cambio|dolar/.test(n) ? 'cambio' : /varejo|vendas/.test(n) ? 'varejo' : /servic/.test(n) ? 'servicos' : 'grafico';
};
const numEco = (t: string) => { const m = /[-–−+]?\s*\d+(?:[.,]\d+)?/.exec(t || ''); return m ? parseFloat(m[0].replace(/[–−]/, '-').replace(/\s/g, '').replace(',', '.')) : null; };

function Economia({ eco }: { eco: ReportState['eco'] }) {
  const itens = eco.filter(e => e.nome && (e.sc || e.br));
  if (!itens.length) return <Text style={st.muted}>Sem indicadores nesta semana.</Text>;
  const focus = (e: typeof itens[number]) => /focus/i.test(e.nome);
  const grupos = [
    { t: 'Atividade', l: itens.filter(e => !focus(e)) },
    { t: 'Expectativas · Focus (BCB)', l: itens.filter(focus) },
  ].filter(g => g.l.length);
  return (
    <View style={{ gap: 14 }}>
      {grupos.map(g => (
        <View key={g.t} style={{ gap: 8 }}>
          <Text style={{ fontFamily: font, fontSize: 12, fontWeight: '700', color: c.mute, textTransform: 'uppercase', letterSpacing: 0.6 }}>{g.t}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {g.l.map((e, i) => {
              const tipo = tipoEco(e.nome), ativ = !focus(e);
              const nSc = numEco(e.sc), nBr = numEco(e.br);
              const ef = e.efeito.trim(), efTom = /negativ|baixa|piora/i.test(ef) ? 'neg' : /positiv|alta|melhora/i.test(ef) ? 'pos' : null;
              const principal = e.sc ? { l: 'SC', v: e.sc, n: nSc } : { l: 'Brasil', v: e.br, n: nBr };
              const secundario = e.sc && e.br ? { l: 'Brasil', v: e.br, n: nBr } : null;
              const corV = (n: number | null) => (ativ && n != null ? (n < 0 ? c.neg : n > 0 ? c.pos : c.ink) : c.navy);
              return (
                <View key={i} style={{ flexBasis: ativ ? 230 : 175, flexGrow: 1, maxWidth: ativ ? 400 : 300, padding: 14, gap: 10, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: '#fff' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Icone tipo={tipo} size={36} />
                    <Text numberOfLines={2} style={{ flex: 1, fontFamily: font, fontSize: 13, fontWeight: '600', color: c.ink, lineHeight: 17 }}>{e.nome}</Text>
                    {e.mexe === 'sim' ? <Tag fg="#fff" bg="#f2a516">mexe</Tag> : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
                    <View>
                      <Text style={[st.muted, { fontSize: 11.5 }]}>{principal.l}</Text>
                      <Text style={{ fontFamily: font, fontSize: 24, fontWeight: '800', color: corV(principal.n), fontVariant: ['tabular-nums'] }}>{principal.v}</Text>
                    </View>
                    {secundario ? (
                      <View style={{ paddingBottom: 3 }}>
                        <Text style={[st.muted, { fontSize: 11.5 }]}>{secundario.l}</Text>
                        <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '700', color: corV(secundario.n), fontVariant: ['tabular-nums'] }}>{secundario.v}</Text>
                      </View>
                    ) : null}
                  </View>
                  {e.divulgacao || ef ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                      {e.divulgacao ? <Text style={[st.muted, { fontSize: 11.5 }]}>{e.divulgacao}</Text> : null}
                      {ef ? <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '600', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: 'hidden', color: efTom === 'neg' ? c.neg : efTom === 'pos' ? c.pos : c.mute, backgroundColor: efTom === 'neg' ? '#f8e6e5' : efTom === 'pos' ? '#e3f3f0' : '#eef1f4' }}>{ef}</Text> : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

function Indicadores({ S, r, enviados }: { S: ReportState; r: Relatorio; enviados: Relatorio[] }) {
  const K = calc(S), Y = S.cfg.ano, t = cabecalhoTxt(S), M = mercVsV0(S), mud = mudancas(S), dv0 = compararV0(S), lim = S.riscos.limite ?? 105, inf = S.riscos.limInf ?? 100;
  const hist = [...enviados].reverse().filter(x => x.dataReport <= r.dataReport);
  const ptsDesv = hist.filter(x => x.kpi.desv != null).map(x => ({ label: fmtD(x.dataReport).slice(0, 5), v: x.kpi.desv as number }));
  const ptsContr = hist.filter(x => x.kpi.contr != null).map(x => ({ label: fmtD(x.dataReport).slice(0, 5), v: x.kpi.contr as number }));
  const alertas = S.riscos.alertas.filter(a => a.texto.trim());
  return (
    <>
      <Grade>
        <Bloco titulo="Indicadores da semana" w={1}>
          <View style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#eef1f4', gap: 2 }}>
            <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Mercado {Y}</Text>
            <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{S.merc.ano == null ? '–' : `${nf(S.merc.ano, 0)} ${S.cfg.un}`}</Text>
            {M.orcAno != null ? <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Orçado ({M.nome}): <Text style={{ color: c.ink, fontWeight: '600' }}>{nf(M.orcAno, 0)} {S.cfg.un}</Text></Text> : null}
            {M.ano != null ? <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Desvio: <Text style={[{ fontWeight: '700' }, tone(M.ano)]}>{pcs(M.ano)}</Text></Text> : null}
          </View>
          <View style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
            <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Receita tarifária {Y}</Text>
            <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{t.receita}</Text>
          </View>
        </Bloco>
        <Bloco titulo="O que mudou nesta semana" w={1} extra={S.prev ? <Text style={[st.muted, { fontSize: 12 }]}>vs {fmtD(S.prev.cfg.data)}</Text> : null}
          dica={S.prev ? 'Indicadores que mudaram desde o report anterior. O resto segue sem alteração.' : 'Leitura da semana feita pela equipe.'}>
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

      {S.v0 ? (
        <Grade>
          <Bloco titulo={`Em relação ao ${nomeV0(S.v0.ano)}`} w={3} extra={<Text style={[st.muted, { fontSize: 12 }]}>premissas do orçamento · v{S.v0.versao}</Text>}
            dica={`Desvio de cada número do report em relação às premissas do ${nomeV0(S.v0.ano)}, calculado automaticamente.`}>
            {!dv0.length ? <Text style={st.muted}>Nenhum item preenchido nos dois lados para comparar.</Text> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
                {dv0.map(l => (
                  <View key={l.id} style={{ flexBasis: 360, flexGrow: 1, flexDirection: 'row', gap: 8, alignItems: 'baseline', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
                    <Text numberOfLines={2} style={{ flex: 1, fontFamily: font, fontSize: 13, color: c.ink }}>{l.nome}<Text style={{ color: c.mute }}>{'  '}{l.v0} → {l.atual}</Text></Text>
                    <Text style={{ fontFamily: font, fontSize: 13, fontWeight: '700', color: l.tom === 'bom' ? c.pos : l.tom === 'ruim' ? c.neg : '#b7791f' }}>{l.delta}</Text>
                  </View>
                ))}
              </View>
            )}
          </Bloco>
        </Grade>
      ) : null}

      <Grade>
        <Bloco titulo="Receita tarifária" w={2} dica={`Desvio de cada mês entre o realizado e o orçamento aprovado (R$ mi). O desvio do ano soma o realizado até ${MS[S.cfg.ref - 1].toLowerCase()} e a projeção dos meses seguintes.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l={`Desvio projetado ${Y}`} v={K.totOrc ? mm(K.desv) : '–'} vt={K.totOrc ? K.desv : null} sub={K.totOrc ? `${pcs(K.desvPct)} do orçamento` : undefined} big />
            <Num l="Assertividade" v={K.totOrc ? pc(K.acc) : '–'} sub={K.totOrc ? `orçado R$ ${nf(K.totOrc / 1000, 3)} bi` : undefined} big />
            <Num l={`Realizado até ${MS[S.cfg.ref - 1].toLowerCase()}`} v={K.orcYtd ? mm(K.ytd) : '–'} vt={K.orcYtd ? K.ytd : null} sub="vs orçamento no período" big />
          </View>
          <Chart xml={chDev(S)} />
        </Bloco>
        <Bloco titulo="Mercado de energia" w={1} dica={`Cenário oficial de mercado faturado${S.merc.aprovado ? ` (${S.merc.aprovado})` : ''}. ${M.ano != null || M.prox != null ? ` Orçado e desvio em relação ao ${M.nome}.` : ''}`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l={`${Y} · ${S.cfg.un}`} v={nf(S.merc.ano, 0)} sub={M.ano != null ? <>orçado {nf(M.orcAno, 0)}  <Var v={M.ano * 100} /></> : undefined} big />
            <Num l={`${Y + 1} · ${S.cfg.un}`} v={nf(S.merc.prox, 0)} sub={M.prox != null ? <>orçado {nf(M.orcProx, 0)}  <Var v={M.prox * 100} /></> : undefined} big />
          </View>
          {S.cenarios.some(x => x.gwh != null) ? (
            <View style={{ gap: 2 }}>
              <Text style={[st.muted, { fontSize: 12, marginTop: 4 }]}>Revisões do cenário de {Y} (variação vs {Y - 1})</Text>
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
        <Bloco titulo="Mercado livre" w={1} dica="Participação do ambiente de contratação livre (ACL) na energia faturada. Cada migração reduz o mercado cativo.">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, flexGrow: 1, justifyContent: 'center' }}>
            <View style={{ width: 150 }}><Chart xml={chDonut(S.acl.part)} /></View>
            <View style={{ gap: 10, flex: 1 }}>
              <Text style={{ fontFamily: font, fontSize: 12.5, color: c.mute }}><Text style={{ color: '#f2a516' }}>●</Text> Livre  <Text style={{ color: '#24476b' }}>●</Text> Cativo</Text>
              {S.acl.part != null && S.acl.partAnt != null ? <Num l="vs mês anterior" v={`${sg(S.acl.part - S.acl.partAnt)}${nf(Math.abs(S.acl.part - S.acl.partAnt), 1)} p.p.`} /> : null}
              {S.acl.ucs != null ? <Num l="Migrações no mês" v={`${nf(S.acl.ucs, 0)} UCs`} sub={S.acl.gwh == null ? undefined : `${nf(S.acl.gwh, 1)} GWh/ano`} /> : null}
              {S.acl.part == null && S.acl.ucs == null ? <Text style={st.muted}>Sem dados nesta semana.</Text> : null}
            </View>
          </View>
        </Bloco>
        <Bloco titulo="Geração distribuída" w={2} dica="Micro e minigeração na área de concessão. O saldo de créditos é energia que ainda pode ser compensada e reduzir o faturamento.">
          {(() => {
            const itens = [
              { ic: 'sol' as const, l: 'Potência instalada', v: S.gd.mw == null ? null : `${nf(S.gd.mw, 0)} MW`, sub: S.gd.mwMes == null ? undefined : `${sg(S.gd.mwMes)}${nf(Math.abs(S.gd.mwMes), 1)} MW no mês`, vt: undefined },
              { ic: 'raio' as const, l: 'Energia compensada', v: S.gd.comp == null ? null : `${nf(S.gd.comp, 1)} GWh`, sub: S.gd.comp != null && S.gd.compProj ? `${pcs(S.gd.comp / S.gd.compProj - 1)} vs projetado` : undefined, vt: undefined },
              { ic: 'bateria' as const, l: 'Saldo de créditos', v: S.gd.saldo == null ? null : `${nf(S.gd.saldo / 1000, 0)} mil MWh`, sub: K.saldoRs != null ? `≈ R$ ${nf(K.saldoRs, 0)} mi` : undefined, vt: undefined },
              { ic: 'fatura' as const, l: 'Efeito no faturado', v: S.gd.efeito == null ? null : `${sg(S.gd.efeito)}${nf(Math.abs(S.gd.efeito), 1)} GWh`, sub: undefined, vt: S.gd.efeito },
            ];
            const cheios = itens.filter(x => x.v != null), vazios = itens.filter(x => x.v == null);
            return <>
              {cheios.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {cheios.map(x => (
                    <View key={x.l} style={{ flexBasis: 260, flexGrow: 1, flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#f6f8fa' }}>
                      <Icone tipo={x.ic} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={[st.muted, { fontSize: 12 }]}>{x.l}</Text>
                        <Text style={[{ fontFamily: font, fontSize: 19, fontWeight: '700', color: c.ink, fontVariant: ['tabular-nums'] }, tone(x.vt)]}>{x.v}</Text>
                        {x.sub ? <Text style={[st.muted, { fontSize: 12 }]}>{x.sub}</Text> : null}
                      </View>
                    </View>
                  ))}
                </View>
              ) : <Text style={st.muted}>Sem dados nesta semana.</Text>}
              {cheios.length && vazios.length ? <Text style={[st.muted, { fontSize: 12 }]}>Não informado nesta semana: {vazios.map(x => x.l.toLowerCase()).join(', ')}.</Text> : null}
            </>;
          })()}
          {S.gd.reg.trim() ? <Text style={[st.p, { fontSize: 13, backgroundColor: '#f3f6fa', borderRadius: 8, padding: 8 }]}>{S.gd.reg}</Text> : null}
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Economia" w={3} dica="Últimas divulgações dos indicadores que mexem na projeção de mercado: atividade em SC e no Brasil e expectativas do Focus (BCB).">
          <Economia eco={S.eco} />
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
