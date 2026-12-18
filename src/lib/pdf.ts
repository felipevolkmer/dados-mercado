// Web: monta o PDF no próprio navegador e baixa o arquivo, sem pop-up nem tela de impressão.
import { ReportState, nomeReport } from './model';
import { reportHtml } from './reportHtml';
import { baixarArquivo } from './arquivo';

export async function exportPdf(S: ReportState) {
  const nome = nomeReport(S.cfg.tipo, S.cfg.numero, S.cfg.serieAno, S.cfg.data);
  // As bibliotecas do PDF só são baixadas quando alguém gera um.
  const { htmlParaPdf } = await import('./pdfDesenho');
  const bytes = await htmlParaPdf(reportHtml(S), nome);
  baixarArquivo(`${nome.replace(/\//g, '-').replace(/[^\p{L}\p{N} ._-]/gu, '')}.pdf`, bytes, 'application/pdf');
}
