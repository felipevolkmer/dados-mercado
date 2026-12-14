// Celular: a folha completa sai no PDF; aqui fica um aviso com o atalho.
import React from 'react';
import { Text, View } from 'react-native';
import { st } from './ui';

export function HtmlView(_: { html: string }) {
  return (
    <View style={{ padding: 24, gap: 6 }}>
      <Text style={st.p}>No celular, a folha completa abre pelo botão “Baixar PDF”.</Text>
    </View>
  );
}
