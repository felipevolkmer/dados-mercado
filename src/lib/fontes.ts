// Fontes externas que o botão "Atualizar fontes" consulta. Nova fonte: acrescente aqui.
import { ReportState } from './model';
import { atualizarFocus } from './focus';

type Fonte = (S: ReportState) => Promise<{ S: ReportState; msg: string }>;
const FONTES: Fonte[] = [atualizarFocus];

export async function atualizarFontes(S: ReportState) {
  const msgs: string[] = [];
  for (const f of FONTES) { const r = await f(S); S = r.S; if (r.msg) msgs.push(r.msg); }
  return { S, msg: msgs.join(' · ') || 'Nenhuma fonte externa neste relatório.' };
}
