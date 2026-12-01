// Android/iOS: gera o PDF e abre o menu de compartilhamento.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { ReportState, fmtD } from './model';
import { reportHtml } from './reportHtml';

export async function exportPdf(S: ReportState) {
  const { uri } = await Print.printToFileAsync({ html: reportHtml(S) });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Report Mercado ${fmtD(S.cfg.data)}`, UTI: 'com.adobe.pdf' });
  else await Print.printAsync({ uri });
}
