(() => {
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  const marca = (L, b, a = 'aria-pressed') => L.forEach(x => x.setAttribute(a, x === b));
  const espera = (ms, viva) => new Promise(ok => setTimeout(() => ok(viva()), quieto.matches ? 0 : ms));

  const fino = matchMedia('(hover:hover) and (pointer:fine)');

  /* La luz de la aplicación: respira en reposo, crece con la voz, sigue al cursor y se acomoda en la sección visible.
     data-luz marca dónde se posa y con qué intensidad. */
  const luz = (() => {
    const c = $('#luz'), x = c.getContext('2d'), S = [[0, 1], [.3, .96], [.46, .82], [.6, .58], [.74, .31], [.87, .1], [1, 0]], ANC = $$('[data-luz]');
    let W, H, T, p, cur = null, g = null, t = 0, lv = 0, voz = 0, pulso = 0, last = 0, guia = null, ondas = [];
    function mide() {
      const w = Math.round(innerWidth / 3), h = Math.round(innerHeight / 3); if (w !== W || h !== H) { W = c.width = w; H = c.height = h; }
      let e, m = 1e9; for (const a of ANC) { const r = a.getBoundingClientRect(), d = Math.abs((Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2 - innerHeight / 2) + (r.bottom < 60 || r.top > innerHeight - 60 ? 1e5 : 0); if (d < m) { m = d; e = a; } }
      const b = e.getBoundingClientRect(), fuera = m > 1e4, R = Math.min(innerWidth * .4, 400);
      T = fuera ? [innerWidth * .86, innerHeight * .3, R * .8, .6] : [b.left + b.width / 2, b.top + b.height * .56, R * Math.min(1, .55 + b.width / 1600) * (innerWidth < 640 ? 1 : .94), +e.dataset.luz];
      if (guia && !fuera) { const q = guia(); if (q) { T[0] = q[0]; T[1] = q[1]; T[2] = R * .6; } }
      T[3] = Math.min(1, T[3]);
    }
    function gota(X, Y, r, q, col, al) { x.save(); x.translate(X, Y); x.scale(r, r * q); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [o, v] of S) g.addColorStop(o, `rgba(${col},${v * al})`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
    function pinta() {
      x.clearRect(0, 0, W, H);
      const q = t % 10, resp = q < 4 ? .5 - .5 * Math.cos(q / 4 * Math.PI) : .5 + .5 * Math.cos((q - 4) / 6 * Math.PI);
      let [X, Y, r, a] = p; r = r / 3 * (1 + .06 * resp + .22 * lv); X /= 3; Y /= 3; const m = .12 + .1 * lv;
      if (g) { X += (g[0] / 3 - X) * .16; Y += (g[1] / 3 - Y) * .16; }
      gota(X, Y + r * .1, r * 2, .92, '150,212,255', .4 * a); gota(X + r * m * Math.sin(t * .43), Y - r * (.16 + m * .4 * Math.sin(t * .37)), r, .98, '168,228,255', a);
      gota(X - r * m * Math.sin(t * .31 + 1), Y + r * .08, r * .98, .94, '104,192,255', .9 * a); gota(X + r * m * 1.2 * Math.sin(t * .52 + 2), Y + r * (.36 + .05 * Math.sin(t * .6)), r * .8, .72, '64,142,255', .8 * a);
      if (g) gota(g[0] / 3, g[1] / 3, 62 * g[2] + 1, 1, '120,204,255', .55 * g[2]);
      for (const o of ondas) gota(o.x / 3, o.y / 3, 20 + 130 * o.e, 1, '92,186,255', .6 * (1 - o.e) ** 2);
    }
    const ya = () => { mide(); p = [...T]; pinta(); };
    function bucle(n) {
      requestAnimationFrame(bucle); if (document.hidden || quieto.matches) return;
      const d = Math.min(.05, (n - last) / 1000); last = n; t += d; mide();
      pulso = Math.max(0, pulso - d * 1.6); lv += (Math.max(voz, pulso) - lv) * Math.min(1, d * 6);
      p = p.map((q, i) => q + (T[i] - q) * Math.min(1, d * 3.2));
      if (cur) { g ??= [...cur, 0]; g[0] += (cur[0] - g[0]) * Math.min(1, d * 7); g[1] += (cur[1] - g[1]) * Math.min(1, d * 7); g[2] += (1 - g[2]) * Math.min(1, d * 4); } else if (g && (g[2] -= d * 2) <= 0) g = null;
      ondas = ondas.filter(o => (o.e += d * 1.1) < 1); pinta();
      $$('.on path').forEach((e, i) => e.style.transform = lv > .02 ? `scaleY(${1 + lv * .6 * Math.sin(t * 9 + i * 1.7)})` : '');
    }
    ya(); requestAnimationFrame(bucle); for (const e of ['resize', 'scroll']) addEventListener(e, () => quieto.matches && ya(), { passive: true });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') cur = [e.clientX, e.clientY]; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cur = null);
    addEventListener('pointerdown', e => { if (!quieto.matches) ondas.push({ x: e.clientX, y: e.clientY, e: 0 }); }, { passive: true });
    return { voz: v => voz = v, late: () => pulso = 1, guia: f => guia = f };
  })();

  // El vidrio se ilumina donde pasa el cursor o el dedo
  const VID = '.gl,.pan'; let tocado;
  const alumbra = e => { const v = e.target.closest?.(VID); if (tocado !== v) { tocado?.classList.remove('toca'); v?.classList.add('toca'); tocado = v; } if (v) { const r = v.getBoundingClientRect(); v.style.setProperty('--x', e.clientX - r.left + 'px'); v.style.setProperty('--y', e.clientY - r.top + 'px'); } };
  addEventListener('pointermove', alumbra, { passive: true }); addEventListener('pointerdown', alumbra, { passive: true });

  /* teléfono: se toca «Escuchar» y responde. Si nadie lo toca, se muestra solo una vez. */
  const cel = $('#cel'), hi = $('.hi'), res = $('.res'), [q, k, r, tr] = ['.q', '.k', '.s', '.t'].map(z => $(z, res)), mic = $('#mic'), micl = $('#micl'), amp = $('#amp'), sig = $('#sig'), capa = $('.capa');
  const EJ = [
    ['Can you tell me about a project you are proud of?', '¿Me puedes hablar de un proyecto del que estés orgulloso?', 'order board · fewer delays · 12 to 5', 'Sure. I moved our orders to a shared board. Delays went from 12 to 5 a month.', 'Claro. Pasé los pedidos a un tablero compartido. Los retrasos bajaron de 12 a 5 por mes.', 'Sure. Our orders were in many files, so I moved them to one shared board. The team checked it every morning. Delays went from 12 to 5 a month.', 'Claro. Los pedidos estaban en muchos archivos, así que los pasé a un tablero compartido. El equipo lo revisaba cada mañana. Los retrasos bajaron de 12 a 5 por mes.'],
    ['How do you work with a difficult client?', '¿Cómo trabajas con un cliente difícil?', 'listen first · write it down · next step', 'I listen first. Then I write down what we agreed and send it the same day.', 'Primero escucho. Luego escribo lo que acordamos y lo envío el mismo día.', 'I listen first and ask what matters most to them. Then I write down what we agreed and send it the same day, with the next step and a date.', 'Primero escucho y pregunto qué es lo más importante. Luego escribo lo que acordamos y lo envío el mismo día, con el siguiente paso y una fecha.']];
  let ej = 0, vez = 0, usado = false;
  const palabras = async (el, txt, ms, viva) => { if (quieto.matches) { el.textContent = txt; return viva(); } el.textContent = ''; for (const w of txt.split(' ')) { el.textContent += (el.textContent ? ' ' : '') + w; if (!await espera(ms, viva)) return false; } return true; };
  async function oye(solo) {
    if (!solo) usado = true;
    const v = ++vez, viva = () => v === vez, [en, es, ideas, corta, trad] = EJ[ej];
    cel.classList.remove('idle'); hi.hidden = true; res.hidden = false; res.className = 'res oye'; amp.hidden = sig.hidden = true; amp.textContent = 'Ampliar'; micl.textContent = 'Escuchando'; k.textContent = r.textContent = tr.textContent = '';
    q.lang = 'en'; luz.voz(.9); luz.late();
    if (!await palabras(q, en, 190, viva)) return;
    luz.voz(.25); if (!await espera(550, viva)) return;
    q.classList.add('no'); if (!await espera(380, viva)) return;
    res.classList.remove('oye'); q.lang = 'es'; q.textContent = es; k.textContent = ideas; k.classList.add('no'); q.classList.remove('no');
    if (!await espera(500, viva)) return; k.classList.remove('no');
    if (!await espera(450, viva) || !await palabras(r, corta, 70, viva)) return;
    tr.textContent = trad; tr.classList.add('no'); if (!await espera(60, viva)) return; tr.classList.remove('no');
    luz.voz(0); micl.textContent = 'Escuchar'; amp.hidden = sig.hidden = false;
  }
  mic.onclick = () => { if (micl.textContent === 'Escuchando') return; if (!res.hidden) ej = (ej + 1) % EJ.length; oye(); };
  sig.onclick = () => { ej = (ej + 1) % EJ.length; oye(); };
  amp.onclick = () => { usado = true; const m = res.classList.toggle('mas'), e = EJ[ej]; amp.textContent = m ? 'Acortar' : 'Ampliar'; r.textContent = e[m ? 5 : 3]; tr.textContent = e[m ? 6 : 4]; luz.late(); };
  const ALT = { practicar: 'Pantalla Practicar, con una pregunta para repasar', guardadas: 'Pantalla de conversaciones guardadas', perfil: 'Pantalla Mi perfil, con un perfil inventado', preparar: 'Pantalla Preparar, con la empresa, el modo y el nivel de inglés' };
  const nav = $$('.nv button'), ir = n => { usado = true; marca(nav, nav.find(b => b.dataset.ir === n)); capa.hidden = true; if (n !== 'vivo') { capa.src = `/pantalla-${n}.webp`; capa.alt = ALT[n]; void capa.offsetWidth; capa.hidden = false; } $$('.px>:not(.capa,.nv)').forEach(e => e.inert = n !== 'vivo'); luz.late(); };
  $$('.px [data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  capa.onclick = () => capa.src.includes('preparar') && ir('vivo');
  cel.classList.add('idle'); setTimeout(() => { if (!usado && !quieto.matches && scrollY < innerHeight) oye(true); }, 4500);
  if (fino.matches && !quieto.matches) addEventListener('pointermove', e => { if (scrollY > innerHeight) return; cel.style.setProperty('--ry', (e.clientX / innerWidth - .5) * 9 + 'deg'); cel.style.setProperty('--rx', (.5 - e.clientY / innerHeight) * 6 + 'deg'); }, { passive: true });

  /* videollamada: [pregunta, traducción, ideas clave, respuesta]. Todo inventado. */
  const CASOS = [
    { quien: 'Reclutadora', foto: 'reclutadora', q: [
      ['Can you tell me about a project you are proud of?', '¿Me puedes hablar de un proyecto del que estés orgulloso?', 'order board · fewer delays · 12 to 5', 'Sure. I moved our orders to a shared board. Delays went from 12 to 5 a month.'],
      ['Why do you want to work with us?', '¿Por qué quieres trabajar con nosotros?', 'growing team · planning · clients', 'You are growing fast. I like planning, and I work well with clients.']] },
    { quien: 'Líder del equipo', foto: 'lider', q: [
      ['Is the new payment page ready for Thursday?', '¿La nueva página de pagos está lista para el jueves?', 'almost · tests today', 'Almost. I am finishing the tests today, so we can launch on Thursday.'],
      ['Is anything blocking you?', '¿Hay algo que te esté bloqueando?', 'one thing · final texts', 'Just one thing. I need the final texts before noon.']] },
    { quien: 'Cliente', foto: 'cliente', q: [
      ['Why did the delivery date change?', '¿Por qué cambió la fecha de entrega?', 'new address · two more days', 'You asked us to use a new address, so we need two more days.'],
      ['Can you send me a short summary?', '¿Me puedes enviar un resumen corto?', 'yes · today · by email', 'Of course. I will send it by email today.']] }];
  const demo = $('#demo'), casos = $$('#casos button'), [fq, fk, fr] = ['.fq', '.fk', '.fr'].map(s => $(s, demo)), dice = $('.dice', demo);
  let caso = 0, preg = 0, turno = 0, visible = false, manual = false;
  const foto = $('#otra img'); let puesta;
  function cara(f) { if (puesta === f) return; const i = new Image(), src = `/persona-${puesta = f}.webp`; foto.classList.add('no'); i.onload = i.onerror = () => setTimeout(() => { if (puesta === f) { foto.src = src; foto.classList.remove('no'); } }, 250); i.src = src; }
  async function escena() {
    const t = ++turno, viva = () => t === turno, C = CASOS[caso], [en, es, k, r] = C.q[preg];
    cara(C.foto); $('#otra small').textContent = C.quien;
    [fq, fk, fr].forEach(e => e.classList.add('no')); dice.classList.remove('ver'); $('#tu').classList.remove('habla');
    if (!await espera(450, viva)) return;
    fq.textContent = es; fk.textContent = k; fr.textContent = r;
    luz.voz(.8); $('#otra').classList.add('habla'); dice.classList.add('ver'); dice.textContent = quieto.matches ? en : '';
    if (!quieto.matches) for (const w of en.split(' ')) { dice.textContent += (dice.textContent ? ' ' : '') + w; if (!await espera(170, viva)) return; }
    if (!await espera(500, viva)) return;
    fq.classList.remove('no');
    if (!await espera(900, viva)) return;
    luz.voz(0); $('#otra').classList.remove('habla'); fk.classList.remove('no');
    if (!await espera(450, viva)) return;
    fr.classList.remove('no');
    if (!await espera(900, viva)) return;
    $('#tu').classList.add('habla');
    if (quieto.matches || !await espera(6000, viva) || !visible || manual) return;
    otra();
  }
  // Al terminar las preguntas de un caso pasa al siguiente, hasta que la persona elige uno.
  function otra() { if (++preg >= CASOS[caso].q.length) { preg = 0; if (!manual) caso = (caso + 1) % CASOS.length; } marca(casos, casos[caso]); escena(); }
  casos.forEach((b, i) => b.onclick = () => { manual = true; caso = i; preg = 0; marca(casos, b); escena(); });
  $('#otra2').onclick = () => { manual = true; otra(); };
  new IntersectionObserver(([e]) => { const antes = visible; visible = e.isIntersecting; if (visible && !antes && !manual) escena(); if (!visible && antes) { turno++; luz.voz(0); manual = false; } }, { threshold: .15 }).observe(demo);

  // comparar y mover la ventana
  const flota = $('.flota'), con = $$('#con button'); let dx = 0, dy = 0;
  con.forEach((b, i) => b.onclick = () => { marca(con, b); flota.classList.toggle('fuera', !!i); flota.inert = !!i; luz.late(); });
  const mueveA = (x, y) => { const P = $('.pant').getBoundingClientRect(), F = flota.getBoundingClientRect(), l = F.left - dx, t = F.top - dy; dx = Math.max(P.left + 8 - l, Math.min(P.right - 8 - F.width - l, x)); dy = Math.max(P.top + 8 - t, Math.min(P.bottom - 8 - F.height - t, y)); flota.style.setProperty('--dx', dx + 'px'); flota.style.setProperty('--dy', dy + 'px'); };
  flota.onpointerdown = e => { const x = e.clientX - dx, y = e.clientY - dy; flota.setPointerCapture(e.pointerId); flota.classList.add('mueve'); flota.onpointermove = m => mueveA(m.clientX - x, m.clientY - y); };
  flota.onpointerup = flota.onpointercancel = () => { flota.onpointermove = null; flota.classList.remove('mueve'); };
  flota.onkeydown = e => { const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (d) { e.preventDefault(); mueveA(dx + d[0], dy + d[1]); } };
  addEventListener('resize', () => mueveA(0, 0));

  /* nivel */
  const NIV = {
    B2: 'We had many late orders. I made one shared list, and the team checked it every morning.',
    C1: 'We were falling behind on orders, so I set up a shared list that the team reviewed every morning.',
    C2: 'Orders kept slipping through the cracks, so I brought everything into one shared list and made it part of our morning routine.' };
  const niv = $$('#niv button'), pon = b => { marca(niv, b); $('#vozt').textContent = NIV[b.textContent]; };
  niv.forEach(b => b.onclick = () => pon(b)); pon(niv[0]);

  /* pantallas: se eligen con las pestañas, tocando un teléfono o deslizando */
  const tabs = $$('.tabs button'), carro = $('#carro'), fotos = $$('img', carro); const nf = fotos.length; let act = 1, x0 = null;
  function abre(n) { act = (n + tabs.length) % tabs.length; marca(tabs, tabs[act], 'aria-selected'); tabs.forEach((t, i) => t.tabIndex = i === act ? 0 : -1); carro.setAttribute('aria-labelledby', tabs[act].id);
    fotos.forEach((f, i) => { let o = i - act; if (o > nf / 2) o -= nf; if (o < -nf / 2) o += nf; f.style.setProperty('--o', o); f.style.setProperty('--a', Math.abs(o)); f.style.zIndex = 9 - Math.abs(o); f.setAttribute('aria-hidden', i !== act); }); }
  tabs.forEach((b, i) => { b.onclick = () => { abre(i); luz.late(); }; b.onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); abre(act + d); tabs[act].focus(); }; });
  carro.onpointerdown = e => x0 = e.clientX;
  carro.onpointerup = e => { if (x0 === null) return; const d = e.clientX - x0, n = fotos.indexOf(e.target); x0 = null; if (Math.abs(d) > 40) abre(act + (d < 0 ? 1 : -1)); else if (n >= 0) abre(n); luz.late(); };
  carro.onpointercancel = () => x0 = null; abre(act);

  /* mapa: posición ancha, posición en celular */
  const REPO = $('header .b').href + '/blob/main/';
  const N = {
    voz: ['La llamada', 'La otra persona habla en inglés y el micrófono la oye por los parlantes.', [13, 22], [25, 9]],
    nav: ['Tu navegador', 'Convierte la voz en texto y junta los trozos hasta tener la frase completa.', [44, 22], [75, 9], 'public/app/index.html', 'Ver la aplicación'],
    per: ['Tu perfil', 'Tu experiencia, la oferta y tus archivos. Se guardan en tu navegador y acompañan a cada pregunta.', [13, 66], [25, 30], 'public/app/index.html', 'Ver cómo se usa'],
    srv: ['Cloudflare', 'Revisa el código de acceso, limita el uso y pasa el texto a Claude. No guarda lo que se dice.', [84, 22], [75, 78], 'src/index.ts', 'Ver el servidor'],
    cla: ['Claude', 'Traduce la frase, decide si es una pregunta y redacta la respuesta con tu perfil.', [84, 66], [25, 78], 'public/app/claude.js', 'Ver la conexión'],
    pan: ['Tu pantalla', 'La traducción, las ideas clave y la respuesta aparecen cerca de tu cámara.', [44, 66], [50, 52], 'public/app/index.html', 'Ver la ventana flotante'] };
  const LIN = [['voz', 'nav'], ['per', 'nav'], ['nav', 'srv'], ['srv', 'cla'], ['cla', 'pan']];
  const plano = $('.plano'), lineas = $('svg', plano), punto = $('.bola', plano), info = $('.info'), B = {}, L = {};
  let corre = 0, pos = null; // la luz de la página acompaña al punto elegido
  luz.guia(() => { const r = plano.getBoundingClientRect(); return pos && r.top < innerHeight * .62 && r.bottom > innerHeight * .4 ? [r.left + r.width * pos[0] / 100, r.top + r.height * pos[1] / 100] : null; });
  for (const [k, n] of Object.entries(N)) { const b = B[k] = document.createElement('button'); b.type = 'button'; b.textContent = n[0]; b.onclick = () => { para(); ver(k); }; plano.append(b); }
  for (const l of LIN) { const p = L[l.join()] = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('vector-effect', 'non-scaling-stroke'); lineas.append(p); }
  const donde = k => N[k][innerWidth <= 640 ? 3 : 2];
  function traza() { for (const k in N) { const [x, y] = donde(k); B[k].style.left = x + '%'; B[k].style.top = y + '%'; } for (const [a, b] of LIN) { const [x, y] = donde(a), [u, v] = donde(b); L[a + ',' + b].setAttribute('d', `M${x * 7} ${y * 4.3}L${u * 7} ${v * 4.3}`); } }
  function ver(k) { const n = N[k]; pos = donde(k); luz.late(); marca(Object.values(B), B[k]); $('h3', info).textContent = n[0]; $('p', info).textContent = n[1]; const a = $('a', info); a.hidden = !n[4]; if (n[4]) { a.href = REPO + n[4]; a.textContent = n[5]; } }
  function para() { corre++; punto.style.opacity = 0; for (const k in L) L[k].classList.remove('va'); $('#viaje').textContent = 'Ver el recorrido'; }
  function mueve(a, b, viva) { return new Promise(ok => { const t0 = performance.now(), ms = quieto.matches ? 1 : 750; const f = t => { if (!viva()) return ok(false); const q = Math.min(1, Math.max(0, (t - t0) / ms)), e = q * q * (3 - 2 * q), [x, y] = donde(a), [u, v] = donde(b), X = x + (u - x) * e, Y = y + (v - y) * e; punto.style.left = X + '%'; punto.style.top = Y + '%'; pos = [X, Y]; q < 1 ? requestAnimationFrame(f) : ok(true); }; requestAnimationFrame(f); }); }
  $('#viaje').onclick = async () => {
    if ($('#viaje').textContent === 'Detener') return para();
    para(); const c = corre, viva = () => c === corre, pausa = () => new Promise(ok => setTimeout(() => ok(viva()), 2300));
    $('#viaje').textContent = 'Detener'; ver('voz'); if (!await pausa()) return;
    for (const [a, b] of LIN) { L[a + ',' + b].classList.add('va'); if (a === 'per') { ver('per'); if (!await pausa()) return; } if (!quieto.matches) punto.style.opacity = 1; if (!await mueve(a, b, viva)) return; punto.style.opacity = 0; if (a !== 'per') { ver(b); if (!await pausa()) return; } }
    corre++; $('#viaje').textContent = 'Ver otra vez';
  };
  addEventListener('resize', traza); traza(); ver('voz');

  $('#copia').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('#cmd').textContent); b.textContent = 'Copiado'; } catch { getSelection().selectAllChildren($('#cmd')); b.textContent = 'Seleccionado'; } setTimeout(() => b.textContent = 'Copiar', 1800); };
})();
