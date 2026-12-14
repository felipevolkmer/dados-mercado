// Aba Relatórios: lista de todos os relatórios, filtros, versões e criação de relatórios extraordinários.
import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ListaRelatorios } from '@/components/ListaRelatorios';

export default function Relatorios() {
  const { f } = useLocalSearchParams<{ f?: string }>();
  const filtro = f === 'aprovacao' ? 'aprovacao' : 'todos';
  return <ListaRelatorios key={filtro} filtroInicial={filtro} />;
}
