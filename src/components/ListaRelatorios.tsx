// Lista de relatórios (cards dos modelos e tabela com filtros) e avisos da semana.
// É a página da aba Relatórios (src/app/relatorios.tsx).
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Relatorio, STATUS_REL, StatusRel, nomeRel, useApp } from '@/lib/store';
import { MF, MS, ReportState, fmtD, isoHoje, nomeReport, pc, quintaDe, segundaDe, semanaIso, somaDias } from '@/lib/model';
import { MODELOS, Modelo, modeloDe } from '@/modelos';
import { baixarArquivo, escolherArquivo, podeBaixar } from '@/lib/arquivo';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Center, DateField, Dropdown, Sheet, Spinner, c, font, st } from '@/components/ui';
import { Avatar, Tag, quando } from '@/components/Meta';

const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const POR_PAGINA = 10;
type Filtro = 'todos' | StatusRel;

export function ListaRelatorios({ embutido = false, filtroInicial = 'todos' }: { embutido?: boolean; filtroInicial?: Filtro }) {
  const { relatorios, listaPronta, user, pode, pendente, criar, excluir, estadoDe } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 900;
  const [novo, setNovo] = useState<{ modelo: string; semanal?: boolean } | null>(null);
  const [confirmar, setConfirmar] = useState<Relatorio | null>(null);
  const [armed, setArmed] = useState('');
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [modelo, setModelo] = useState('');
  const [meus, setMeus] = useState(false);
  const [ano, setAno] = useState('');
  const [mes, setMes] = useState('');
  const [pagina, setPagina] = useState(0);
  const [erro, setErro] = useState('');

  const ordenados = useMemo(() => [...relatorios].sort((a, b) => (b.updatedAt || b.enviadoAt).localeCompare(a.updatedAt || a.enviadoAt)), [relatorios]);
  const ql = q.trim().toLowerCase();
  const anos = [...new Set(relatorios.map(r => r.dataReport.slice(0, 4)).filter(a => /^\d{4}$/.test(a)))].sort().reverse();
  const base = ordenados.filter(r => (!modelo || r.modelo === modelo) && (!meus || r.createdBy.uid === user?.uid)
    && (!ano || r.dataReport.slice(0, 4) === ano) && (!mes || r.dataReport.slice(5, 7) === mes)
    && (!ql || `${nomeRel(r)} ${r.nota} ${fmtD(r.dataReport)} ${r.createdBy.name} ${r.updatedBy.name} ${modeloDe(r.modelo).nome}`.toLowerCase().includes(ql)));
  const conta = (f: Filtro) => base.filter(r => f === 'todos' || r.status === f).length;
  const lista = base.filter(r => filtro === 'todos' || r.status === filtro);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pg = Math.min(pagina, paginas - 1);
  const visiveis = lista.slice(pg * POR_PAGINA, pg * POR_PAGINA + POR_PAGINA);
  const pend = pendente ? relatorios.find(r => r.id === pendente) : undefined;
  const hoje = isoHoje();

  if (!listaPronta) return <Center><Spinner /></Center>;

  /** Prazo de emissão (quinta-feira da semana) dos reports ainda não enviados. */
  const prazo = (r: Relatorio) => {
    if (r.status === 'enviado' || !r.semana) return null;
    const q = quintaDe(r.semana);
    return hoje > q ? { txt: `Emissão atrasada (prazo ${fmtD(q)})`, cor: c.neg } : hoje === q ? { txt: 'Emissão hoje', cor: c.acc } : { txt: `Emissão até ${fmtD(q)}`, cor: c.mute };
  };
  const quem = (a: { uid: string; name: string }) => (a.uid && a.uid === user?.uid ? 'Você' : a.name || 'Alguém');
  const mudar = (fn: () => void) => { fn(); setPagina(0); };
  const abrir = async (r: Relatorio) => {
    setErro('');
    if (r.origem === 'rascunho-antigo') {
      try { const id = await criar({ titulo: r.titulo, data: r.dataReport, ref: r.ref, base: r.id }); router.push({ pathname: '/relatorio/[id]', params: { id } }); }
      catch { setErro('Não foi possível converter o rascunho.'); }
      return;
    }
    if (pendente && pendente !== r.id && pode.editar(relatorios.find(x => x.id === pendente) || null)) { setConfirmar(r); return; }
    router.push({ pathname: '/relatorio/[id]', params: { id: r.id } });
  };
  const pdf = async (r: Relatorio) => { try { await exportPdf(await estadoDe(r)); } catch (e: any) { setErro(e?.message || 'Não foi possível gerar o PDF.'); } };
  const apagar = (r: Relatorio) => {
    if (armed === r.id) { setArmed(''); excluir(r.id).catch(() => setErro('Não foi possível excluir.')); }
    else { setArmed(r.id); setTimeout(() => setArmed(a => (a === r.id ? '' : a)), 4000); }
  };

  const acoes = (r: Relatorio) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
      {<Btn small kind={pode.editar(r) ? 'pri' : 'sec'} label={r.origem === 'rascunho-antigo' ? 'Converter' : pode.editar(r) ? 'Editar' : 'Abrir'} onPress={() => abrir(r)} />}
      {r.origem !== 'rascunho-antigo' ? <Btn small label="PDF" onPress={() => pdf(r)} /> : null}
      {pode.excluir(r) ? <Btn small kind={armed === r.id ? 'danger' : 'ghost'} label={armed === r.id ? 'Confirmar' : 'Excluir'} onPress={() => apagar(r)} /> : null}
    </View>
  );
  const status = (r: Relatorio) => {
    const x = STATUS_REL[r.status];
    return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}><Tag fg={x.fg} bg={x.bg}>{x.l}</Tag>{pendente === r.id ? <Tag fg="#fff" bg={c.acc}>não salvo</Tag> : null}</View>;
  };
  const nome = (r: Relatorio) => {
    const p = prazo(r);
    return (
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Text numberOfLines={2} style={{ fontFamily: font, fontSize: 14.5, fontWeight: '600', color: c.ink }}>{nomeRel(r)}</Text>
        <Text style={[st.muted, { fontSize: 12.5 }]}>v{r.versaoAtual}{r.automatico ? ' · aberto automaticamente' : ''}{r.kpi.acc != null ? ` · assertividade ${pc(r.kpi.acc)}` : ''}</Text>
        {p ? <Text style={{ fontFamily: font, fontSize: 12, fontWeight: '700', color: p.cor }}>{p.txt}</Text> : null}
      </View>
    );
  };
  const pessoa = (a: { uid: string; name: string }, sub?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <Avatar nome={a.name} />
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: font, fontSize: 13.5, color: c.ink }}>{quem(a)}</Text>
        {sub ? <Text numberOfLines={1} style={[st.muted, { fontSize: 12 }]}>{sub}</Text> : null}
      </View>
    </View>
  );
  const COL = { nome: 2.6, modelo: 1.4, status: 1.2, autor: 1.6, mod: 1.8, data: 1 };
  const LARG_ACOES = 236;

  return (
    <Moldura embutido={embutido} narrow={narrow}>
      <View style={{ width: '100%', maxWidth: embutido ? undefined : 1180, gap: 16 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          {embutido ? <Text style={[st.muted, { flexShrink: 1 }]}>{pode.criar ? 'Modelos disponíveis e todos os relatórios da equipe, do rascunho ao envio.' : 'Relatórios aprovados e enviados.'}</Text> : <View style={{ gap: 4, flexShrink: 1 }}>
            <Text style={[st.h2, { fontSize: 28 }]}>Relatórios</Text>
            <Text style={st.muted}>{pode.criar ? 'Modelos disponíveis e todos os relatórios da equipe, do rascunho ao envio.' : 'Relatórios aprovados e enviados.'}</Text>
          </View>}
          {pode.criar ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Btn label="+ Report semanal" onPress={() => setNovo({ modelo: modelo || MODELOS[0].id, semanal: true })} style={{ minHeight: 44, paddingHorizontal: 16 }} />
              <Btn kind="pri" label="+ Relatório extraordinário" onPress={() => setNovo({ modelo: modelo || MODELOS[0].id })} style={{ minHeight: 44, paddingHorizontal: 18 }} />
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {MODELOS.map(m => <CardModelo key={m.id} m={m} on={modelo === m.id} rels={relatorios.filter(r => r.modelo === m.id)} onPress={() => mudar(() => setModelo(modelo === m.id ? '' : m.id))} onNovo={pode.criar ? () => setNovo({ modelo: m.id }) : undefined} />)}
          <View style={{ flexBasis: 240, flexGrow: 1, maxWidth: narrow ? undefined : 280, minHeight: narrow ? 0 : 190, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#c5ced8', borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 6 }}>
            <Text style={{ fontFamily: font, fontSize: 26, color: '#9aa6b2' }}>+</Text>
            <Text style={{ fontFamily: font, fontWeight: '600', color: c.mute }}>Novos modelos</Text>
            <Text style={[st.muted, { fontSize: 12.5, textAlign: 'center' }]}>Os próximos tipos de relatório vão aparecer aqui.</Text>
          </View>
        </View>

        {!embutido ? <Avisos onVerAguardando={() => mudar(() => setFiltro('aprovacao'))} /> : null}
        {erro ? <Text style={{ color: c.neg, fontFamily: font }}>{erro}</Text> : null}

        <Card style={{ overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 14, paddingBottom: 8 }}>
            {pode.criar ? (['todos', 'rascunho', 'aprovacao', 'enviado'] as Filtro[]).map(k => (
              <Chip key={k} on={filtro === k} onPress={() => mudar(() => setFiltro(k))} label={`${k === 'todos' ? 'Todos' : k === 'enviado' ? 'Enviados' : STATUS_REL[k].l} (${conta(k)})`} />
            )) : <Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>Enviados ({conta('todos')})</Text>}
            {pode.criar ? <Chip on={meus} onPress={() => mudar(() => setMeus(!meus))} label="Criados por mim" /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 14, borderBottomWidth: 1, borderColor: c.line }}>
            <Dropdown label="Modelo" value={modelo} onChange={v => mudar(() => setModelo(v))} minWidth={190}
              options={[{ v: '', l: 'Todos os modelos' }, ...MODELOS.map(m => ({ v: m.id, l: m.nome }))]} />
            <Dropdown label="Ano" value={ano} onChange={v => mudar(() => setAno(v))} minWidth={140}
              options={[{ v: '', l: 'Todos os anos' }, ...anos.map(a => ({ v: a, l: a }))]} />
            <Dropdown label="Mês" value={mes} onChange={v => mudar(() => setMes(v))} minWidth={160}
              options={[{ v: '', l: 'Todos os meses' }, ...MF.map((m, i) => ({ v: String(i + 1).padStart(2, '0'), l: m.charAt(0).toUpperCase() + m.slice(1) }))]} />
            {modelo || ano || mes ? <Pressable onPress={() => mudar(() => { setModelo(''); setAno(''); setMes(''); })} hitSlop={6}><Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: c.navy }}>Limpar filtros</Text></Pressable> : null}
            <TextInput value={q} onChangeText={t => mudar(() => setQ(t))} placeholder="Buscar por título, data ou pessoa" placeholderTextColor="#98a3ad" style={[st.inp, { flexGrow: 1, minWidth: 200, maxWidth: narrow ? undefined : 300, marginLeft: narrow ? 0 : 'auto' } as any]} />
          </View>

          {!narrow && visiveis.length ? (
            <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 18, paddingVertical: 11, borderBottomWidth: 1.5, borderColor: c.navy, backgroundColor: c.surf2 }}>
              <Th f={COL.nome}>Relatório</Th><Th f={COL.modelo}>Modelo</Th><Th f={COL.status}>Status</Th><Th f={COL.autor}>Criado por</Th><Th f={COL.mod}>Última modificação</Th><Th f={COL.data}>Data</Th><View style={{ width: LARG_ACOES }} />
            </View>
          ) : null}

          {visiveis.map((r, i) => narrow ? (
            <View key={r.id} style={{ padding: 14, gap: 10, borderTopWidth: i ? 1 : 0, borderColor: c.line, backgroundColor: pendente === r.id ? '#fffaf4' : undefined }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}><View style={{ flex: 1 }}>{nome(r)}</View><Text style={{ fontFamily: font, fontSize: 13, fontWeight: '700', color: c.ink }}>{fmtD(r.dataReport)}</Text></View>
              <Text style={[st.muted, { fontSize: 12.5 }]}>Modelo: <Text style={{ color: c.ink, fontWeight: '600' }}>{modeloDe(r.modelo).nome}</Text></Text>
              {status(r)}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{pessoa(r.createdBy, 'criou')}{pessoa(r.updatedBy, `modificou ${quando(r.updatedAt)}`)}</View>
              {acoes(r)}
            </View>
          ) : (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.line, backgroundColor: pendente === r.id ? '#fffaf4' : undefined }}>
              <View style={{ flex: COL.nome }}>{nome(r)}</View>
              <Text style={{ flex: COL.modelo, fontFamily: font, fontSize: 13.5, color: c.ink }}>{modeloDe(r.modelo).nome}</Text>
              <View style={{ flex: COL.status }}>{status(r)}</View>
              <View style={{ flex: COL.autor }}>{pessoa(r.createdBy, quando(r.createdAt).replace(/^em /, ''))}</View>
              <View style={{ flex: COL.mod }}>{pessoa(r.updatedBy, quando(r.updatedAt).replace(/^em /, ''))}</View>
              <Text style={{ flex: COL.data, fontFamily: font, fontSize: 13.5, fontWeight: '700', color: c.ink, fontVariant: ['tabular-nums'] }}>{fmtD(r.dataReport)}</Text>
              <View style={{ width: LARG_ACOES }}>{acoes(r)}</View>
            </View>
          ))}
          {!visiveis.length ? (
            <View style={{ padding: 32, alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }}>{relatorios.length ? 'Nenhum relatório com esses filtros' : pode.criar ? 'Nenhum relatório ainda' : 'Nenhum relatório enviado ainda'}</Text>
              {pode.criar && !relatorios.length ? <Text style={st.muted}>Use “Novo relatório” para começar.</Text> : null}
            </View>
          ) : null}

          {paginas > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6, padding: 14, borderTopWidth: 1, borderColor: c.line }}>
              <Pg label="‹" disabled={pg === 0} onPress={() => setPagina(pg - 1)} />
              {Array.from({ length: paginas }, (_, k) => k).filter(k => paginas <= 7 || Math.abs(k - pg) <= 2 || k === 0 || k === paginas - 1).map(k => <Pg key={k} label={String(k + 1)} on={k === pg} onPress={() => setPagina(k)} />)}
              <Pg label="›" disabled={pg >= paginas - 1} onPress={() => setPagina(pg + 1)} />
              <Text style={[st.muted, { fontSize: 12.5, marginLeft: 8 }]}>{lista.length} relatórios</Text>
            </View>
          ) : null}
        </Card>
      </View>

      {novo ? <NovoRelatorio aberto semanal={!!novo.semanal} modeloId={novo.modelo} onClose={() => setNovo(null)} /> : null}
      <Sheet open={!!confirmar} onClose={() => setConfirmar(null)} title="Você tem alterações não salvas">
        <Text style={st.muted}>Há alterações suas ainda não salvas em “{nomeRel(pend)}”. Ao abrir “{nomeRel(confirmar)}”, elas serão descartadas.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Btn label="Voltar e salvar antes" onPress={() => { setConfirmar(null); if (pend) router.push({ pathname: '/relatorio/[id]', params: { id: pend.id } }); }} />
          <Btn label="Abrir mesmo assim" kind="danger" onPress={() => { const r = confirmar; setConfirmar(null); if (r) router.push({ pathname: '/relatorio/[id]', params: { id: r.id } }); }} />
        </View>
      </Sheet>
    </Moldura>
  );
}

const Th = ({ f, children }: { f: number; children: string }) => <Text style={{ flex: f, fontFamily: font, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.4, color: c.mute, textTransform: 'uppercase' }}>{children}</Text>;

/** Rolagem própria quando é página; bloco simples quando vai dentro do painel. */
function Moldura({ embutido, narrow, children }: { embutido: boolean; narrow: boolean; children: React.ReactNode }) {
  if (embutido) return <View style={{ gap: 16 }}>{children}</View>;
  return <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 72, alignItems: 'center' }} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}

/** Avisos do topo: alterações não salvas, report da semana (prazo de quinta) e aprovações pendentes. */
export function Avisos({ onVerAguardando }: { onVerAguardando: () => void }) {
  const { relatorios, pode, pendente } = useApp();
  const pend = pendente ? relatorios.find(r => r.id === pendente) : undefined;
  const aguardando = pode.aprovar ? relatorios.filter(r => r.status === 'aprovacao').length : 0;
  const hoje = isoHoje(), seg = segundaDe();
  const daSemana = relatorios.find(r => r.semana === seg && r.status !== 'enviado');
  if (!(pend && pode.editar(pend)) && !(daSemana && pode.criar) && !aguardando) return null;
  return (
    <View style={{ gap: 10 }}>
        {pend && pode.editar(pend) ? (
          <Faixa cor={['#fbeee2', '#efc79f']} texto={<>Você tem alterações ainda não salvas em <Text style={{ fontWeight: '700' }}>“{nomeRel(pend)}”</Text>.</>}>
            <Btn small kind="pri" label="Continuar editando" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: pend.id } })} />
          </Faixa>
        ) : null}
        {daSemana && pode.criar ? (
          <Faixa cor={hoje >= quintaDe(seg) ? ['#fbe4e2', '#efb5b0'] : ['#e6eef7', '#c5d6ea']} texto={<>
            <Text style={{ fontWeight: '700' }}>{nomeRel(daSemana)}</Text>
            {` · ${STATUS_REL[daSemana.status].l.toLowerCase()} · emissão ${hoje === quintaDe(seg) ? 'hoje' : hoje > quintaDe(seg) ? 'atrasada desde ' + fmtD(quintaDe(seg)) : 'até quinta, ' + fmtD(quintaDe(seg))}, para estar disponível na sexta de manhã.`}
          </>}>
            <Btn small kind="pri" label={pode.editar(daSemana) ? 'Preencher' : 'Abrir'} onPress={() => router.push({ pathname: daSemana.status === 'rascunho' && pode.editar(daSemana) ? '/relatorio/[id]/dados' : '/relatorio/[id]', params: { id: daSemana.id } })} />
          </Faixa>
        ) : null}
        {aguardando ? (
          <Faixa cor={['#f3effc', '#d9cdf3']} texto={<>{aguardando === 1 ? '1 relatório aguarda' : `${aguardando} relatórios aguardam`} a sua aprovação.</>}>
            <Btn small kind="pri" label="Ver" onPress={() => onVerAguardando()} />
          </Faixa>
        ) : null}
    </View>
  );
}

function Faixa({ cor, texto, children }: { cor: [string, string]; texto: React.ReactNode; children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: cor[0], borderColor: cor[1], borderWidth: 1, borderRadius: 10, padding: 12 }}>
      <Text style={[st.p, { fontSize: 14, flex: 1, minWidth: 220 }]}>{texto}</Text>
      {children}
    </View>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[{ paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 99, borderWidth: 1, borderColor: c.line, backgroundColor: c.surf }, on && { backgroundColor: c.navy, borderColor: c.navy }]}>
      <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: on ? '#fff' : c.ink }}>{label}</Text>
    </Pressable>
  );
}

function Pg({ label, on, disabled, onPress }: { label: string; on?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[{ minWidth: 34, height: 34, borderRadius: 7, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surf }, on && { backgroundColor: c.navy, borderColor: c.navy }, disabled && { opacity: 0.4 }]}>
      <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: on ? '#fff' : c.ink }}>{label}</Text>
    </Pressable>
  );
}

/** Card de um modelo: miniatura do relatório, nome, quantos relatórios e o último envio. */
function CardModelo({ m, on, rels, onPress, onNovo }: { m: Modelo; on: boolean; rels: Relatorio[]; onPress: () => void; onNovo?: () => void }) {
  const ult = rels.filter(r => r.status === 'enviado').sort((a, b) => b.dataReport.localeCompare(a.dataReport))[0];
  return (
    <Pressable onPress={onPress} style={[st.card, { flexBasis: 240, flexGrow: 1, maxWidth: 360, overflow: 'hidden' }, on && { borderColor: c.navy, borderWidth: 1.5 }]}>
      <View style={{ height: 112, backgroundColor: c.surf2, alignItems: 'center', justifyContent: 'flex-end', paddingTop: 12, borderBottomWidth: 1, borderColor: c.line }}>
        <View style={{ width: '78%', height: 100, backgroundColor: '#fff', borderWidth: 1, borderColor: c.line, borderBottomWidth: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, padding: 8, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ width: 22, height: 8, borderRadius: 4, backgroundColor: '#f2a516' }} />
            <View style={{ width: 34, height: 4, backgroundColor: '#c9d2dc' }} />
          </View>
          <View style={{ height: 1, backgroundColor: '#f2a516' }} />
          <View style={{ width: '55%', height: 5, backgroundColor: m.cor, alignSelf: 'center', marginTop: 2 }} />
          {[0, 1].map(k => <View key={k} style={{ height: 3, backgroundColor: '#dde3e9', width: k ? '80%' : '100%' }} />)}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 26, marginTop: 2 }}>
            {[12, 16, 20, 11, 15, 22, 13, 17, 24].map((h, k) => <View key={k} style={{ flex: 1, height: h, backgroundColor: k % 3 === 2 ? '#2f7ed8' : k % 3 === 1 ? '#aaaaaa' : '#f28c28', borderTopLeftRadius: 1, borderTopRightRadius: 1 }} />)}
          </View>
        </View>
      </View>
      <View style={{ padding: 14, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ fontFamily: font, fontSize: 15.5, fontWeight: '600', color: c.ink }}>{m.nome}</Text>
          {onNovo ? <Pressable onPress={onNovo} hitSlop={8} accessibilityLabel={`Novo ${m.nome}`}><Text style={{ fontFamily: font, fontWeight: '700', fontSize: 13, color: c.navy }}>+ Extraordinário</Text></Pressable> : null}
        </View>
        <Text numberOfLines={2} style={[st.muted, { fontSize: 12.5 }]}>{m.descricao}</Text>
        <Text style={[st.muted, { fontSize: 12 }]}>{rels.length} {rels.length === 1 ? 'relatório' : 'relatórios'}{ult ? ` · último enviado em ${fmtD(ult.dataReport)}` : ''}</Text>
      </View>
    </Pressable>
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

/** Janela "Novo relatório": título, data, período e de onde vêm os dados (último enviado ou planilha Excel). */
function NovoRelatorio({ aberto, baseInicial, modeloId, onClose, semanal = false }: { aberto: boolean; baseInicial?: string; modeloId: string; onClose: () => void; semanal?: boolean }) {
  const { relatorios, criar, estadoDe } = useApp();
  const M = modeloDe(modeloId);
  const enviados = relatorios.filter(r => r.status === 'enviado' && r.modelo === M.id).sort((a, b) => (b.dataReport + b.enviadoAt).localeCompare(a.dataReport + a.enviadoAt));
  // Report semanal (ordinário): semanas sem report, das 8 últimas até a próxima; a sugestão segue a
  // sequência (a primeira semana sem report depois do último semanal).
  const semanais = relatorios.filter(r => r.origem === 'relatorio' && r.modelo === M.id && r.tipo === 'semanal' && r.semana);
  const existentes = new Set(semanais.map(r => r.semana));
  const hojeSeg = segundaDe();
  const candidatas = Array.from({ length: 10 }, (_, i) => somaDias(hojeSeg, (i - 8) * 7)).filter(w => !existentes.has(w));
  const ultimaSem = [...semanais].sort((a, b) => b.semana.localeCompare(a.semana))[0]?.semana || '';
  const sugerida = candidatas.find(w => w > ultimaSem) || candidatas.find(w => w === hojeSeg) || candidatas[candidatas.length - 1] || '';
  const [semana, setSemana] = useState('');
  const semSel = semana || sugerida;
  const anterior = semSel ? [...semanais].filter(r => r.semana < semSel).sort((a, b) => b.semana.localeCompare(a.semana))[0] : undefined;
  const ultimo = semanal && anterior ? anterior : enviados[0];
  const ultimoEnviado = enviados[0];
  // Próximo número de extraordinário do ano: maior vigente + 1.
  const proximoNome = (iso: string) => {
    const ano = Number((iso || hojeISO()).slice(0, 4));
    const n = 1 + Math.max(0, ...relatorios.filter(r => r.origem === 'relatorio' && r.tipo === 'extraordinario' && r.serieAno === ano).map(r => r.numero || 0));
    return nomeReport('extraordinario', n, ano, iso);
  };
  const [base, setBase] = useState('excel');
  const [data, setData] = useState('');
  const [ref, setRef] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [prep, setPrep] = useState(false);
  const [plan, setPlan] = useState<{ nome: string; estado: ReportState; avisos: string[] } | null>(null);
  const [baixando, setBaixando] = useState(false);

  if (aberto && !prep) {
    setPrep(true); setErr(''); setPlan(null);
    setBase(baseInicial || (ultimo ? ultimo.id : 'excel'));
    setRef(ultimo ? ultimo.ref : Math.max(1, new Date().getMonth()));
    setData(hojeISO()); setSemana('');
  }
  if (!aberto && prep) setPrep(false);

  const importar = async () => {
    setErr('');
    try {
      const f = await escolherArquivo('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      if (!f) return;
      const r = M.lerPlanilha(f.bytes);
      setPlan({ nome: f.nome, ...r }); setBase('excel');
    } catch (e: any) { setPlan(null); setErr(e?.message || 'Não foi possível ler a planilha.'); }
  };
  const baixarModelo = async () => {
    setBaixando(true);
    try { const st = ultimo ? await estadoDe(ultimo) : M.vazio(); baixarArquivo(`Modelo ${M.nome}${ultimo ? ' ' + fmtD(ultimo.dataReport).split('/').join('-') : ''}.xlsx`, M.gerarPlanilha(st), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
    catch { setErr('Não foi possível gerar o modelo.'); }
    setBaixando(false);
  };

  return (
    <Sheet open={aberto} onClose={onClose} title={semanal ? 'Novo report semanal' : 'Novo relatório extraordinário'}>
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 12 }}>
        <Text style={[st.muted, { fontSize: 13 }]}>{semanal
          ? 'O report semanal abre sozinho toda segunda-feira. Use esta opção para criar o de uma semana que ficou sem report (por exemplo, depois de uma exclusão). O nome segue a sequência: semana do ano e data de emissão (quinta-feira).'
          : 'Os reports semanais abrem sozinhos toda segunda-feira. Use este relatório para análises fora da rotina; ele recebe o próximo número de extraordinário do ano.'}</Text>
        {semanal ? (
          <View style={{ gap: 8 }}>
            <Text style={st.lbl}>Semana</Text>
            {candidatas.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {candidatas.map(w => {
                  const on = w === semSel, iso = semanaIso(w);
                  return (
                    <Pressable key={w} onPress={() => { setSemana(w); const a = [...semanais].filter(r => r.semana < w).sort((x, y) => y.semana.localeCompare(x.semana))[0]; if (a) { setBase(a.id); setRef(a.ref); } }}
                      style={[{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: c.line }, on && { backgroundColor: c.navy, borderColor: c.navy }]}>
                      <Text style={{ fontFamily: font, fontWeight: '700', fontSize: 13, color: on ? '#fff' : c.ink }}>Semana {iso.semana}</Text>
                      <Text style={{ fontFamily: font, fontSize: 11.5, color: on ? '#dbe5ef' : c.mute }}>{fmtD(w).slice(0, 5)} a {fmtD(somaDias(w, 6)).slice(0, 5)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : <Text style={[st.muted, { fontSize: 13 }]}>Todas as semanas recentes já têm report.</Text>}
            {semSel ? (
              <View style={{ gap: 2 }}>
                <Text style={st.lbl}>Nome</Text>
                <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '700', color: c.ink }}>{nomeReport('semanal', semanaIso(semSel).semana, semanaIso(semSel).ano, quintaDe(semSel))}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <Text style={st.lbl}>Usar os dados de</Text>
        {ultimo ? (
          <Opcao on={base === ultimo.id} onPress={() => { setBase(ultimo.id); setRef(ultimo.ref); }}
            l={semanal && anterior ? `Report da semana anterior: ${nomeRel(ultimo)}` : `Último report enviado: ${nomeRel(ultimo)}`}
            d={`${ultimo.status === 'enviado' ? `Enviado ${quando(ultimo.enviadoAt)}` : STATUS_REL[ultimo.status].l}${` · até ${MS[ultimo.ref - 1]}/${ultimo.ano}`}${ultimo.kpi.acc != null ? ` · assertividade ${pc(ultimo.kpi.acc)}` : ''}`} />
        ) : null}
        {semanal && ultimoEnviado && ultimo && ultimoEnviado.id !== ultimo.id ? (
          <Opcao on={base === ultimoEnviado.id} onPress={() => { setBase(ultimoEnviado.id); setRef(ultimoEnviado.ref); }}
            l={`Último report enviado: ${nomeRel(ultimoEnviado)}`}
            d={`Enviado ${quando(ultimoEnviado.enviadoAt)} · até ${MS[ultimoEnviado.ref - 1]}/${ultimoEnviado.ano}`} />
        ) : null}
        <Opcao on={base === 'excel'} onPress={() => setBase('excel')} l="Importar planilha Excel"
          d={plan ? `Arquivo: ${plan.nome}` : 'Arquivo .xlsx no layout fixo do modelo (baixe o modelo abaixo, já preenchido com o último report).'} />
        {base === 'excel' ? (
          <View style={{ gap: 8, paddingLeft: 28 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Btn small kind={plan ? 'sec' : 'pri'} label={plan ? 'Trocar arquivo' : 'Escolher arquivo…'} onPress={importar} />
              {podeBaixar ? <Btn small label={baixando ? 'Gerando…' : ultimo ? 'Baixar modelo com os dados do último' : 'Baixar modelo em branco'} disabled={baixando} onPress={baixarModelo} /> : null}
            </View>
            {plan ? <Text style={[st.muted, { fontSize: 12.5, color: c.pos }]}>Planilha lida: todas as seções carregadas.</Text> : null}
            {plan?.avisos.map(a => <Text key={a} style={[st.muted, { fontSize: 12.5, color: c.acc }]}>{a}</Text>)}
            <Text style={[st.muted, { fontSize: 12.5 }]}>Os mapas de anomalia não vêm da planilha: envie as imagens na aba Dados.</Text>
          </View>
        ) : null}
        {semanal ? <Opcao on={base === 'branco'} onPress={() => setBase('branco')} l="Em branco" d="Começa sem dados." /> : null}
        {!semanal ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <DateField label="Data do relatório" value={data} onChange={setData} style={{ flexBasis: 160, flexGrow: 0 }} />
          <View style={{ gap: 5, flexGrow: 2, flexBasis: 260, justifyContent: 'flex-end' }}>
            <Text style={st.lbl}>Nome (gerado automaticamente)</Text>
            <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '700', color: c.ink, paddingVertical: 10 }}>{data ? proximoNome(data) : '–'}</Text>
          </View>
        </View> : null}
        <Text style={st.lbl}>Receita realizada até</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MS.map((m, i) => (
            <Pressable key={m} onPress={() => setRef(i + 1)} style={[{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: c.line }, ref === i + 1 && { backgroundColor: c.navy, borderColor: c.navy }]}>
              <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 13, color: ref === i + 1 ? '#fff' : c.ink }}>{m}</Text>
            </Pressable>
          ))}
        </View>
        {ultimo && base === ultimo.id && ref !== ultimo.ref ? <Text style={[st.muted, { fontSize: 12.5 }]}>O último report ia até {MS[ultimo.ref - 1]}. Lembre de preencher o realizado dos meses novos na aba Dados.</Text> : null}
        {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Btn label="Cancelar" onPress={onClose} />
        <Btn label={busy ? 'Criando…' : 'Criar relatório'} kind="pri" disabled={busy || (base === 'excel' && !plan) || (semanal && !semSel)} onPress={async () => {
          if (semanal) {
            if (!semSel) { setErr('Escolha a semana.'); return; }
            if (base === 'excel' && !plan) { setErr('Escolha a planilha para importar.'); return; }
            setBusy(true); setErr('');
            const o = { titulo: '', data: quintaDe(semSel), ref, modelo: M.id, base, estado: base === 'excel' ? plan?.estado : undefined, arquivo: plan?.nome };
            try {
              // id fixo da semana; se o histórico de um report excluído ainda ocupa esse id, usa um novo.
              let id: string;
              try { id = await criar({ ...o, auto: { id: `semanal-${semSel}`, semana: semSel, manual: true } }); }
              catch { id = await criar({ ...o, auto: { id: `semanal-${semSel}-${Date.now().toString(36)}`, semana: semSel, manual: true } }); }
              onClose(); router.push({ pathname: '/relatorio/[id]/dados', params: { id } });
            } catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para criar relatórios.' : 'Não foi possível criar. Tente de novo.'); }
            setBusy(false);
            return;
          }
          if (!data) { setErr('Informe a data do report (dd/mm/aaaa).'); return; }
          if (base === 'excel' && !plan) { setErr('Escolha a planilha para importar.'); return; }
          setBusy(true); setErr('');
          try {
            const id = await criar({ titulo: '', data, ref, modelo: M.id, base, estado: base === 'excel' ? plan?.estado : undefined, arquivo: plan?.nome });
            onClose(); router.push({ pathname: '/relatorio/[id]/dados', params: { id } });
          } catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para criar relatórios.' : 'Não foi possível criar. Tente de novo.'); }
          setBusy(false);
        }} />
      </View>
    </Sheet>
  );
}
