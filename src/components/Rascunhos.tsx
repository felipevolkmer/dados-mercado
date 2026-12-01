// Rascunhos compartilhados: barra de status no relatório, janela de salvar e lista na aba Histórico.
import React, { useState } from 'react';
import { Text, TextInput, View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Rascunho, useApp } from '@/lib/store';
import { MF, calc, cleanState, fmtD, mm, pc } from '@/lib/model';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Sheet, c, font, st, tone } from './ui';

export const quando = (iso: string) => {
  const d = new Date(iso);
  if (!iso || isNaN(+d)) return '';
  const hoje = new Date().toDateString() === d.toDateString();
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return hoje ? `hoje às ${h}` : `${d.toLocaleDateString('pt-BR')} às ${h}`;
};
const primeiro = (n: string) => (n || '').split(/[ @]/)[0] || 'alguém';

/** Faixa acima do relatório dizendo de onde vem o conteúdo da tela. */
export function RascunhoBar() {
  const { atual, alterado, rascunhos, user, abrirRascunho } = useApp();
  const r = atual ? rascunhos.find(x => x.id === atual.id) : undefined;
  const maisNovo = r && atual && r.updatedAt !== atual.base && r.updatedBy.uid !== user?.uid && r.status === 'aberto';
  const [confirmar, setConfirmar] = useState(false);

  let titulo: React.ReactNode, sub: string, cor = c.navy, fundo = '#eef3f8', borda = '#d3e0ec';
  if (!atual) {
    titulo = 'Área de trabalho pessoal';
    sub = alterado ? 'Só você vê estas alterações. Salve como rascunho para a equipe acessar.' : 'Só você vê. Salve como rascunho para a equipe acessar.';
  } else if (r?.status === 'enviado') {
    titulo = <>Rascunho “{atual.titulo}” já foi enviado</>;
    sub = 'Ele está no histórico. Salve como novo rascunho para continuar a partir daqui.';
  } else {
    titulo = <>Rascunho “{atual.titulo}”</>;
    sub = !r ? 'Rascunho compartilhado com a equipe.'
      : r.updatedAt !== atual.base && r.updatedBy.uid !== user?.uid ? `Você está com a versão salva ${quando(atual.base)}.`
      : `Última versão salva por ${r.updatedBy.uid === user?.uid ? 'você' : primeiro(r.updatedBy.name)} ${quando(r.updatedAt)}.`;
  }
  if (alterado) { cor = '#9a5b14'; fundo = '#fbeee2'; borda = '#efc79f'; }

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: fundo, borderColor: borda, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 }}>
      <View style={{ flex: 1, minWidth: 240, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14.5, color: c.ink }}>{titulo}</Text>
          {alterado ? <Text style={{ fontFamily: font, fontSize: 11.5, fontWeight: '600', color: cor, backgroundColor: '#fff', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 1, overflow: 'hidden' }}>alterações não salvas</Text> : null}
        </View>
        <Text style={[st.muted, { fontSize: 13 }]}>{sub}</Text>
        {maisNovo ? <Text style={{ fontFamily: font, fontSize: 13, color: '#9a5b14', fontWeight: '600' }}>{primeiro(r!.updatedBy.name)} salvou uma versão mais nova {quando(r!.updatedAt)}.</Text> : null}
      </View>
      {maisNovo ? <Btn small label="Abrir versão nova" onPress={() => (alterado ? setConfirmar(true) : abrirRascunho(r!))} /> : null}
      <Sheet open={confirmar} onClose={() => setConfirmar(false)} title="Abrir a versão nova?">
        <Text style={st.muted}>Suas alterações ainda não salvas serão substituídas pela versão de {primeiro(r?.updatedBy.name || '')}.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={() => setConfirmar(false)} />
          <Btn label="Abrir versão nova" kind="pri" onPress={() => { if (r) abrirRascunho(r); setConfirmar(false); }} />
        </View>
      </Sheet>
    </View>
  );
}

function Opcao({ v, l, d, on, onPress }: { v: string; l: string; d: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable key={v} onPress={onPress} style={[{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: c.line }, on && { borderColor: c.navy, backgroundColor: '#f2f6fa' }]}>
      <View style={[{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.line, marginTop: 1 }, on && { borderColor: c.navy, borderWidth: 5 }]} />
      <View style={{ flex: 1 }}><Text style={{ fontFamily: font, fontWeight: '600', color: c.ink }}>{l}</Text><Text style={[st.muted, { fontSize: 13 }]}>{d}</Text></View>
    </Pressable>
  );
}

/** Janela "Salvar rascunho": atualiza o rascunho aberto ou cria um novo; avisa se alguém salvou antes. */
export function SalvarRascunhoSheet({ open, onClose, onSalvo }: { open: boolean; onClose: () => void; onSalvo: (msg: string) => void }) {
  const { S, atual, rascunhos, salvarRascunho } = useApp();
  const aberto = atual && rascunhos.find(r => r.id === atual.id && r.status === 'aberto');
  const [titulo, setTitulo] = useState('');
  const [modo, setModo] = useState<'atualizar' | 'novo'>('atualizar');
  const [conflito, setConflito] = useState<{ nome: string; em: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [aberta, setAberta] = useState(false);
  if (open && !aberta) {
    setAberta(true); setConflito(null); setErr('');
    setModo(aberto ? 'atualizar' : 'novo');
    setTitulo(aberto ? atual!.titulo : `Report ${fmtD(S.cfg.data)} · até ${MF[S.cfg.ref - 1]}`);
  }
  if (!open && aberta) setAberta(false);

  const salvar = async (forcar = false, m = modo) => {
    if (!titulo.trim()) { setErr('Dê um título ao rascunho.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await salvarRascunho(titulo.trim(), m, forcar);
      if (!r.ok) setConflito(r.conflito);
      else { onClose(); onSalvo(m === 'novo' || !aberto ? 'Rascunho criado. A equipe já pode abrir na aba Histórico.' : 'Rascunho atualizado.'); }
    } catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para salvar rascunhos.' : 'Não foi possível salvar. Tente de novo.'); }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Salvar rascunho">
      <Text style={st.muted}>O rascunho fica visível para toda a equipe na aba Histórico. Qualquer pessoa pode abrir, continuar e depois salvar no histórico.</Text>
      {aberto ? (
        <View style={{ gap: 8 }}>
          <Opcao v="atualizar" on={modo === 'atualizar'} onPress={() => { setModo('atualizar'); setConflito(null); }} l={`Atualizar “${atual!.titulo}”`} d="Substitui a versão salva deste rascunho." />
          <Opcao v="novo" on={modo === 'novo'} onPress={() => { setModo('novo'); setConflito(null); }} l="Salvar como novo rascunho" d="Mantém o rascunho atual como está e cria outro." />
        </View>
      ) : null}
      <View style={{ gap: 5 }}>
        <Text style={st.lbl}>Título</Text>
        <TextInput value={titulo} onChangeText={setTitulo} maxLength={120} style={st.inp} placeholderTextColor="#98a3ad" />
      </View>
      {conflito ? (
        <View style={{ backgroundColor: '#fbeee2', borderRadius: 10, padding: 12, gap: 10 }}>
          <Text style={[st.p, { fontSize: 14 }]}><Text style={{ fontWeight: '700' }}>{primeiro(conflito.nome)}</Text> salvou este rascunho {quando(conflito.em)}, depois que você o abriu. Se você atualizar, a versão de {primeiro(conflito.nome)} será substituída.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Btn small kind="pri" label="Salvar como novo rascunho" disabled={busy} onPress={() => { setModo('novo'); salvar(false, 'novo'); }} />
            <Btn small kind="danger" label="Substituir mesmo assim" disabled={busy} onPress={() => salvar(true, 'atualizar')} />
          </View>
        </View>
      ) : null}
      {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      {!conflito ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={onClose} />
          <Btn label={busy ? 'Salvando…' : 'Salvar rascunho'} kind="pri" disabled={busy} onPress={() => salvar()} />
        </View>
      ) : null}
    </Sheet>
  );
}

/** Lista de rascunhos em andamento (aba Histórico). */
export function ListaRascunhos({ narrow }: { narrow: boolean }) {
  const { rascunhos, atual, alterado, abrirRascunho, excluirRascunho, user, setSnap } = useApp();
  const [armed, setArmed] = useState('');
  const [abrir, setAbrir] = useState<Rascunho | null>(null);
  const lista = rascunhos.filter(r => r.status === 'aberto');

  const go = (r: Rascunho) => { abrirRascunho(r); setSnap(null); router.push('/'); };
  const pedirAbrir = (r: Rascunho) => (alterado && atual?.id !== r.id ? setAbrir(r) : go(r));

  if (!lista.length)
    return (
      <Card style={{ padding: 40, alignItems: 'center', gap: 6 }}>
        <Text style={{ fontFamily: font, fontSize: 18, fontWeight: '600', color: c.ink }}>Nenhum rascunho em andamento</Text>
        <Text style={[st.muted, { textAlign: 'center', maxWidth: 480 }]}>Na aba Relatório, use “Salvar rascunho” para compartilhar o report com a equipe antes de salvar no histórico.</Text>
      </Card>
    );

  return (
    <View style={{ gap: 10 }}>
      {lista.map(r => {
        const S = cleanState(r.state), K = calc(S), meu = atual?.id === r.id;
        return (
          <Card key={r.id} style={[{ padding: 16, flexDirection: narrow ? 'column' : 'row', gap: 14, alignItems: narrow ? 'stretch' : 'center' }, meu ? { borderColor: c.navy } : {}]}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontFamily: font, fontSize: 15.5, fontWeight: '600', color: c.ink }}>{r.titulo}</Text>
                <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '600', color: '#9a5b14', backgroundColor: '#fbeee2', borderRadius: 99, paddingHorizontal: 7, overflow: 'hidden' }}>Rascunho</Text>
                {meu ? <Text style={{ fontFamily: font, fontSize: 11, fontWeight: '600', color: '#fff', backgroundColor: c.navy, borderRadius: 99, paddingHorizontal: 7, overflow: 'hidden' }}>aberto na sua tela</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
                <Text style={st.muted}>Realizado até <Text style={{ color: c.ink, fontWeight: '600' }}>{MF[S.cfg.ref - 1]}/{S.cfg.ano}</Text></Text>
                <Text style={st.muted}>Assertividade <Text style={{ color: c.ink, fontWeight: '600' }}>{pc(K.acc)}</Text></Text>
                <Text style={st.muted}>Desvio no ano <Text style={[{ fontWeight: '600' }, tone(K.desv)]}>{mm(K.desv)}</Text></Text>
              </View>
              <Text style={[st.muted, { fontSize: 12 }]}>
                Salvo por {r.updatedBy.uid === user?.uid ? 'você' : r.updatedBy.name || 'alguém'} {quando(r.updatedAt)}
                {r.createdBy.uid && r.createdBy.uid !== r.updatedBy.uid ? ` · criado por ${r.createdBy.uid === user?.uid ? 'você' : r.createdBy.name}` : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
              <Btn small kind="pri" label={meu ? 'Continuar' : 'Abrir e continuar'} onPress={() => (meu ? router.push('/') : pedirAbrir(r))} />
              <Btn small label="PDF" onPress={() => exportPdf(S).catch(() => {})} />
              <Btn small kind={armed === r.id ? 'danger' : 'sec'} label={armed === r.id ? 'Confirmar exclusão' : 'Excluir'} onPress={() => {
                if (armed === r.id) { setArmed(''); excluirRascunho(r.id).catch(() => {}); } else { setArmed(r.id); setTimeout(() => setArmed(a => (a === r.id ? '' : a)), 4000); }
              }} />
            </View>
          </Card>
        );
      })}
      <Sheet open={!!abrir} onClose={() => setAbrir(null)} title="Abrir este rascunho?">
        <Text style={st.muted}>Sua tela tem alterações ainda não salvas{atual ? ` em “${atual.titulo}”` : ''}. Ao abrir “{abrir?.titulo}”, elas serão substituídas.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Btn label="Cancelar" onPress={() => setAbrir(null)} />
          <Btn label="Abrir mesmo assim" kind="pri" onPress={() => { if (abrir) go(abrir); setAbrir(null); }} />
        </View>
      </Sheet>
    </View>
  );
}
