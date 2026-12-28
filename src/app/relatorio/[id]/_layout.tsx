// Moldura de um relatório: cabeçalho (status, autoria, versão), abas internas e ações.
import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Slot, router, useLocalSearchParams, usePathname } from 'expo-router';
import { STATUS_REL, nomeRel, useApp } from '@/lib/store';
import { nomeDoEstado } from '@/lib/model';
import { MF, fmtD, quintaDe } from '@/lib/model';
import { exportPdf } from '@/lib/pdf';
import { atualizarFontes } from '@/lib/fontes';
import { Btn, Center, Sheet, Spinner, c, font, st } from '@/components/ui';
import { Tag, quando } from '@/components/Meta';

const quemFoi = (a: { uid: string; name: string }, eu?: string) => (a.uid && a.uid === eu ? 'você' : a.name || 'alguém');

export default function RelatorioLayout() {
  const { id, v } = useLocalSearchParams<{ id: string; v?: string }>();
  const path = usePathname();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const { abrir, rid, meta, ready, alterado, base, vendoVersao, somenteLeitura, S, user, salvarVersao, pedirAprovacao, devolver, reabrir, aprovar, descartar, saving, pode, excluir, mesclada, resolverConflitos, fecharMesclada, replace, resumoAlteracoes } = useApp();
  const versao = v ? Number(v) : null;
  const [modal, setModal] = useState<'' | 'salvar' | 'aprovacao' | 'devolver' | 'reabrir' | 'aprovar' | 'descartar' | 'excluir'>('');
  const [excluindo, setExcluindo] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  useEffect(() => { abrir(id, versao); }, [id, versao, abrir]);
  // Sem alterações minhas: acompanha automaticamente a versão mais nova salva por outra pessoa.
  useEffect(() => {
    if (meta && rid === id && ready && !alterado && versao == null && meta.versaoAtual !== base) abrir(id, null);
  }, [meta, rid, id, ready, alterado, versao, base, abrir]);

  if (!ready || rid !== id) return <Center><Spinner /></Center>;
  if (!meta) return <Center><Text style={st.h2}>Relatório não encontrado</Text><Btn label="Voltar aos relatórios" onPress={() => router.replace('/relatorios')} /></Center>;

  const aba = path.endsWith('/dados') ? 'dados' : path.endsWith('/versoes') ? 'versoes' : 'relatorio';
  const go = (a: string) => router.replace({ pathname: a === 'relatorio' ? '/relatorio/[id]' : `/relatorio/[id]/${a}` as any, params: { id } });
  const outroSalvou = alterado && meta.versaoAtual > base;
  const enviado = meta.status === 'enviado', emAprovacao = meta.status === 'aprovacao';
  const editavel = pode.editar(meta) && vendoVersao == null;
  const sr = STATUS_REL[meta.status];
  const conflito = (r: { ok: boolean; conflito?: { n: number; nome: string; em: string } }) => {
    if (!r.ok && r.conflito) throw new Error(`${r.conflito.nome} salvou a v${r.conflito.n} ${quando(r.conflito.em)}. Abra a versão mais nova antes de continuar.`);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ backgroundColor: c.surf, borderBottomWidth: 1, borderColor: c.line, paddingHorizontal: narrow ? 14 : 28, paddingTop: 14, gap: 10 }}>
        <View style={{ width: '100%', maxWidth: 1180, alignSelf: 'center', gap: 10 }}>
          <Pressable onPress={() => router.push('/relatorios')} hitSlop={8}><Text style={{ fontFamily: font, fontSize: 13.5, fontWeight: '600', color: c.navy }}>← Relatórios</Text></Pressable>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 260, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontFamily: font, fontSize: 22, fontWeight: '600', color: c.ink }}>{ready && S && rid === meta.id ? nomeDoEstado(S) : nomeRel(meta)}</Text>
                <Tag fg={sr.fg} bg={sr.bg}>{sr.l}</Tag>
                {meta.origem === 'relatorio' ? <Tag fg={c.navy} bg="#e8eef4">v{vendoVersao ?? meta.versaoAtual}</Tag> : <Tag fg={c.mute} bg={c.surf2}>formato antigo</Tag>}
              </View>
              <Text style={[st.muted, { fontSize: 13 }]}>
                emissão {fmtD(S.cfg.data)}{meta.semana && meta.status !== 'enviado' ? ` · prazo ${fmtD(quintaDe(meta.semana))}` : ''}{meta.automatico ? ' · aberto automaticamente' : ''}
              </Text>
              <Text style={[st.muted, { fontSize: 12.5 }]}>
                Criado por {quemFoi(meta.createdBy, user?.uid)} {quando(meta.createdAt)} · Última modificação por {quemFoi(meta.updatedBy, user?.uid)} {quando(meta.updatedAt)}
                {enviado ? ` · Aprovado e enviado por ${quemFoi(meta.enviadoBy, user?.uid)} ${quando(meta.enviadoAt)}` : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, maxWidth: '100%' }}>
              <Btn label={gerando ? 'Gerando PDF…' : 'Baixar PDF'} disabled={gerando} onPress={() => { setGerando(true); exportPdf(S).catch(e => flash(e?.message || 'Não foi possível gerar o PDF.')).finally(() => setGerando(false)); }} />
              {editavel && meta.status !== 'enviado' ? <Btn label={buscando ? 'Atualizando…' : 'Atualizar fontes'} disabled={buscando} onPress={async () => {
                setBuscando(true);
                try { const r = await atualizarFontes(S); if (JSON.stringify(r.S) !== JSON.stringify(S)) replace(r.S); flash(r.msg); }
                finally { setBuscando(false); }
              }} /> : null}
              {editavel && alterado ? <Btn label="Salvar versão" kind="pri" onPress={() => setModal('salvar')} /> : null}
              {editavel && meta.status === 'rascunho' ? <Btn label="Enviar para aprovação" kind={alterado ? 'sec' : 'pri'} onPress={() => setModal('aprovacao')} /> : null}
              {vendoVersao == null && emAprovacao && (pode.aprovar || pode.editar(meta)) ? <Btn label={pode.aprovar ? 'Devolver' : 'Voltar para rascunho'} onPress={() => setModal('devolver')} /> : null}
              {vendoVersao == null && emAprovacao && pode.aprovar ? <Btn label="Aprovar e enviar" kind="pri" onPress={() => setModal('aprovar')} /> : null}
              {vendoVersao == null && pode.reabrir(meta) ? <Btn label="Reabrir para correção" onPress={() => setModal('reabrir')} /> : null}
              {pode.excluir(meta) ? <Btn label="Excluir" kind="danger" onPress={() => setModal('excluir')} /> : null}
            </View>
          </View>

          {vendoVersao != null ? (
            <Faixa cor="azul" texto={`Você está vendo a v${vendoVersao}, somente leitura.`}>
              <Btn small label={`Voltar para a v${meta.versaoAtual}`} kind="pri" onPress={() => router.replace({ pathname: '/relatorio/[id]', params: { id } })} />
            </Faixa>
          ) : enviado ? (
            <Faixa cor="verde" texto={`Este relatório foi aprovado e enviado, e está travado.${pode.reabrir(meta) ? ' Para ajustar algo, use “Reabrir para correção”.' : ''}`} />
          ) : meta.enviadoAt && !enviado && !mesclada ? (
            <Faixa cor="laranja" texto={`Reaberto para correção. O envio de ${quando(meta.enviadoAt).replace(/^em /, '')} continua no histórico de versões. Depois de ajustar, envie para aprovação de novo.`} />
          ) : mesclada && !enviado ? (
            <Faixa cor="laranja" texto={!alterado
              ? `Suas alterações antigas (feitas sobre a v${mesclada.de}) já estão na v${mesclada.para}. Não há nada pendente.`
              : `Você tinha alterações não salvas feitas sobre a v${mesclada.de}. Depois disso, ${mesclada.por || 'outra pessoa'} salvou a v${mesclada.para}. Suas alterações foram aplicadas por cima da v${mesclada.para}, sem apagar o que foi salvo depois.${mesclada.conflitos.length ? ` Nos campos que vocês dois mudaram (${mesclada.conflitos.join(', ')}), ${mesclada.prefere === 'meu' ? 'ficou o seu valor' : `ficou o valor da v${mesclada.para}`}.` : ''} Confira e salve uma versão.`}>
              {!alterado ? <Btn small label="Entendi" onPress={fecharMesclada} /> : <>
                {mesclada.conflitos.length ? <Btn small label={mesclada.prefere === 'meu' ? `Usar a v${mesclada.para} nesses campos` : 'Usar os meus valores'} onPress={() => resolverConflitos(mesclada.prefere === 'meu' ? 'deles' : 'meu')} /> : null}
                <Btn small label="Descartar minhas alterações" onPress={() => setModal('descartar')} />
                <Btn small kind="pri" label="Salvar versão" onPress={() => setModal('salvar')} />
              </>}
            </Faixa>
          ) : alterado ? (
            <Faixa cor="laranja" texto={outroSalvou
              ? `${quemFoi(meta.updatedBy, user?.uid)} salvou a v${meta.versaoAtual} depois que você começou a editar a v${base}. Ao salvar, suas alterações viram a v${meta.versaoAtual + 1}; a versão anterior continua no histórico.`
              : `Alterações não salvas, feitas sobre a v${base}. Só você vê até salvar uma versão.${saving ? ' Guardando rascunho…' : ''}`}>
              <Btn small label="Descartar" onPress={() => setModal('descartar')} />
              <Btn small kind="pri" label="Salvar versão" onPress={() => setModal('salvar')} />
            </Faixa>
          ) : emAprovacao ? (
            <Faixa cor="roxo" texto={`Aguardando aprovação${pode.aprovar ? '. Revise o relatório e use “Aprovar e enviar” ou “Devolver”.' : '. Um aprovador vai revisar e enviar.'}${meta.nota ? ` Observação: ${meta.nota}` : ''}`} />
          ) : !pode.editar(meta) ? (
            <Faixa cor="azul" texto="Somente leitura: editores alteram apenas os relatórios que criaram." />
          ) : null}
          {msg ? <Text style={[st.muted, { color: c.pos }]}>{msg}</Text> : null}

          <View style={{ flexDirection: 'row', gap: 4 }}>
            {([['relatorio', 'Relatório'], ...(somenteLeitura ? [] : [['dados', 'Dados']]), ...(meta.origem === 'relatorio' ? [['versoes', `Versões (${meta.versaoAtual})`]] : [])] as [string, string][]).map(([k, l]) => (
              <Pressable key={k} onPress={() => go(k)} style={{ paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 3, borderColor: aba === k ? c.navy : 'transparent' }}>
                <Text style={{ fontFamily: font, fontWeight: '600', fontSize: 14, color: aba === k ? c.ink : c.mute }}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <View style={{ flex: 1 }}><Slot /></View>

      <NotaSheet key={modal === 'salvar' ? 'salvar-aberto' : 'salvar'} open={modal === 'salvar'} titulo="Salvar versão" botao={`Salvar v${meta.versaoAtual + 1}`}
        texto={`A versão fica registrada com o seu nome e a data. Toda a equipe passa a ver esta versão.${outroSalvou ? ` Atenção: ${quemFoi(meta.updatedBy, user?.uid)} salvou a v${meta.versaoAtual} enquanto você editava.` : ''}`}
        placeholder="O que mudou? (opcional) Ex.: atualizei a receita de outubro" inicial={modal === 'salvar' ? resumoAlteracoes() : ''}
        onClose={() => setModal('')}
        onConfirm={async nota => { const r = await salvarVersao(nota, true); if (r.ok) flash(`Versão v${r.n} salva.`); }} />
      <NotaSheet open={modal === 'aprovacao'} titulo="Enviar para aprovação" botao="Enviar para aprovação"
        texto={`Um aprovador revisa e envia o relatório${alterado ? '. Suas alterações são salvas antes, como nova versão' : ''}. Enquanto aguarda, você ainda pode ajustá-lo.`}
        placeholder="Observação para o aprovador (opcional)"
        onClose={() => setModal('')}
        onConfirm={async nota => { conflito(await pedirAprovacao(nota)); flash('Enviado para aprovação.'); }} />
      <NotaSheet open={modal === 'devolver'} titulo={pode.aprovar ? 'Devolver para ajustes' : 'Voltar para rascunho'} botao={pode.aprovar ? 'Devolver' : 'Voltar para rascunho'}
        texto="O relatório volta para rascunho. A observação fica registrada no histórico de versões."
        placeholder="O que precisa ser ajustado? (opcional)"
        onClose={() => setModal('')}
        onConfirm={async nota => { conflito(await devolver(nota)); flash('Relatório voltou para rascunho.'); }} />
      <NotaSheet open={modal === 'reabrir'} titulo="Reabrir para correção" botao="Reabrir" obrigatoria
        texto={`O relatório volta para rascunho e precisa ser aprovado de novo. Até lá, os visualizadores deixam de vê-lo. A v${meta.versaoAtual}, enviada, continua no histórico de versões.`}
        placeholder="Motivo da correção (obrigatório)"
        onClose={() => setModal('')}
        onConfirm={async nota => { conflito(await reabrir(nota)); await abrir(id, null); flash('Relatório reaberto para correção.'); }} />
      <NotaSheet open={modal === 'aprovar'} titulo="Aprovar e enviar" botao="Aprovar e enviar"
        texto={`O relatório fica disponível para todos, inclusive visualizadores, e é travado${alterado ? '. Suas alterações são salvas antes, como nova versão' : ''}.`}
        placeholder="Observação (opcional) Ex.: enviado à Diretoria após a reunião semanal"
        onClose={() => setModal('')}
        resumo={<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 12, backgroundColor: c.surf2, borderRadius: 10 }}>
          <Resumo l="Data do report" v={fmtD(S.cfg.data)} /><Resumo l="Período" v={`até ${MF[S.cfg.ref - 1]}/${S.cfg.ano}`} />
        </View>}
        onConfirm={async nota => { conflito(await aprovar(nota)); flash('Relatório aprovado e enviado.'); }} />
      <Sheet open={modal === 'excluir'} onClose={() => !excluindo && setModal('')} title="Excluir relatório?">
        <Text style={st.muted}>{meta.origem === 'relatorio' ? `“${nomeRel(meta)}” e suas ${meta.versaoAtual} ${meta.versaoAtual === 1 ? 'versão' : 'versões'}` : `“${nomeRel(meta)}”`} {meta.origem === 'relatorio' ? 'deixam' : 'deixa'} de aparecer para toda a equipe. Não dá para desfazer.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" disabled={excluindo} onPress={() => setModal('')} />
          <Btn label={excluindo ? 'Excluindo…' : 'Excluir relatório'} kind="danger" disabled={excluindo} onPress={async () => {
            setExcluindo(true);
            try {
              if (alterado) await descartar();
              await excluir(id);
              setModal(''); router.replace('/relatorios');
            } catch { flash('Não foi possível excluir.'); setModal(''); }
            setExcluindo(false);
          }} />
        </View>
      </Sheet>
      <Sheet open={modal === 'descartar'} onClose={() => setModal('')} title="Descartar alterações?">
        <Text style={st.muted}>Suas alterações não salvas serão apagadas e a tela volta para a v{meta.versaoAtual}.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={() => setModal('')} />
          <Btn label="Descartar" kind="danger" onPress={async () => { setModal(''); await descartar(); }} />
        </View>
      </Sheet>
    </View>
  );
}

const Resumo = ({ l, v }: { l: string; v: string }) => (
  <View style={{ flexBasis: '45%', flexGrow: 1 }}><Text style={[st.muted, { fontSize: 12.5 }]}>{l}</Text><Text style={{ fontFamily: font, fontSize: 16, fontWeight: '600', color: c.ink }}>{v}</Text></View>
);

const CORES = {
  roxo: ['#f3effc', '#d9cdf3'], laranja: ['#fbeee2', '#efc79f'], azul: ['#eef3f8', '#d3e0ec'], verde: ['#e9f5f2', '#bfe2d9'] } as const;
function Faixa({ cor, texto, children }: { cor: keyof typeof CORES; texto: string; children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: CORES[cor][0], borderColor: CORES[cor][1], borderWidth: 1, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 }}>
      <Text style={[st.p, { fontSize: 13.5, flex: 1, minWidth: 220 }]}>{texto}</Text>
      {children}
    </View>
  );
}

function NotaSheet({ open, titulo, texto, botao, placeholder, resumo, obrigatoria, inicial, onClose, onConfirm }: {
  inicial?: string; open: boolean; titulo: string; texto: string; botao: string; placeholder: string; resumo?: React.ReactNode; obrigatoria?: boolean;
  onClose: () => void; onConfirm: (nota: string) => Promise<void>;
}) {
  // Começa com a nota sugerida (pode editar ou apagar). O componente é recriado a cada abertura.
  const [nota, setNota] = useState(inicial || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title={titulo}>
      <Text style={st.muted}>{texto}</Text>
      {resumo}
      <TextInput value={nota} onChangeText={setNota} multiline maxLength={600} placeholder={placeholder} placeholderTextColor="#98a3ad" style={[st.inp, { minHeight: 80, textAlignVertical: 'top' }]} />
      {err ? <Text style={{ color: c.neg, fontFamily: font, fontSize: 13 }}>{err}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Btn label="Cancelar" onPress={onClose} />
        <Btn label={busy ? 'Salvando…' : botao} kind="pri" disabled={busy || (!!obrigatoria && !nota.trim())} onPress={async () => {
          setBusy(true); setErr('');
          try { await onConfirm(nota.trim()); setNota(''); onClose(); }
          catch (e: any) { setErr(e?.code === 'permission-denied' ? 'Sem permissão para esta ação.' : e?.message || 'Não foi possível salvar. Tente de novo.'); }
          setBusy(false);
        }} />
      </View>
    </Sheet>
  );
}
