// Web: mostra um documento HTML num iframe que cresce até a altura do conteúdo.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

export function HtmlView({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const [h, setH] = useState(1200);
  useEffect(() => {
    const f = ref.current;
    if (!f) return;
    const medir = () => { try { const d = f.contentDocument; if (d?.body) setH(Math.max(400, d.documentElement.scrollHeight + 8)); } catch {} };
    f.addEventListener('load', medir);
    const t = setInterval(medir, 800);
    return () => { f.removeEventListener('load', medir); clearInterval(t); };
  }, [html]);
  return (
    <View style={{ width: '100%', paddingVertical: 24, paddingHorizontal: 8 }}>
      {React.createElement('iframe', { ref, srcDoc: html, title: 'Relatório', sandbox: 'allow-same-origin', style: { border: 0, width: '100%', height: h, display: 'block', maxWidth: 820, margin: '0 auto' } })}
    </View>
  );
}
