// Página inicial: relatórios em elaboração e enviados, com o botão "Novo relatório".
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { router } from 'expo-router';
import { Relatorio, useApp } from '@/lib/store';
import { MF, MS, fmtD, mm, nf, pc, pcs, sg } from '@/lib/model';
import { chEvo } from '@/lib/charts';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Center, Sheet, Spinner, c, font, st, tone } from '@/components/ui';
import { Tag, quando } from '@/components/Meta';

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pDate = (d: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const isoWeek = (dt: Date) => { const d = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())); const k = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - k); const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((+d - +y0) / 864e5 + 1) / 7); };
const dias = (a: string, b: string) => { const x = pDate(a), y = pDate(b); return x && y ? Math.round((+x - +y) / 864e5) : 0; };
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const Stat = ({ l, v, s, last }: { l: string; v: string; s?: string; last?: boolean }) => (
  <View style={{ flexBasis: 150, flexGrow: 1, padding: 16, borderRightWidth: last ? 0 : 1, borderColor: c.line }}>
    <Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text>
    <Text style={{ fontFamily: font, fontSize: 24, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }}>{v}</Text>
    {s ? <Text style={[st.muted, { fontSize: 12.5 }]}>{s}</Text> : null}
  </View>
);

export default function Relatorios() {
  const { relatorios, listaPronta, user, isMaster, pendente, areaAntiga, criar, excluir, estadoDe } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 720;
  const [novo, setNovo] = useState<{ base?: string } | null>(null);
  const [confirmar, setConfirmar] = useState<Relatorio | null>(null);
  const [armed, setArmed] = useState('');
  const [q, setQ] = useState('');
  const [evoW, setEvoW] = useState(0);
  const [erro, setErro] = useState('');

  const elaboracao = relatorios.filter(r => r.status === 'elaboracao').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const enviados = useMemo(() => relatorios.filter(r => r.status === 'enviado').sort((a, b) => (b.dataReport + b.enviadoAt).localeCompare(a.dataReport + a.enviadoAt)), [relatorios]);
  const ql = q.trim().toLowerCase();
  const lista = enviados.filter(r => !ql || `${r.titulo} ${r.nota} ${fmtD(r.dataReport)} ${MF[r.ref - 1] || ''} ${r.enviadoBy.name}`.toLowerCase().includes(ql));
  const pend = pendente ? relatorios.find(r => r.id === pendente) : undefined;

  if (!listaPronta) return <Center><Spinner /></Center>;

  const quem = (a: { uid: string; name: string }) => (a.uid && a.uid === user?.uid ? 'você' : a.name || 'alguém');
  const abrir = async (r: Relatorio) => {
    setErro('');
    if (r.origem === 'rascunho-antigo') {
      try { const id = await criar({ titulo: r.titulo, data: r.dataReport, ref: r.ref, base: r.id }); router.push({ pathname: '/relatorio/[id]', params: { id } }); }
      catch { setErro('Não foi possível converter o rascunho.'); }
      return;
    }
    if (pendente && pendente !== r.id) { setConfirmar(r); return; }
    router.push({ pathname: '/relatorio/[id]', params: { id: r.id } });
  };

  // Enviados: indicadores e evolução
  const asc = [...lista].reverse(), ultimo = lista[0];
  const gaps: number[] = [];
  for (let i = 1; i < asc.length; i++) { const d = dias(asc[i].dataReport, asc[i - 1].dataReport); if (d > 0) gaps.push(d); }
  const media = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const ha = ultimo ? dias(hojeISO(), ultimo.dataReport) : null;
  const evo = asc.filter(r => r.kpi.desv != null).slice(-26).map(r => ({ label: fmtD(r.dataReport).slice(0, 5), v: r.kpi.desv as number }));

  const linhasEnviados: React.ReactNode[] = [];
  let mesAtual = '';
  lista.forEach((r, i) => {
    const d = pDate(r.dataReport) || new Date(r.enviadoAt), mk = `${d.getFullYear()}-${d.getMonth()}`;
    if (mk !== mesAtual) {
      const qtd = lista.filter(x => { const dd = pDate(x.dataReport); return dd && dd.getFullYear() === d.getFullYear() && dd.getMonth() === d.getMonth(); }).length;
      linhasEnviados.push(<View key={'m' + mk} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 22, paddingLeft: 4 }}>
        <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink, textTransform: 'capitalize' }}>{MF[d.getMonth()]} {d.getFullYear()}</Text>
        <Text style={st.muted}>{qtd} {qtd > 1 ? 'envios' : 'envio'}</Text>
      </View>);
      mesAtual = mk;
    } else {
      const g = dias(lista[i - 1].dataReport, r.dataReport);
      if (g > 10) linhasEnviados.push(<View key={'g' + r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.line }} /><Text style={[st.muted, { fontSize: 12 }]}>{g} dias entre envios</Text><View style={{ flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.line }} />
      </View>);
    }
    const anterior = lista.slice(i + 1).find(x => x.kpi.desv != null), dd = anterior && r.kpi.desv != null ? r.kpi.desv - (anterior.kpi.desv as number) : null;
    linhasEnviados.push(
      <Card key={r.id} style={{ padding: 16, flexDirection: narrow ? 'column' : 'row', gap: 16, alignItems: narrow ? 'stretch' : 'center', marginTop: 10 }}>
        <View style={{ flexDirection: 'row', gap: 16, flex: 1, alignItems: 'center' }}>
          <View style={{ width: narrow ? 64 : 76, alignItems: 'center', borderRightWidth: 1, borderColor: c.line, paddingRight: 12 }}>
            <Text style={{ fontFamily: font, fontSize: narrow ? 24 : 30, fontWeight: '600', color: c.ink }}>{String(d.getDate()).padStart(2, '0')}</Text>
            <Text style={[st.muted, { fontSize: 12, textTransform: 'capitalize' }]}>{WD[d.getDay()]}</Text>
            <Text numberOfLines={1} style={{ marginTop: 5, fontFamily: font, fontSize: 11, fontWeight: '600', color: c.navy, backgroundColor: '#e8eef4', borderRadius: 99, paddingHorizontal: 6, overflow: 'hidden' }}>sem {isoWeek(d)}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: font, fontSize: 15.5, fontWeight: '600', color: c.ink }}>{r.titulo}</Text>
              {r.origem === 'relatorio' ? <Tag fg={c.navy} bg="#e8eef4">v{r.versaoAtual}</Tag> : <Tag fg={c.mute} bg={c.surf2}>formato antigo</Tag>}
            </View>
            {r.nota ? <Text style={st.muted}>{r.nota}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
              <Text style={st.muted}>Até <Text style={{ color: c.ink, fontWeight: '600' }}>{MS[r.ref - 1]}/{r.ano}</Text></Text>
              <Text style={st.muted}>Assertividade <Text style={{ color: c.ink, fontWeight: '600' }}>{r.kpi.acc != null ? pc(r.kpi.acc) : '–'}</Text></Text>
              <Text style={st.muted}>Desvio <Text style={[{ fontWeight: '600' }, tone(r.kpi.desv)]}>{r.kpi.desv != null ? mm(r.kpi.desv) : '–'}</Text></Text>
              <Text style={st.muted}>Mercado {r.ano} <Text style={{ color: c.ink, fontWeight: '600' }}>{r.kpi.merc != null ? nf(r.kpi.merc, 0) : '–'}</Text>{r.kpi.mercG != null ? ` (${pcs(r.kpi.mercG, 2)})` : ''}</Text>
              {dd != null && Math.abs(dd) >= 0.5 ? <Text style={st.muted}>vs anterior <Text style={[{ fontWeight: '600' }, tone(dd)]}>{sg(dd)}{nf(Math.abs(dd), 0)} MM</Text></Text> : null}
            </View>
            <Text style={[st.muted, { fontSize: 12 }]}>Enviado por {quem(r.enviadoBy)} {quando(r.enviadoAt)}{r.origem === 'relatorio' ? ` · criado por ${quem(r.createdBy)} ${quando(r.createdAt)}` : ''}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
          {r.origem === 'relatorio' ? <Btn small kind="pri" label="Abrir" onPress={() => abrir(r)} /> : null}
          <Btn small label="PDF" onPress={async () => { try { await exportPdf(await estadoDe(r)); } catch {} }} />
          <Btn small label="Usar como base" onPress={() => setNovo({ base: r.id })} />
        </View>
      </Card>,
    );
  });

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: 1040, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text style={[st.h2, { fontSize: 28 }]}>Relatórios</Text>
            <Text style={st.muted}>Relatórios em elaboração pela equipe e os já enviados, com todas as versões salvas.</Text>
          </View>
          <Btn kind="pri" label="+ Novo relatório" onPress={() => setNovo({})} style={{ minHeight: 44, paddingHorizontal: 18 }} />
        </View>

        {pend ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: '#fbeee2', borderColor: '#efc79f', borderWidth: 1, borderRadius: 10, padding: 12 }}>
            <Text style={[st.p, { fontSize: 14, flex: 1, minWidth: 220 }]}>Você tem alterações ainda não salvas em <Text style={{ fontWeight: '700' }}>“{pend.titulo}”</Text>.</Text>
            <Btn small kind="pri" label="Continuar editando" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: pend.id } })} />
          </View>
        ) : null}
        {areaAntiga && !relatorios.some(r => r.origem === 'relatorio' && r.createdBy.uid === user?.uid) ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: '#eef3f8', borderColor: '#d3e0ec', borderWidth: 1, borderRadius: 10, padding: 12 }}>
            <Text style={[st.p, { fontSize: 14, flex: 1, minWidth: 220 }]}>Os dados que estavam na sua área de trabalho (versão anterior do app) continuam guardados. Crie um relatório com eles para não perder nada.</Text>
            <Btn small kind="pri" label="Criar relatório com esses dados" onPress={() => setNovo({ base: 'area-antiga' })} />
          </View>
        ) : null}
        {erro ? <Text style={{ color: c.neg, fontFamily: font }}>{erro}</Text> : null}

        <Text style={{ fontFamily: font, fontSize: 18, fontWeight: '600', color: c.ink, marginTop: 6 }}>Em elaboração <Text style={st.muted}>({elaboracao.length})</Text></Text>
        {elaboracao.length ? elaboracao.map(r => (
          <Card key={r.id} style={[{ padding: 16, flexDirection: narrow ? 'column' : 'row', gap: 14, alignItems: narrow ? 'stretch' : 'center' }, pendente === r.id ? { borderColor: c.acc } : {}]}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }}>{r.titulo}</Text>
                <Tag fg="#9a5b14" bg="#fbeee2">Em elaboração</Tag>
                {r.origem === 'relatorio' ? <Tag fg={c.navy} bg="#e8eef4">v{r.versaoAtual}</Tag> : <Tag fg={c.mute} bg={c.surf2}>rascunho antigo</Tag>}
                {pendente === r.id ? <Tag fg="#fff" bg={c.acc}>suas alterações não salvas</Tag> : null}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
                <Text style={st.muted}>Report de <Text style={{ color: c.ink, fontWeight: '600' }}>{fmtD(r.dataReport)}</Text></Text>
                <Text style={st.muted}>Até <Text style={{ color: c.ink, fontWeight: '600' }}>{MS[r.ref - 1]}/{r.ano}</Text></Text>
                <Text style={st.muted}>Assertividade <Text style={{ color: c.ink, fontWeight: '600' }}>{r.kpi.acc != null ? pc(r.kpi.acc) : '–'}</Text></Text>
                <Text style={st.muted}>Desvio <Text style={[{ fontWeight: '600' }, tone(r.kpi.desv)]}>{r.kpi.desv != null ? mm(r.kpi.desv) : '–'}</Text></Text>
              </View>
              <Text style={[st.muted, { fontSize: 12 }]}>Criado por {quem(r.createdBy)} {quando(r.createdAt)} · Última modificação por {quem(r.updatedBy)} {quando(r.updatedAt)}</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Btn small kind="pri" label={r.origem === 'rascunho-antigo' ? 'Converter e abrir' : 'Abrir'} onPress={() => abrir(r)} />
              {isMaster && r.origem === 'relatorio' ? <Btn small kind={armed === r.id ? 'danger' : 'sec'} label={armed === r.id ? 'Confirmar exclusão' : 'Excluir'} onPress={() => {
                if (armed === r.id) { setArmed(''); excluir(r.id).catch(() => setErro('Não foi possível excluir.')); } else { setArmed(r.id); setTimeout(() => setArmed(a => (a === r.id ? '' : a)), 4000); }
              }} /> : null}
            </View>
          </Card>
        )) : (
          <Card style={{ padding: 28, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }}>Nenhum relatório em elaboração</Text>
            <Text style={[st.muted, { textAlign: 'center' }]}>Use “Novo relatório” para começar o próximo, já com os dados do último enviado.</Text>
          </Card>
        )}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14 }}>
          <Text style={{ fontFamily: font, fontSize: 18, fontWeight: '600', color: c.ink }}>Enviados <Text style={st.muted}>({enviados.length})</Text></Text>
          {enviados.length ? <TextInput value={q} onChangeText={setQ} placeholder="Buscar por data, mês ou observação" placeholderTextColor="#98a3ad" style={[st.inp, { width: narrow ? '100%' : 280 } as any]} /> : null}
        </View>
        {enviados.length ? (
          <>
            <Card style={{ overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderBottomWidth: evo.length > 1 ? 1 : 0, borderColor: c.line }}>
                <Stat l="Envios" v={String(lista.length)} />
                <Stat l="Último envio" v={ultimo ? fmtD(ultimo.dataReport).slice(0, 5) : '–'} s={ha == null ? '' : ha <= 0 ? 'hoje' : ha === 1 ? 'há 1 dia' : `há ${ha} dias`} />
                <Stat l="Intervalo médio" v={media == null ? '–' : `${media} dias`} />
                <Stat l="Assertividade no último" v={ultimo && ultimo.kpi.acc != null ? pc(ultimo.kpi.acc) : '–'} last />
              </View>
              {evo.length > 1 ? (
                <View style={{ padding: 16, paddingBottom: 8 }} onLayout={e => setEvoW(e.nativeEvent.layout.width - 32)}>
                  <Text style={[st.muted, { fontSize: 13, fontWeight: '600' }]}>Desvio projetado da receita no ano, a cada envio (R$ MM)</Text>
                  {evoW > 0 ? <SvgXml xml={chEvo(evo, evoW, 180, { ink: c.navy, mute: c.mute, line: c.line, pos: c.pos, neg: c.neg, surf: c.surf })} width={evoW} height={180} /> : <View style={{ height: 180 }} />}
                </View>
              ) : null}
            </Card>
            {linhasEnviados}
            {!lista.length ? <Text style={[st.muted, { textAlign: 'center', padding: 20 }]}>Nenhum envio encontrado para essa busca.</Text> : null}
          </>
        ) : (
          <Card style={{ padding: 28, alignItems: 'center' }}><Text style={st.muted}>Nenhum relatório enviado ainda.</Text></Card>
        )}
      </View>

      <NovoRelatorio aberto={!!novo} baseInicial={novo?.base} onClose={() => setNovo(null)} />
      <Sheet open={!!confirmar} onClose={() => setConfirmar(null)} title="Você tem alterações não salvas">
        <Text style={st.muted}>Há alterações suas ainda não salvas em “{pend?.titulo}”. Ao abrir “{confirmar?.titulo}”, elas serão descartadas.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Btn label="Voltar e salvar antes" onPress={() => { setConfirmar(null); if (pend) router.push({ pathname: '/relatorio/[id]', params: { id: pend.id } }); }} />
          <Btn label="Abrir mesmo assim" kind="danger" onPress={() => { const r = confirmar; setConfirmar(null); if (r) router.push({ pathname: '/relatorio/[id]', params: { id: r.id } }); }} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

function Opcao({ on, l, d, onPress }: { on: boolean; l: string; d: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[{ flexDirection: 'row', gap: 10, padding: 11, borderRadius: 10, borderWidth: 1, borderColor: c.line }, on && { borderColor: c.navy, backgroundColor: '#f2f6fa' }]}>
      <View style={[{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.line, marginTop: 1 }, on && { borderColor: c.navy, borderWidth: 5 }]} />
      <View style={{ flex: 1 }}><Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>{l}</Text><Text style={[st.muted, { fontSize: 12.5 }]}>{d}</Text></View>
    </Pressable>
  );
}

/** Janela "Novo relatório": título, data, período e de onde copiar os dados (padrão: último enviado). */
function NovoRelatorio({ aberto, baseInicial, onClose }: { aberto: boolean; baseInicial?: string; onClose: () => void }) {
  const { relatorios, criar, areaAntiga } = useApp();
  const enviados = relatorios.filter(r => r.status === 'enviado').sort((a, b) => (b.dataReport + b.enviadoAt).localeCompare(a.dataReport + a.enviadoAt));
  const outros = relatorios.filter(r => r.status === 'elaboracao' && r.origem === 'relatorio');
  const opcoes = [...enviados, ...outros];
  const [base, setBase] = useState('exemplo');
  const [titulo, setTitulo] = useState('');
  const [data, setData] = useState('');
  const [ref, setRef] = useState(10);
  const [verTodos, setVerTodos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [prep, setPrep] = useState(false);

  if (aberto && !prep) {
    const b = baseInicial ? opcoes.find(o => o.id === baseInicial) : enviados[0];
    setPrep(true); setErr(''); setVerTodos(false);
    setBase(baseInicial === 'area-antiga' ? 'area-antiga' : b ? b.id : 'exemplo');
    setRef(b ? b.ref : 10);
    setData(hojeISO());
    setTitulo(`Report ${fmtD(hojeISO())}`);
  }
  if (!aberto && prep) setPrep(false);

  const escolhida = opcoes.find(o => o.id === base);
  const visiveis = verTodos ? opcoes : opcoes.slice(0, 3);
  const escolher = (id: string) => { setBase(id); const o = opcoes.find(x => x.id === id); if (o) setRef(o.ref); };

  return (
    <Sheet open={aberto} onClose={onClose} title="Novo relatório">
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 12 }}>
        <Text style={st.muted}>O novo relatório começa como cópia dos dados escolhidos abaixo. Depois é só atualizar o que mudou na aba Dados.</Text>
        <Text style={st.lbl}>Usar os dados de</Text>
        {visiveis.map((o, i) => (
          <Opcao key={o.id} on={base === o.id} onPress={() => escolher(o.id)}
            l={`${o.status === 'enviado' && i === 0 ? 'Último enviado: ' : ''}${o.titulo}`}
            d={`${o.status === 'enviado' ? `Enviado ${quando(o.enviadoAt)}` : 'Em elaboração'} · até ${MS[o.ref - 1]}/${o.ano}${o.kpi.acc != null ? ` · assertividade ${pc(o.kpi.acc)}` : ''}`} />
        ))}
        {opcoes.length > 3 && !verTodos ? <Pressable onPress={() => setVerTodos(true)}><Text style={{ fontFamily: font, fontWeight: '600', color: c.navy }}>Ver todos os relatórios ({opcoes.length})</Text></Pressable> : null}
        {areaAntiga ? <Opcao on={base === 'area-antiga'} onPress={() => setBase('area-antiga')} l="Minha área de trabalho anterior" d="Os dados que você vinha preenchendo antes desta versão do app." /> : null}
        <Opcao on={base === 'exemplo'} onPress={() => setBase('exemplo')} l="Dados de exemplo" d="Números fictícios, só para testar." />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <View style={{ gap: 5, flexGrow: 2, flexBasis: 220 }}><Text style={st.lbl}>Título</Text><TextInput value={titulo} onChangeText={setTitulo} maxLength={120} style={st.inp} /></View>
          <View style={{ gap: 5, flexGrow: 1, flexBasis: 140 }}><Text style={st.lbl}>Data do report (AAAA-MM-DD)</Text><TextInput value={data} onChangeText={setData} style={st.inp} /></View>
        </View>
        <Text style={st.lbl}>Receita realizada até</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MS.map((m, i) => (
            <Pressable key={m} onPress={() => setRef(i + 1)} style={[{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: c.line }, ref === i + 1 && { backgroundColor: c.navy, borderColor: c.navy }]}>
              <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: ref === i + 1 ? '#fff' : c.ink }}>{m}</Text>
            </Pressable>
          ))}
        </View>
        {escolhida && ref !== escolhida.ref ? <Text style={[st.muted, { fontSize: 12.5 }]}>O relatório base ia até {MS[escolhida.ref - 1]}. Lembre de preencher o realizado dos meses novos na aba Dados.</Text> : null}
        {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Btn label="Cancelar" onPress={onClose} />
        <Btn label={busy ? 'Criando…' : 'Criar relatório'} kind="pri" disabled={busy} onPress={async () => {
          if (!titulo.trim()) { setErr('Dê um título ao relatório.'); return; }
          if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { setErr('Data no formato AAAA-MM-DD.'); return; }
          setBusy(true); setErr('');
          try { const id = await criar({ titulo: titulo.trim(), data, ref, base }); onClose(); router.push({ pathname: '/relatorio/[id]/dados', params: { id } }); }
          catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para criar relatórios.' : 'Não foi possível criar. Tente de novo.'); }
          setBusy(false);
        }} />
      </View>
    </Sheet>
  );
}
