// Catálogo de modelos de relatório.
//
// Cada modelo define a planilha Excel de entrada (layout fixo), os cálculos, os gráficos,
// as seções de texto e o PDF. Hoje existe um modelo, o Report Mercado semanal; os próximos
// entram aqui com o mesmo formato e passam a aparecer na página inicial e em "Novo relatório".
import type { ReportState } from '@/lib/model';
import { emptyState, cleanState } from '@/lib/model';
import { gerarPlanilha, lerPlanilha } from '@/lib/planilha';
import { reportHtml } from '@/lib/reportHtml';

export interface Modelo {
  id: string;
  nome: string;
  descricao: string;
  /** Cor de destaque no card do modelo. */
  cor: string;
  /** Abre um relatório novo toda segunda-feira, com prazo de emissão na quinta. */
  semanal: boolean;
  vazio: () => ReportState;
  limpar: (st: unknown) => ReportState;
  gerarPlanilha: (st: ReportState) => Uint8Array;
  lerPlanilha: (bytes: Uint8Array) => { estado: ReportState; avisos: string[] };
  html: (st: ReportState) => string;
}

export const MODELOS: Modelo[] = [
  {
    id: 'semanal',
    nome: 'Report Mercado semanal',
    descricao: 'Premissas, realizado x projetado, clima, economia, GD, mercado livre e contratação. Aberto toda segunda, emitido na quinta.',
    cor: '#17324d',
    semanal: true,
    vazio: emptyState, limpar: cleanState, gerarPlanilha, lerPlanilha, html: reportHtml,
  },
];

export const MODELO_PADRAO = 'semanal';
export const modeloDe = (id?: string) => MODELOS.find(m => m.id === id) || MODELOS[0];
