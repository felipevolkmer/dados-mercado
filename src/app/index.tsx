// Página inicial: painel da Diretoria com os números do report escolhido (por padrão, o último
// enviado), gráficos e explicações curtas e o botão do PDF completo. A lista fica na aba Relatórios.
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { Relatorio, STATUS_REL, nomeRel, useApp } from '@/lib/store';
import { MS, ReportState, cabecalhoTxt, calc, fmtD, mercVsV0, metaContr, mm, mudancas, nf, pc, pcs, periodoRealizado, sg } from '@/lib/model';
import { LinhaV0, compararV0 } from '@/lib/v0';
import { textoFocus } from '@/lib/focus';
import { chClima, chDev, chDonut, chGauge, chPar } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Center, Chart, Dropdown, Spinner, c, font, st, tone } from '@/components/ui';
import { Avisos } from '@/components/ListaRelatorios';

export default function Painel() {
  const { relatorios, listaPronta, pode, perfil, estadoDe } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const [escolhido, setEscolhido] = useState('');
  const [S, setS] = useState<{ id: string; st: ReportState } | null>(null);
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState(false);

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
  const pdf = async () => { if (!pronto || gerando) return; setGerando(true); setErro(''); try { await exportPdf(pronto); } catch (e: any) { setErro(e?.message || 'Não foi possível gerar o PDF.'); } finally { setGerando(false); } };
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
              {atual ? nomeRel(atual) : 'Nenhum report ainda'}
              {atual && atual.status !== 'enviado' ? ` · ${STATUS_REL[atual.status].l.toLowerCase()}` : ''}
            </Text>
          </View>
          {atual ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, width: narrow ? '100%' : undefined }}>
              {semanais.length > 1 ? (
                <Dropdown label="Report" value={atual.id} minWidth={narrow ? 260 : 340} onChange={v => setEscolhido(v)}
                  options={semanais.filter(r => r.status === 'enviado' || pode.criar).map(r => ({ v: r.id, l: `${nomeRel(r)}${r.status !== 'enviado' ? ` (${STATUS_REL[r.status].l.toLowerCase()})` : ''}` }))} />
              ) : null}
              <Btn label={gerando ? 'Gerando PDF…' : narrow ? '↓ PDF completo' : '↓ Baixar PDF do relatório completo'} kind="pri" disabled={!pronto || gerando} onPress={pdf} style={{ backgroundColor: '#f2a516', borderColor: '#f2a516', minHeight: 44 }} />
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
          <Indicadores S={pronto} />
        )}

      </View>
    </ScrollView>
  );
}

/* ---------- cartões ---------- */
/** `coluna`: bloco dentro de uma coluna; a altura segue o conteúdo (a base de 300 valeria como altura e cortaria o gráfico). */
function Bloco({ titulo, dica, w, children, extra, coluna }: { titulo: string; dica?: string; w: 1 | 2 | 3; children: React.ReactNode; extra?: React.ReactNode; coluna?: boolean }) {
  return (
    <View style={[st.card, { padding: 16, gap: 10, flexGrow: w, flexShrink: 1, flexBasis: w === 1 ? 300 : w === 2 ? 560 : 900, minWidth: 0, maxWidth: '100%' }, coluna && { flexBasis: 'auto', flexShrink: 0 }]}>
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

/* ---------- ícones e economia ---------- */
type TipoIcone = 'fabrica' | 'pib' | 'juros' | 'precos' | 'cambio' | 'varejo' | 'servicos' | 'grafico' | 'sol' | 'raio' | 'bateria' | 'fatura' | 'contrato';
const ICONE_COR: Record<TipoIcone, [string, string]> = {
  fabrica: ['#24476b', '#e6edf5'], pib: ['#0e7f6e', '#e3f3f0'], juros: ['#8a4fbf', '#f1e9f8'], precos: ['#c2413f', '#f8e6e5'],
  cambio: ['#b7791f', '#fbf1e1'], varejo: ['#d0621f', '#fcebe0'], servicos: ['#3a6ea5', '#e6eef7'], grafico: ['#5d6b78', '#eef1f4'],
  sol: ['#d39b00', '#fdf3d6'], raio: ['#e58a35', '#fcebe0'], bateria: ['#0e7f6e', '#e3f3f0'], fatura: ['#24476b', '#e6edf5'],
  contrato: ['#8a4fbf', '#f1e9f8'],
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
  contrato: 'M5 2h10l4 4v16H5zm3 7v1.6h8V9zm0 4v1.6h8V13zm0 4v1.6h5V17z',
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

/** A mesma tabela da seção 4.1 do relatório; no celular, cada mês vira um bloco. */
function TabelaClima({ S, narrow }: { S: ReportState; narrow: boolean }) {
  const cols = ['Sensação térmica vs média', `Ranking (${S.clima.n} anos)`, 'Efeito no mercado'], meses = S.clima.meses.filter(m => m.mes.trim());
  if (!meses.length) return null;
  const cel = { fontFamily: font, fontSize: 13, color: c.ink }, cab = { fontFamily: font, fontSize: 12.5, fontWeight: '600' as const, color: '#fff' };
  return (
    <View style={{ marginTop: 4 }}>
      {!narrow ? (
        <View style={{ flexDirection: 'row', gap: 12, backgroundColor: c.navy, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 10 }}>
          <Text style={[cab, { flex: 1.1 }]}>Mês</Text>{cols.map((l, i) => <Text key={l} style={[cab, { flex: i === 2 ? 2 : 1.2 }]}>{l}</Text>)}
        </View>
      ) : null}
      {meses.map((m, k) => {
        const v = [m.sensacao, m.ranking, m.efeito];
        return narrow ? (
          <View key={k} style={{ paddingVertical: 8, gap: 2, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
            <Text style={[cel, { fontSize: 13.5, fontWeight: '700' }]}>{m.mes}</Text>
            {v.map((x, i) => (x.trim() ? <Text key={i} style={cel}><Text style={{ color: c.mute }}>{cols[i]}: </Text>{x}</Text> : null))}
          </View>
        ) : (
          <View key={k} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: '#eef1f4' }}>
            <Text style={[cel, { flex: 1.1, fontWeight: '600' }]}>{m.mes}</Text>{v.map((x, i) => <Text key={i} style={[cel, { flex: i === 2 ? 2 : 1.2 }]}>{x.trim() || '–'}</Text>)}
          </View>
        );
      })}
    </View>
  );
}

/** Comentário escrito na aba Dados: o mesmo texto que sai no relatório. Vazio não aparece. */
const Comentario = ({ texto }: { texto: string }) => (texto.trim() ? <Text style={[st.p, { fontSize: 13.5, lineHeight: 20, backgroundColor: '#f3f6fa', borderRadius: 8, padding: 10 }]}>{texto.trim()}</Text> : null);

/** Um cartão por indicador: valor atual em destaque, o orçado e o desvio. Premissas em texto vão em linha abaixo. */
const iconeOrc = (id: string): TipoIcone => (/^merc/.test(id) ? 'grafico' : /^(rec|pb)/.test(id) ? 'fatura' : id === 'gd-comp' ? 'raio' : id === 'gd-saldo' ? 'bateria'
  : /^gd/.test(id) ? 'sol' : /^acl/.test(id) ? 'cambio' : id === 'contr' ? 'contrato' : 'grafico');
function CartoesOrcamento({ linhas }: { linhas: LinhaV0[] }) {
  const num = linhas.filter(l => l.delta !== 'alterada'), txt = linhas.filter(l => l.delta === 'alterada');
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {num.map(l => {
          const [cor, fundo] = l.tom === 'bom' ? [c.pos, '#e3f3f0'] : l.tom === 'ruim' ? [c.neg, '#f8e6e5'] : [c.mute, '#eef1f4'];
          return (
            <View key={l.id} style={{ flexBasis: 250, flexGrow: 1, maxWidth: '100%', padding: 14, gap: 10, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: '#fff' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icone tipo={l.id.startsWith('eco') ? tipoEco(l.nome) : iconeOrc(l.id)} size={36} />
                <Text numberOfLines={2} style={{ flex: 1, fontFamily: font, fontSize: 13, fontWeight: '600', color: c.ink, lineHeight: 17 }}>{l.nome}</Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text style={{ fontFamily: font, fontSize: 22, fontWeight: '800', color: c.navy, fontVariant: ['tabular-nums'] }}>{l.atual}</Text>
                <Text style={[st.muted, { fontSize: 12.5 }]}>Orçado: {l.v0}</Text>
              </View>
              <Text style={{ alignSelf: 'flex-start', fontFamily: font, fontSize: 12.5, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, overflow: 'hidden', color: cor, backgroundColor: fundo }}>{l.delta === 'igual' ? 'igual ao orçado' : l.delta}</Text>
            </View>
          );
        })}
      </View>
      {txt.map(l => <Text key={l.id} style={[st.p, { fontSize: 13 }]}><Text style={{ fontWeight: '700' }}>{l.nome}:</Text> {l.atual} <Text style={{ color: c.mute }}>(orçado: {l.v0})</Text></Text>)}
    </View>
  );
}

function Indicadores({ S }: { S: ReportState }) {
  const K = calc(S), Y = S.cfg.ano, t = cabecalhoTxt(S), M = mercVsV0(S), meta = metaContr(S), varProx = S.merc.prox != null && S.merc.ano ? S.merc.prox / S.merc.ano - 1 : null, mud = mudancas(S), dv0 = compararV0(S), lim = S.riscos.limite ?? 105, inf = S.riscos.limInf ?? 100;
  // Receita e clima, um embaixo do outro: mesma largura e meses alinhados (no celular, proporção mais alta para o texto ficar legível).
  const { width } = useWindowDimensions(), tam = width < 760 ? { W: 720, H: 330 } : { W: 1000, H: 300 };
  return (
    <>
      <Grade>
        <Bloco titulo="Indicadores da semana" w={1}>
          <View style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#eef1f4', gap: 2 }}>
            <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Mercado {Y}</Text>
            <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{S.merc.ano == null ? '–' : `${nf(S.merc.ano, 0)} ${S.cfg.un}`}</Text>
            {M.txtAno ? <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{M.txtAno}</Text> : null}
          </View>
          <View style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#eef1f4', gap: 2 }}>
            <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Mercado {Y + 1}</Text>
            <Text style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{S.merc.prox == null ? '–' : `${nf(S.merc.prox, 0)} ${S.cfg.un}`}</Text>
            {varProx != null ? <Text style={{ fontFamily: font, fontSize: 13, color: c.mute }}>Em relação ao mercado {Y}: <Text style={[{ fontWeight: '700' }, tone(varProx)]}>{pcs(varProx)}</Text></Text> : null}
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
        {/* Contratação e Parcela B são itens diferentes: um quadro para cada, um embaixo do outro. */}
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, maxWidth: '100%', gap: 16 }}>
          <Bloco titulo="Contratação" w={1} coluna dica={meta != null ? `Meta estabelecida pelo Conselho de Administração: ${nf(meta, 1)}%` : undefined}>
            <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center' }}><Chart xml={chGauge(S.riscos.contr, inf, lim)} /></View>
          </Bloco>
          {S.riscos.pb != null ? (
            <View style={[st.card, { padding: 16, gap: 6 }]}>
              <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '700', color: c.ink }}>Parcela B + perdas</Text>
              <Text style={[{ fontFamily: font, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }, tone(S.riscos.pb)]}>{mm(S.riscos.pb)}</Text>
              <Text style={[st.muted, { fontSize: 12.5 }]}>em relação ao orçamento{S.riscos.pbPeriodo ? ` (${S.riscos.pbPeriodo})` : ''}</Text>
            </View>
          ) : null}
        </View>
      </Grade>

      {dv0.length ? (
        <Grade>
          <Bloco titulo="Em relação ao orçamento aprovado" w={3}>
            <CartoesOrcamento linhas={dv0} />
          </Bloco>
        </Grade>
      ) : null}

      <Grade>
        <Bloco titulo="Receita tarifária" w={3} dica={`Desvio de cada mês entre o realizado e o orçamento aprovado (R$ mi). O desvio do ano soma o realizado até ${MS[S.cfg.ref - 1].toLowerCase()} e a projeção dos meses seguintes.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Num l={`Desvio projetado ${Y}`} v={K.totOrc ? mm(K.desv) : '–'} vt={K.totOrc ? K.desv : null} sub={K.totOrc ? `${pcs(K.desvPct)} do orçamento` : undefined} big />
            <Num l="Assertividade" v={K.totOrc ? pc(K.acc) : '–'} sub={K.totOrc ? `orçado R$ ${nf(K.totOrc / 1000, 3)} bi` : undefined} big />
            <Num l={`Realizado até ${MS[S.cfg.ref - 1].toLowerCase()}`} v={K.orcYtd ? mm(K.ytd) : '–'} vt={K.orcYtd ? K.ytd : null} sub="vs orçamento no período" big />
          </View>
          <Chart xml={chDev(S, tam)} />
          <Comentario texto={S.rec.obs} />
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Clima" w={3}>
          <Text style={{ fontFamily: font, fontSize: 13.5, fontWeight: '600', color: c.navy }}>Sensação térmica média – Santa Catarina</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 }}>
            {([['Média histórica', '#9a9a9a', true, S.clima.hist], [String(Y), '#e02424', false, S.clima.atu]] as const).filter(x => x[3].some(v => v != null)).map(([l, cor, dash]) => (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={{ width: 24, borderTopWidth: 3, borderColor: cor, borderStyle: dash ? 'dashed' : 'solid' }} />
                <Text style={{ fontFamily: font, fontSize: 13, fontWeight: '600', color: c.ink }}>{l}</Text>
              </View>
            ))}
          </View>
          <Chart xml={chClima(S, tam)} />
          <Text style={[st.muted, { fontSize: 12.5, lineHeight: 18 }]}>Cada ponto é a sensação térmica média do mês, em °C. O número ao lado é o ranking: compara o mês com o mesmo mês dos {S.clima.n} anos do histórico ({S.clima.ini}–{Y}), da maior para a menor sensação térmica. Exemplo: em março, 1ª é o março mais quente dos {S.clima.n} anos; {S.clima.n}ª, o mais ameno.</Text>
          <TabelaClima S={S} narrow={width < 760} />
        </Bloco>
      </Grade>

      <Grade>
        <Bloco titulo="Realizado x projetado" w={3} dica={`Carga acumulada de ${periodoRealizado(S)} (último mês realizado) e mercado faturado só no último mês, contra a projeção do cenário oficial.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 32, rowGap: 12 }}>
            <View style={{ flexBasis: 280, flexGrow: 1, maxWidth: 560, gap: 6 }}>
              <Text style={[st.muted, { fontSize: 12 }]}>Carga acumulada jan–{MS[S.cfg.ref - 1].toLowerCase()}/{String(Y).slice(2)} (GWh) · <Text style={[{ fontWeight: '700' }, tone(K.cargaDesv)]}>{K.cargaDesv == null ? '–' : pcs(K.cargaDesv)}</Text></Text>
              <Chart xml={chPar([{ l: 'Projetada', v: S.carga.proj, cor: '#9fb3c8' }, { l: 'Realizada', v: S.carga.real, cor: '#24476b' }], v => nf(v, 0))} />
            </View>
            <View style={{ flexBasis: 280, flexGrow: 1, maxWidth: 560, gap: 6 }}>
              <Text style={[st.muted, { fontSize: 12 }]}>Faturado no mês, {S.fat.mes} ({S.cfg.un}) · <Text style={[{ fontWeight: '700' }, tone(K.fatDesv)]}>{K.fatDesv == null ? '–' : pcs(K.fatDesv)}</Text>{S.fat.diasReal != null ? ` · ${nf(S.fat.diasReal, 1)} dias faturados` : ''}</Text>
              <Chart xml={chPar([{ l: 'Projetado', v: S.fat.proj, cor: '#f6c98a' }, { l: 'Realizado', v: S.fat.real, cor: '#e58a35' }], v => nf(v, 0))} />
            </View>
          </View>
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
          <Comentario texto={S.acl.obs} />
        </Bloco>
        {S.gd.mw != null || S.gd.comp != null || S.gd.saldo != null || S.gd.reg.trim() ? <Bloco titulo="Geração distribuída" w={2} dica={`Micro e minigeração na área de concessão.${S.gd.saldo != null ? ' O saldo de créditos é energia que ainda pode ser compensada e reduzir o faturamento.' : ''}`}>
          {(() => {
            const itens = [
              { ic: 'sol' as const, l: 'Potência instalada de GD', v: S.gd.mw == null ? null : `${nf(S.gd.mw, 0)} MW`, sub: S.gd.mwMes == null ? undefined : `${sg(S.gd.mwMes)}${nf(Math.abs(S.gd.mwMes), 1)} MW no mês`, vt: undefined },
              { ic: 'raio' as const, l: 'Energia compensada', v: S.gd.comp == null ? null : `${nf(S.gd.comp, 1)} GWh`, sub: S.gd.comp != null && S.gd.compProj ? `${pcs(S.gd.comp / S.gd.compProj - 1)} vs projetado` : undefined, vt: undefined },
              { ic: 'bateria' as const, l: 'Saldo de créditos', v: S.gd.saldo == null ? null : `${nf(S.gd.saldo / 1000, 0)} mil MWh`, sub: K.saldoRs != null ? `≈ R$ ${nf(K.saldoRs, 0)} mi` : undefined, vt: undefined },
              { ic: 'grafico' as const, l: 'Efeito potencial sobre o mercado anual', v: K.efeitoPot == null ? null : pcs(K.efeitoPot, 2), sub: `quanto o mercado ${Y} diminuiria se todos os créditos fossem consumidos`, vt: undefined },
            ];
            const cheios = itens.filter(x => x.v != null); // o que não foi informado não aparece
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
              ) : null}
            </>;
          })()}
          <Comentario texto={S.gd.reg} />
        </Bloco> : null}
      </Grade>

      <Grade>
        <Bloco titulo="Economia" w={3} dica={`Últimas divulgações dos indicadores que mexem na projeção de mercado: atividade em SC e no Brasil e expectativas do Focus (BCB). ${textoFocus(S)}`.trim()}>
          <Economia eco={S.eco} />
        </Bloco>
      </Grade>

    </>
  );
}
