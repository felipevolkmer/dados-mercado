// Web: abre o relatório numa nova janela e chama a impressão (Salvar como PDF).
import { ReportState } from './model';
import { reportHtml } from './reportHtml';

export async function exportPdf(S: ReportState) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('O navegador bloqueou a nova janela. Permita pop-ups para este site.');
  w.document.open();
  w.document.write(reportHtml(S));
  w.document.close();
  w.onload = () => setTimeout(() => w.print(), 300);
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 900);
}
