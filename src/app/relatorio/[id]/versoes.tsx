// Aba Versões: todas as versões salvas do relatório, com autor, data e comentário.
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ACAO_L, useApp, Versao, kpiDe } from '@/lib/store';
import { cleanState, mm, pc } from '@/lib/model';
import { exportPdf } from '@/lib/pdf';
import { Btn, Card, Center, Sheet, Spinner, c, font, st, tone } from '@/components/ui';
import { Avatar, Tag, quando } from '@/components/Meta';

export default function Versoes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { carregarVersoes, meta, user, restaurar, vendoVersao, alterado, pode } = useApp();
  const { width } = useWindowDimensions();
  const narrow = width < 720;
  const [lista, setLista] = useState<Versao[] | null>(null);
  const [rest, setRest] = useState<Versao | null>(null);
  const versaoAtual = meta?.versaoAtual;

  useEffect(() => {
    let vivo = true;
    carregarVersoes(id).then(l => { if (vivo) setLista(l); }).catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, [id, versaoAtual, carregarVersoes]);

  if (!lista || !meta) return <Center><Spinner /></Center>;
  const editavel = pode.editar(meta) && vendoVersao == null;

  return (
    <ScrollView contentContainerStyle={{ padding: narrow ? 14 : 28, paddingBottom: 64, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1040, gap: 10 }}>
        <Text style={[st.muted, { marginBottom: 6 }]}>Cada “Salvar versão” gera uma versão nova. Nenhuma versão é apagada: dá para ver, baixar o PDF ou restaurar qualquer uma.</Text>
        {lista.map((v, i) => {
          const K = kpiDe(cleanState(v.state)), atual = v.n === meta.versaoAtual, ant = lista[i + 1];
          const Kant = ant ? kpiDe(cleanState(ant.state)) : null;
          const dd = Kant && K.desv != null && Kant.desv != null ? K.desv - Kant.desv : null;
          return (
            <Card key={v.n} style={[{ padding: 16, flexDirection: narrow ? 'column' : 'row', gap: 14, alignItems: narrow ? 'stretch' : 'center' }, atual ? { borderColor: c.navy } : {}]}>
              <View style={{ width: 54, height: 54, borderRadius: 12, backgroundColor: atual ? c.navy : c.surf2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: font, fontSize: 18, fontWeight: '700', color: atual ? '#fff' : c.navy }}>v{v.n}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontFamily: font, fontSize: 15, fontWeight: '600', color: c.ink }}>{ACAO_L[v.acao]}</Text>
                  {atual ? <Tag fg="#fff" bg={c.navy}>versão atual</Tag> : null}
                  {vendoVersao === v.n ? <Tag fg={c.navy} bg="#e8eef4">aberta na tela</Tag> : null}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginVertical: 2 }}>
                  <Avatar nome={v.by.name} size={24} />
                  <Text style={{ fontFamily: font, fontSize: 14, color: c.ink }}>
                    <Text style={{ color: c.mute }}>Responsável: </Text><Text style={{ fontWeight: '600' }}>{v.by.name || 'Não identificado'}</Text>{v.by.uid === user?.uid ? ' (você)' : ''}
                    <Text style={{ color: c.mute }}> · {quando(v.at)}</Text>
                  </Text>
                </View>
                {v.nota && v.nota !== ACAO_L[v.acao] && !['Aprovado e enviado', 'Enviado para aprovação', 'Devolvido para ajustes'].includes(v.nota) ? <Text style={[st.muted, { fontStyle: 'italic' }]}>{v.nota}</Text> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 }}>
                  <Text style={[st.muted, { fontSize: 13 }]}>Assertividade <Text style={{ color: c.ink, fontWeight: '600' }}>{pc(K.acc ?? 0)}</Text></Text>
                  <Text style={[st.muted, { fontSize: 13 }]}>Desvio no ano <Text style={[{ fontWeight: '600' }, tone(K.desv)]}>{mm(K.desv ?? 0)}</Text></Text>
                  {dd != null && Math.abs(dd) >= 0.5 ? <Text style={[st.muted, { fontSize: 13 }]}>vs v{ant!.n} <Text style={[{ fontWeight: '600' }, tone(dd)]}>{dd > 0 ? '+' : '-'}{Math.abs(dd).toFixed(0)} MM</Text></Text> : null}
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {!atual ? <Btn small label="Ver" onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id, v: String(v.n) } })} /> : null}
                <Btn small label="PDF" onPress={() => exportPdf(cleanState(v.state)).catch(() => {})} />
                {!atual && editavel ? <Btn small label="Restaurar" onPress={() => setRest(v)} /> : null}
              </View>
            </Card>
          );
        })}
      </View>
      <Sheet open={!!rest} onClose={() => setRest(null)} title={`Restaurar a v${rest?.n}?`}>
        <Text style={st.muted}>O conteúdo da v{rest?.n} vira uma nova versão (v{meta.versaoAtual + 1}). As versões existentes continuam no histórico.{alterado ? ' Suas alterações não salvas serão descartadas.' : ''}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Btn label="Cancelar" onPress={() => setRest(null)} />
          <Btn label="Restaurar" kind="pri" onPress={async () => { const v = rest; setRest(null); if (v) await restaurar(v); }} />
        </View>
      </Sheet>
    </ScrollView>
  );
}
