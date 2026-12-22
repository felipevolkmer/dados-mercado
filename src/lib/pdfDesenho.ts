// Desenha o HTML do relatório em PDF (só web). O navegador calcula o layout num iframe escondido, na
// largura da folha A4; aqui cada texto, fundo, borda, imagem e gráfico é copiado para o PDF na mesma
// posição. O texto continua texto (dá para selecionar e buscar) e os gráficos são vetoriais.
// Vale para o HTML de reportHtml.ts: CSS novo fora do que está tratado abaixo precisa entrar aqui também.
import fontkit from '@pdf-lib/fontkit';
import { LineCapStyle, PDFDocument, PDFFont, PDFImage, PDFPage, degrees, rgb } from 'pdf-lib/dist/pdf-lib.esm.js';

const PX = 72 / 96, MM = 96 / 25.4; // pontos por px; px por mm
const FOLHA = { w: 210 * MM, h: 297 * MM, topo: 12 * MM, lado: 15 * MM, pe: 16 * MM };
const LARGURA = FOLHA.w - 2 * FOLHA.lado, ALTURA = FOLHA.h - FOLHA.topo - FOLHA.pe;

type Cor = { cor: ReturnType<typeof rgb>; a: number } | null;
/** "rgb(…)", "rgba(…)" ou "#rrggbb" → cor do PDF. Transparente = null. */
function cor(s: string | null | undefined): Cor {
  if (!s || s === 'none' || s === 'transparent') return null;
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim());
  if (h) { const x = h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1]; return { cor: rgb(parseInt(x.slice(0, 2), 16) / 255, parseInt(x.slice(2, 4), 16) / 255, parseInt(x.slice(4, 6), 16) / 255), a: 1 }; }
  const m = s.match(/[\d.]+/g);
  if (!m || m.length < 3) return null;
  const a = m[3] == null ? 1 : Number(m[3]);
  return a === 0 ? null : { cor: rgb(Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255), a };
}
const n = (v: string | null, d = 0) => { const x = parseFloat(v ?? ''); return isFinite(x) ? x : d; };

const bytesDe = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Não foi possível carregar a fonte do PDF. Verifique a conexão e tente de novo.');
  return new Uint8Array(await r.arrayBuffer());
};
/** Endereço do arquivo de um require() de asset na web. */
const uriDe = (m: any): string => (typeof m === 'string' ? m : m?.uri ?? m?.default?.uri ?? m?.default);
// Fontes em assets/fonts: Inter só com os caracteres usados em português e símbolos (o corte automático da pdf-lib perde letras).
let fontes: Promise<Uint8Array[]> | null = null;
const buscarFontes = () => {
  fontes ??= Promise.all([
    require('../../assets/fonts/Inter_400Regular.ttf'), require('../../assets/fonts/Inter_700Bold.ttf'), require('../../assets/fonts/Inter_400Regular_Italic.ttf'),
  ].map(m => bytesDe(uriDe(m))));
  fontes.catch(() => { fontes = null; });
  return fontes;
};

/** Monta o relatório num iframe invisível, com a fonte do PDF, para medir onde fica cada coisa. */
async function montar(html: string, ttf: Uint8Array[]) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
  f.style.cssText = `position:fixed;left:-10000px;top:0;width:${LARGURA}px;height:1000px;border:0;visibility:hidden`;
  await new Promise<void>(ok => { f.onload = () => ok(); f.srcdoc = html; document.body.appendChild(f); });
  const d = f.contentDocument!, w = f.contentWindow as Window & typeof globalThis;
  const novas = ttf.map((b, i) => new w.FontFace('RelPdf', b.slice().buffer as ArrayBuffer, { weight: i === 1 ? '700' : '400', style: i === 2 ? 'italic' : 'normal' }));
  for (const x of novas) d.fonts.add(await x.load());
  const st = d.createElement('style');
  // Sem kerning nem ligaduras: a largura de cada palavra fica igual à do PDF.
  st.textContent = `html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{font-family:RelPdf,sans-serif!important;font-kerning:none!important;font-variant-ligatures:none!important;font-variant-numeric:normal!important;font-feature-settings:"calt" 0,"liga" 0!important;font-synthesis:none;text-rendering:geometricPrecision!important}table.pg{table-layout:fixed}p,li,.box{overflow-wrap:anywhere}`;
  d.head.appendChild(st);
  // Tabela que não cabe na folha por causa de uma palavra enorme (um link, por exemplo): deixa quebrar no meio.
  d.querySelectorAll<HTMLElement>('table.t').forEach(t => { if (t.getBoundingClientRect().width > LARGURA + 1) t.style.overflowWrap = 'anywhere'; });
  await Promise.all([...d.images].map(i => (i.complete ? null : new Promise(ok => { i.onload = i.onerror = () => ok(null); }))));
  return { f, d, w };
}

interface Trecho { de: number; ate: number }
/**
 * Onde cortar as páginas: nunca no meio de uma tabela, gráfico ou caixa, nem logo depois de um título. Tabela partida
 * fica desalinhada no modo de leitura dos celulares; só a que não cabe em uma página inteira é cortada, entre linhas.
 */
function paginar(corpo: Element, y0: number, alturaUtil: number): Trecho[] {
  const ATOMO = 'h1,h2,h3,p,li,figure,table.t,table.t tr,.sem,.box,.ass';
  // Folga de 80 px para o título da seção, que acompanha a tabela.
  const inteira = (t: Element) => t.getBoundingClientRect().height <= alturaUtil - 80;
  const at = [...corpo.querySelectorAll(ATOMO)].filter(e => {
    if (e.parentElement!.closest('figure,.sem,.box,.ass,li')) return false;
    if (e.tagName === 'TABLE') return inteira(e);
    return e.tagName !== 'TR' || !inteira(e.closest('table')!);
  }).map(e => {
    const r = e.getBoundingClientRect();
    const gruda = /^H[123]$/.test(e.tagName) || e.matches('.leg') && e.nextElementSibling?.matches('table') || (e.tagName === 'TR' && !!e.querySelector('th'));
    return { de: r.top - y0, ate: r.bottom - y0, gruda };
  }).filter(a => a.ate > a.de);
  // A assinatura nunca fica sozinha na última página: acompanha o bloco anterior.
  if (at.length > 1 && corpo.querySelector('.ass')) at[at.length - 2].gruda = true;
  const fim = corpo.getBoundingClientRect().bottom - y0, pag: Trecho[] = [];
  let ini = 0;
  while (ini < at.length) {
    const de = pag.length ? at[ini].de : 0;
    let k = ini;
    while (k < at.length && at[k].ate - de <= alturaUtil) k++;
    if (k >= at.length) { pag.push({ de, ate: fim }); break; }
    let c = k;
    while (c > ini + 1 && at[c - 1].gruda) c--;
    if (c === ini || (c === ini + 1 && at[ini].gruda && k > ini)) c = Math.max(k, ini + 1);
    pag.push({ de, ate: c < at.length ? at[c].de : fim });
    ini = c;
  }
  return pag.length ? pag : [{ de: 0, ate: fim }];
}

export async function htmlParaPdf(html: string, titulo: string): Promise<Uint8Array> {
  const ttf = await buscarFontes();
  const { f, d, w } = await montar(html, ttf);
  try {
    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    pdf.setTitle(titulo, { showInWindowTitleBar: true }); pdf.setLanguage('pt-BR'); pdf.setAuthor('Celesc – Diretoria de Regulação');
    const [normal, negrito, italico] = await Promise.all(ttf.map(b => pdf.embedFont(b, { features: { liga: false, calt: false, kern: false } })));
    const tem = new Map([normal, negrito, italico].map(x => [x, new Set(x.getCharacterSet())]));
    const limpo = (s: string, ft: PDFFont) => [...s].filter(c => tem.get(ft)!.has(c.codePointAt(0)!)).join('');
    // Altura da letra acima da linha de base, em proporção do tamanho (tabela hhea da Inter).
    const dv = new DataView(ttf[0].buffer, ttf[0].byteOffset), nt = dv.getUint16(4);
    let upm = 1, asc = 0;
    for (let i = 0; i < nt; i++) { const o = 12 + 16 * i, tag = String.fromCharCode(...ttf[0].slice(o, o + 4)), p = dv.getUint32(o + 8); if (tag === 'head') upm = dv.getUint16(p + 18); if (tag === 'hhea') asc = dv.getInt16(p + 4); }
    const ASC = asc / upm;

    const imgs = new Map<string, PDFImage>();
    for (const im of d.images) {
      if (!im.naturalWidth || imgs.has(im.src)) continue;
      if (im.src.startsWith('data:image/png') && im.closest('.hdr')) { imgs.set(im.src, await pdf.embedPng(im.src)); continue; }
      // Mapas: moldura 4:3 igual para todos (a imagem fica inteira, centralizada) e tamanho de impressão leve.
      const mapa = !!im.closest('.maps'), cv = document.createElement('canvas');
      const r = Math.min(1, 1100 / im.naturalWidth);
      cv.width = mapa ? 1100 : Math.round(im.naturalWidth * r); cv.height = mapa ? 825 : Math.round(im.naturalHeight * r);
      const k = Math.min(cv.width / im.naturalWidth, cv.height / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
      const cx = cv.getContext('2d')!; cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
      imgs.set(im.src, await pdf.embedJpg(cv.toDataURL('image/jpeg', 0.88)));
    }

    /** Copia um elemento e tudo dentro dele. (ox, oy) = ponto do iframe que vira o canto da área útil da folha. */
    const desenhar = (pg: PDFPage, raiz: Element, oy: number, de: number, ate: number, topo: number) => {
      const X = (x: number) => (FOLHA.lado + x) * PX, Y = (y: number) => (FOLHA.h - (topo + y - oy)) * PX;
      const palavra = (s: string, x: number, base: number, tam: number, ft: PDFFont, c: Cor) => { const t = limpo(s, ft); if (t && c) pg.drawText(t, { x: X(x), y: Y(base), size: tam * PX, font: ft, color: c.cor, opacity: c.a }); };
      const caixa = (r: DOMRect, raio: number, fundo: Cor, borda: Cor, esp: number) => {
        const a = Math.min(raio, r.width / 2, r.height / 2), W = r.width, H = r.height;
        const dd = a > 0 ? `M${a} 0H${W - a}A${a} ${a} 0 0 1 ${W} ${a}V${H - a}A${a} ${a} 0 0 1 ${W - a} ${H}H${a}A${a} ${a} 0 0 1 0 ${H - a}V${a}A${a} ${a} 0 0 1 ${a} 0Z` : `M0 0H${W}V${H}H0Z`;
        pg.drawSvgPath(dd, { x: X(r.left), y: Y(r.top), scale: PX, color: fundo?.cor, opacity: fundo?.a, borderColor: borda?.cor, borderWidth: borda ? esp : 0 });
      };
      const linha = (x1: number, y1: number, x2: number, y2: number, c: Cor, esp: number, dash?: number[]) => {
        if (c) pg.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: esp * PX, color: c.cor, opacity: c.a, dashArray: dash?.map(v => v * PX) });
      };
      const grafico = (s: SVGSVGElement) => {
        const r = s.getBoundingClientRect(), k = r.width / (s.viewBox.baseVal.width || r.width), gx = (v: number) => r.left + v * k, gy = (v: number) => r.top + v * k;
        for (const e of s.querySelectorAll('*')) {
          const g = (a: string, p = 0) => n(e.getAttribute(a), p), fl = cor(e.getAttribute('fill') ?? '#000000'), tr = cor(e.getAttribute('stroke')), esp = g('stroke-width', 1) * k;
          const dash = e.getAttribute('stroke-dasharray')?.trim().split(/[\s,]+/).map(Number);
          if (e.tagName === 'line') linha(gx(g('x1')), gy(g('y1')), gx(g('x2')), gy(g('y2')), tr, esp, dash?.map(v => v * k));
          else if (e.tagName === 'rect') pg.drawRectangle({ x: X(gx(g('x'))), y: Y(gy(g('y') + g('height'))), width: g('width') * k * PX, height: g('height') * k * PX, color: fl?.cor, borderColor: tr?.cor, borderWidth: tr ? esp * PX : 0 });
          else if (e.tagName === 'circle') pg.drawCircle({ x: X(gx(g('cx'))), y: Y(gy(g('cy'))), size: g('r') * k * PX, color: fl?.cor, borderColor: tr?.cor, borderWidth: tr ? esp * PX : 0 });
          else if (e.tagName === 'path' && e.getAttribute('d')) pg.drawSvgPath(e.getAttribute('d')!, { x: X(r.left), y: Y(r.top), scale: k * PX, color: fl?.cor, borderColor: tr?.cor, borderWidth: tr ? g('stroke-width', 1) : 0, borderDashArray: dash, borderLineCap: e.getAttribute('stroke-linecap') === 'round' ? LineCapStyle.Round : undefined });
          else if (e.tagName === 'text') {
            const ft = g('font-weight', 400) >= 600 ? negrito : normal, tam = g('font-size', 16) * k, t = limpo(e.textContent || '', ft), larg = ft.widthOfTextAtSize(t, tam);
            const anc = e.getAttribute('text-anchor'), rec = anc === 'middle' ? larg / 2 : anc === 'end' ? larg : 0, rot = /rotate\(\s*(-?[\d.]+)/.exec(e.getAttribute('transform') || ''), ang = rot ? Number(rot[1]) : 0, rad = (ang * Math.PI) / 180;
            if (t && fl) pg.drawText(t, { x: X(gx(g('x')) - rec * Math.cos(rad)), y: Y(gy(g('y')) - rec * Math.sin(rad)), size: tam * PX, font: ft, color: fl.cor, rotate: degrees(-ang) });
          }
        }
      };
      const visitar = (e: Element) => {
        const r = e.getBoundingClientRect(), cs = w.getComputedStyle(e);
        if (cs.display === 'none') return;
        const alto = r.height > 0 || r.width > 0;
        if (alto && (r.bottom <= de + 0.5 || r.top >= ate - 0.5) && !(r.height === 0 && r.top >= de && r.top < ate)) return;
        if (e.tagName.toLowerCase() === 'svg') { grafico(e as SVGSVGElement); return; }
        const dentro = r.top >= de - 1 && r.bottom <= ate + 1;
        if (alto && dentro) {
          const fundo = cor(cs.backgroundColor), raio = n(cs.borderTopLeftRadius);
          const lados = (['Top', 'Right', 'Bottom', 'Left'] as const).map(l => ({ l, esp: cs.getPropertyValue(`border-${l.toLowerCase()}-style`) === 'none' ? 0 : n(cs.getPropertyValue(`border-${l.toLowerCase()}-width`)), c: cor(cs.getPropertyValue(`border-${l.toLowerCase()}-color`)), dash: cs.getPropertyValue(`border-${l.toLowerCase()}-style`) === 'dashed' }));
          const inteira = lados.every(x => x.esp > 0);
          if (fundo || inteira) {
            const m = inteira ? lados[0].esp / 2 : 0;
            caixa(new w.DOMRect(r.left + m, r.top + m, r.width - 2 * m, r.height - 2 * m), raio, fundo, inteira ? lados[0].c : null, lados[0].esp);
          }
          if (!inteira) lados.forEach(({ l, esp, c, dash }) => {
            if (!esp) return;
            const m = esp / 2, tr = dash ? [esp * 2, esp * 1.5] : undefined;
            if (l === 'Top') linha(r.left, r.top + m, r.right, r.top + m, c, esp, tr);
            if (l === 'Bottom') linha(r.left, r.bottom - m, r.right, r.bottom - m, c, esp, tr);
            if (l === 'Left') linha(r.left + m, r.top, r.left + m, r.bottom, c, esp, tr);
            if (l === 'Right') linha(r.right - m, r.top, r.right - m, r.bottom, c, esp, tr);
          });
          // Faixa da linha alterada (box-shadow inset do CSS).
          if (cs.boxShadow.includes('inset')) caixa(new w.DOMRect(r.left, r.top, 3, r.height), 0, cor(cs.boxShadow.slice(0, cs.boxShadow.indexOf(')') + 1)), null, 0);
          if (e.tagName === 'IMG') { const im = imgs.get((e as HTMLImageElement).src), b = n(cs.borderTopWidth); if (im) pg.drawImage(im, { x: X(r.left + b), y: Y(r.bottom - b), width: (r.width - 2 * b) * PX, height: (r.height - 2 * b) * PX }); }
          if (e.tagName === 'LI') { const tam = n(cs.fontSize); pg.drawCircle({ x: X(r.left - 10), y: Y(r.top + n(cs.lineHeight, tam * 1.5) / 2 + 0.5), size: tam * 0.17 * PX, color: cor(cs.color)?.cor }); }
        }
        const ft = cs.fontStyle === 'italic' && n(cs.fontWeight) < 600 ? italico : n(cs.fontWeight) >= 600 ? negrito : normal, tam = n(cs.fontSize), c = cor(cs.color);
        for (const no of e.childNodes) {
          if (no.nodeType === 1) { visitar(no as Element); continue; }
          if (no.nodeType !== 3) continue;
          const s = no.nodeValue || '', faixa = d.createRange(), pre = cs.whiteSpace.startsWith('pre');
          const ret = (a: number, b: number) => { faixa.setStart(no, a); faixa.setEnd(no, b); return [...faixa.getClientRects()].filter(q => q.width > 0); };
          // Palavras da mesma linha saem juntas, com o espaçamento da própria fonte; só o texto justificado vai palavra a palavra.
          const partes: { s: string; q: DOMRect }[] = [];
          const por = (a: number, b: number) => {
            const q = ret(a, b)[0], u = partes[partes.length - 1];
            if (!q) return;
            if (u && !pre && cs.textAlign !== 'justify' && Math.abs(u.q.top - q.top) < 2 && q.left >= u.q.right - 1) { u.s += ' ' + s.slice(a, b); u.q = new w.DOMRect(u.q.left, u.q.top, q.right - u.q.left, u.q.height); }
            else partes.push({ s: s.slice(a, b), q });
          };
          for (const m of s.matchAll(/[^\s\u00a0]+/g)) {
            // Palavra comprida pode quebrar em várias linhas: separa pela posição de cada letra.
            let i = m.index, k = i;
            const fimP = i + m[0].length;
            if (ret(i, fimP).length > 1) while (k < fimP) {
              const y1 = ret(i, i + 1)[0]?.top, y2 = ret(k, k + 1)[0]?.top;
              if (y1 != null && y2 != null && Math.abs(y2 - y1) >= 2) { por(i, k); i = k; }
              k++;
            }
            por(i, fimP);
          }
          for (const { s: txt, q } of partes) {
            const meio = q.top + q.height / 2;
            if (meio < de || meio >= ate) continue;
            const sobra = q.width - ft.widthOfTextAtSize(limpo(txt, ft), tam), al = cs.textAlign;
            palavra(txt, q.left + (al === 'right' || al === 'end' ? sobra : al === 'center' ? sobra / 2 : 0), q.top + (q.height - tam * ALT) / 2 + tam * ASC, tam, ft, c);
          }
        }
      };
      visitar(raiz);
    };
    let desc = 0;
    for (let i = 0; i < nt; i++) { const o = 12 + 16 * i; if (String.fromCharCode(...ttf[0].slice(o, o + 4)) === 'hhea') desc = dv.getInt16(dv.getUint32(o + 8) + 6); }
    const ALT = (asc - desc) / upm;

    // O cabeçalho (thead) se repete em todas as páginas, como na impressão.
    const cab = d.querySelector('.hdr')!, corpo = d.querySelector('table.pg>tbody>tr>td')!;
    const rc = corpo.getBoundingClientRect(), cabTopo = cab.getBoundingClientRect().top, cabAlt = rc.top - cabTopo;
    for (const t of paginar(corpo, rc.top, ALTURA - cabAlt)) {
      const pg = pdf.addPage([FOLHA.w * PX, FOLHA.h * PX]);
      desenhar(pg, cab, cabTopo, cabTopo - 1, rc.top, FOLHA.topo);
      desenhar(pg, corpo, rc.top + t.de, rc.top + t.de, rc.top + t.ate, FOLHA.topo + cabAlt);
    }
    return await pdf.save();
  } finally { f.remove(); }
}
