// Conecta la aplicación con Claude a través del servidor de este repositorio (src/index.ts).
// La página pide «sample» y recibe una función: sample(texto, {signal, onText, images}) → {text}.
(() => {
  const LLAVE = 'codigo';
  let codigo = '', preguntando = null;
  try { codigo = localStorage.getItem(LLAVE) || '' } catch {}
  const fallo = code => Object.assign(new Error(code), { code });

  // Dos ejemplos ya escritos, para ver cómo funciona sin código y sin gastar. Todo es inventado.
  const EJEMPLOS = {
    'Can you tell me about a project you are proud of?': `ES: ¿Me puedes hablar de un proyecto del que estés orgulloso?
Q: yes
KEY: order board · fewer delays · 12 to 5
EN: Sure. I moved our orders to a shared board. Delays went from 12 to 5 a month.
TR: Claro. Pasé los pedidos a un tablero compartido. Los retrasos bajaron de 12 a 5 por mes.
MISS: none`,
    'The meeting was moved to Thursday because the client needs more time.': `ES: La reunión se pasó al jueves porque el cliente necesita más tiempo.
Q: no`,
  };
  const ejemplo = p => {
    const m = p.match(/<heard>\n([\s\S]*?)\n<\/heard>/);
    return m && p.includes('PERFIL INVENTADO') && !p.includes('<job>\n') ? EJEMPLOS[m[1]] : null;
  };

  function pideCodigo(signal, mensaje = '') {
    if (preguntando) return preguntando;
    const d = document.getElementById('acceso'), f = d.querySelector('form'), i = document.getElementById('codigo');
    document.getElementById('codmal').textContent = mensaje;
    i.value = '';
    preguntando = new Promise((ok, no) => {
      let dado = '';
      const corta = () => d.close();
      f.onsubmit = e => { e.preventDefault(); dado = i.value.trim(); if (dado) d.close() };
      document.getElementById('codno').onclick = corta;
      d.addEventListener('close', () => {
        signal?.removeEventListener('abort', corta);
        preguntando = null;
        if (!dado) return no(fallo('not_granted'));
        guarda(dado); ok();
      }, { once: true });
      signal?.addEventListener('abort', corta, { once: true });
      d.showModal();
    });
    return preguntando;
  }
  function guarda(c) {
    codigo = c;
    try { c ? localStorage.setItem(LLAVE, c) : localStorage.removeItem(LLAVE) } catch {}
    dispatchEvent(new Event('codigo'));
  }
  const base64 = blob => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok({ type: blob.type, data: r.result.split(',')[1] });
    r.onerror = () => no(fallo('imagen'));
    r.readAsDataURL(blob);
  });

  async function sample(prompt, { signal, onText, images = [] } = {}) {
    const listoYa = codigo ? null : ejemplo(prompt);
    if (listoYa) { onText?.({ text: listoYa }); return { text: listoYa, grabado: true } }
    if (!(await estado()).listo) throw fallo('sin_configurar');
    if (!codigo) await pideCodigo(signal);
    const body = JSON.stringify({ prompt, images: await Promise.all(images.map(base64)) });
    const pide = () => fetch('/api/claude', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-codigo': codigo }, body });
    let r = await pide();
    while (r.status === 401) { guarda(''); await pideCodigo(signal, 'Ese código no es correcto.'); r = await pide() }
    if (!r.ok) throw fallo((await r.json().catch(() => ({}))).error || 'http_' + r.status);
    let text = '', resto = '', fin = false;
    const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      const lineas = (resto + value).split('\n');
      resto = lineas.pop();
      for (const l of lineas) {
        if (!l) continue;
        const e = JSON.parse(l);
        if (e.error) throw fallo(e.error);
        if (e.reinicio) text = '';
        if (e.fin) fin = true;
        if (e.t) { text += e.t; onText?.({ text }) }
      }
    }
    if (!fin) throw fallo('sin_conexion');
    return { text };
  }
  sample.json = async (prompt, o) => {
    const { text } = await sample(prompt, o), a = text.search(/[[{]/), b = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));
    try { return JSON.parse(text.slice(a, b + 1)) } catch { throw fallo('formato') }
  };
  sample.limits = async () => ({ images: true });

  let ultimo = null;
  const estado = () => ultimo || (ultimo = fetch('/api/estado').then(r => r.json()).catch(() => { ultimo = null; throw fallo('sin_conexion') }));

  window.claude = {
    use: async n => n === 'sample' ? sample : null,
    acceso: { estado, hay: () => !!codigo, pide: () => pideCodigo().catch(() => {}), olvida: () => guarda('') },
  };
})();
