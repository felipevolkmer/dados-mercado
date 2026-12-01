// Aba Relatório de um relatório: a folha final com resumo ao lado.
import React from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApp } from '@/lib/store';
import { Paper, Pendencias, Resumo } from '@/components/Relatorio';

export default function Folha() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { S, update, somenteLeitura } = useApp();
  const { width } = useWindowDimensions();
  const wide = width >= 1060;
  return (
    <ScrollView contentContainerStyle={{ padding: wide ? 28 : 14, paddingBottom: 64, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1180, flexDirection: wide ? 'row' : 'column', gap: 24, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
          <Paper S={S} editable={!somenteLeitura} onEdit={(k, v) => update(d => { d.edits[k] = v; })} />
        </View>
        <View style={{ width: wide ? 300 : '100%', gap: 12 }}>
          <Resumo S={S} />
          {!somenteLeitura ? <Pendencias S={S} rid={id} /> : null}
        </View>
      </View>
    </ScrollView>
  );
}
