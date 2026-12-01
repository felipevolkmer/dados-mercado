// Celular: escolher arquivo pelo seletor do sistema. Baixar o modelo só pela versão web.
import * as DocumentPicker from 'expo-document-picker';

export const podeBaixar = false;

export async function escolherArquivo(accept: string): Promise<{ nome: string; bytes: Uint8Array } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: accept.split(','), copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const buf = await (await fetch(a.uri)).arrayBuffer();
  return { nome: a.name, bytes: new Uint8Array(buf) };
}

export function baixarArquivo(_nome: string, _bytes: Uint8Array, _tipo: string) {}
