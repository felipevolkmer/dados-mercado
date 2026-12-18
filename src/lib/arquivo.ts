// Web: escolher e baixar arquivos pelo navegador.
export const podeBaixar = true;

export function escolherArquivo(accept: string): Promise<{ nome: string; bytes: Uint8Array } | null> {
  return new Promise(resolve => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.onchange = async () => { const f = i.files?.[0]; resolve(f ? { nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : null); };
    i.click();
  });
}

export function baixarArquivo(nome: string, bytes: Uint8Array, tipo: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // o celular pode demorar para começar a baixar
}
