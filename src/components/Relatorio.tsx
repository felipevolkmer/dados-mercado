// Aba Relatório: a folha (o mesmo HTML do PDF), o resumo e as pendências de dados.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MS, ReportState, SEM_COR, calc, missing, mm, mudancas, nf, pc, pcs } from '@/lib/model';
import { reportHtml } from '@/lib/reportHtml';
import { Card, Pill, c, font, st, tone } from './ui';
import { HtmlView } from './HtmlView';

const SEC_NAMES: Record<string, string> = {
  cabecalho: 'Cabeçalho', mudou: 'Leitura da semana', premissas: 'Premissas', realizado: 'Realizado x projetado', clima: 'Clima', economia: 'Economia',
  gd: 'Geração distribuída', acl: 'Mercado livre', riscos: 'Impactos e riscos', marcos: 'Próximos marcos', nota: 'Nota',
};

export function Paper({ S }: { S: ReportState }) {
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 4, overflow: 'hidden', ...({ boxShadow: '0 1px 2px rgba(16,32,48,.08), 0 10px 30px rgba(16,32,48,.10)' } as any), elevation: 3 }}>
      <HtmlView html={reportHtml(S)} />
    </View>
  );
}

const KpiRow = ({ l, v, vt, d }: { l: string; v: string; vt?: number | null; d?: React.ReactNode }) => (
  <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderColor: c.line, flexGrow: 1, flexBasis: 170 }}>
    <Text style={st.muted}>{l}</Text>
    <Text style={[{ fontFamily: font, fontSize: 24, fontWeight: '600', color: c.ink, fontVariant: ['tabular-nums'] }, tone(vt)]}>{v}</Text>
    {d ? <View style={{ marginTop: 3 }}>{d}</View> : null}
  </View>
);

export function Resumo({ S }: { S: ReportState }) {
  const K = calc(S), Y = S.cfg.ano, mud = mudancas(S).length;
  return (
    <Card style={{ overflow: 'hidden' }}>
      <Text style={[st.muted, { padding: 16, paddingBottom: 8, fontWeight: '600', fontSize: 13 }]}>Resumo da semana</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, paddingBottom: 12 }}>
        {(['mercado', 'receita', 'contratacao'] as const).map(k => {
          const s = S.semaforo[k], [fg, bg] = SEM_COR[s];
          return <Text key={k} style={{ fontFamily: font, fontSize: 11.5, fontWeight: '700', color: fg, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' }}>{k === 'contratacao' ? 'Contratação' : k === 'mercado' ? 'Mercado' : 'Receita'}: {s}</Text>;
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <KpiRow l={`Desvio de receita ${Y}`} v={K.totOrc ? mm(K.desv) : '–'} vt={K.totOrc ? K.desv : null} d={K.totOrc ? <Pill v={K.desvPct}>{pcs(K.desvPct)} · assertividade {pc(K.acc)}</Pill> : null} />
        <KpiRow l={`Mercado ${Y} · ${S.cfg.un}`} v={nf(S.merc.ano, 0)} d={S.merc.anoVar != null ? <Pill v={S.merc.anoVar}>{pcs(S.merc.anoVar / 100)} a/a</Pill> : null} />
        <KpiRow l={`Contratação ${Y}`} v={S.riscos.contr == null ? '–' : nf(S.riscos.contr, 1) + '%'} d={<Text style={[st.muted, { fontSize: 12.5 }]}>faixa {nf(S.riscos.limInf ?? 100, 0)}–{nf(S.riscos.limite ?? 105, 0)}%</Text>} />
        <KpiRow l="Mudanças desde o anterior" v={S.prev ? String(mud) : '–'} d={<Text style={[st.muted, { fontSize: 12.5 }]}>{S.prev ? `indicadores · receita até ${MS[S.cfg.ref - 1].toLowerCase()}` : 'primeiro report da série'}</Text>} />
      </View>
    </Card>
  );
}

export function Pendencias({ S, rid }: { S: ReportState; rid: string }) {
  const m = missing(S), pend = Object.entries(m).filter(([, v]) => v > 0);
  return (
    <Card style={{ padding: 16, gap: 8 }}>
      <Text style={[st.muted, { fontWeight: '600', fontSize: 13 }]}>Preenchimento</Text>
      {pend.length ? pend.map(([k, v]) => (
        <Pressable key={k} onPress={() => router.push({ pathname: '/relatorio/[id]/dados', params: { id: rid, s: k } })} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.acc }} />
          <Text style={[st.p, { fontSize: 13.5, textDecorationLine: 'underline' }]}>{SEC_NAMES[k] || k}: {v} {v > 1 ? 'itens' : 'item'} em branco</Text>
        </Pressable>
      )) : (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.pos }} /><Text style={[st.p, { fontSize: 13.5 }]}>Todas as seções preenchidas</Text></View>
      )}
      <Text style={[st.muted, { fontSize: 12.5, marginTop: 4 }]}>Os dados vieram do report anterior. Atualize o que mudou na aba Dados: o relatório destaca as mudanças sozinho.</Text>
    </Card>
  );
}
