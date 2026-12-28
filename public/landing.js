(() => {
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  const marca = (L, b, a = 'aria-pressed') => L.forEach(x => x.setAttribute(a, x === b));
  const espera = (ms, viva) => new Promise(ok => setTimeout(() => ok(viva()), quieto.matches ? 0 : ms));

  /* videollamada: [pregunta, traducción, ideas clave, respuesta]. Todo inventado. */
  const CASOS = [
    { quien: 'Reclutadora', ini: 'R', q: [
      ['Can you tell me about a project you are proud of?', '¿Me puedes hablar de un proyecto del que estés orgulloso?', 'order board · fewer delays · 12 to 5', 'Sure. I moved our orders to a shared board. Delays went from 12 to 5 a month.'],
      ['Why do you want to work with us?', '¿Por qué quieres trabajar con nosotros?', 'growing team · planning · clients', 'You are growing fast. I like planning, and I work well with clients.']] },
    { quien: 'Líder del equipo', ini: 'L', q: [
      ['Is the new payment page ready for Thursday?', '¿La nueva página de pagos está lista para el jueves?', 'almost · tests today', 'Almost. I am finishing the tests today, so we can launch on Thursday.'],
      ['Is anything blocking you?', '¿Hay algo que te esté bloqueando?', 'one thing · final texts', 'Just one thing. I need the final texts before noon.']] },
    { quien: 'Cliente', ini: 'C', q: [
      ['Why did the delivery date change?', '¿Por qué cambió la fecha de entrega?', 'new address · two more days', 'You asked us to use a new address, so we need two more days.'],
      ['Can you send me a short summary?', '¿Me puedes enviar un resumen corto?', 'yes · today · by email', 'Of course. I will send it by email today.']] }];
  const demo = $('#demo'), casos = $$('#casos button'), [fq, fk, fr] = ['.fq', '.fk', '.fr'].map(s => $(s, demo)), dice = $('.dice', demo);
  let caso = 0, preg = 0, turno = 0, visible = false, manual = false;
  async function escena() {
    const t = ++turno, viva = () => t === turno, C = CASOS[caso], [en, es, k, r] = C.q[preg];
    $('#otra .ini').textContent = C.ini; $('#otra small').textContent = C.quien;
    [fq, fk, fr].forEach(e => e.classList.add('no')); dice.classList.remove('ver'); $('#tu').classList.remove('habla');
    if (!await espera(450, viva)) return;
    fq.textContent = es; fk.textContent = k; fr.textContent = r;
    $('#otra').classList.add('habla'); dice.classList.add('ver'); dice.textContent = quieto.matches ? en : '';
    if (!quieto.matches) for (const w of en.split(' ')) { dice.textContent += (dice.textContent ? ' ' : '') + w; if (!await espera(170, viva)) return; }
    if (!await espera(500, viva)) return;
    fq.classList.remove('no');
    if (!await espera(900, viva)) return;
    $('#otra').classList.remove('habla'); fk.classList.remove('no');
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
  new IntersectionObserver(([e]) => { const antes = visible; visible = e.isIntersecting; if (visible && !antes && !manual) escena(); }, { threshold: .15 }).observe(demo);

  /* nivel */
  const NIV = {
    B2: 'We had many late orders. I made one shared list, and the team checked it every morning.',
    C1: 'We were falling behind on orders, so I set up a shared list that the team reviewed every morning.',
    C2: 'Orders kept slipping through the cracks, so I brought everything into one shared list and made it part of our morning routine.' };
  const niv = $$('#niv button'), pon = b => { marca(niv, b); $('#vozt').textContent = NIV[b.textContent]; };
  niv.forEach(b => b.onclick = () => pon(b)); pon(niv[0]);

  /* pantallas */
  const tabs = $$('.tabs button'), img = $('#cap img');
  const abre = b => { marca(tabs, b, 'aria-selected'); tabs.forEach(t => t.tabIndex = t === b ? 0 : -1); img.src = '/pantalla-' + b.dataset.k + '.webp'; img.alt = b.dataset.alt; $('#cap').setAttribute('aria-labelledby', b.id); };
  tabs.forEach((b, i) => { b.onclick = () => abre(b); b.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); abre(n); }; });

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
  const plano = $('.plano'), [lineas, bola] = $$('svg', plano), punto = $('circle', bola), info = $('.info'), B = {}, L = {};
  let corre = 0;
  for (const [k, n] of Object.entries(N)) { const b = B[k] = document.createElement('button'); b.type = 'button'; b.textContent = n[0]; b.onclick = () => { para(); ver(k); }; plano.append(b); }
  for (const l of LIN) { const p = L[l.join()] = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('vector-effect', 'non-scaling-stroke'); lineas.append(p); }
  const donde = k => N[k][innerWidth <= 640 ? 3 : 2];
  function traza() { for (const k in N) { const [x, y] = donde(k); B[k].style.left = x + '%'; B[k].style.top = y + '%'; } for (const [a, b] of LIN) { const [x, y] = donde(a), [u, v] = donde(b); L[a + ',' + b].setAttribute('d', `M${x * 7} ${y * 4.3}L${u * 7} ${v * 4.3}`); } }
  function ver(k) { const n = N[k]; marca(Object.values(B), B[k]); $('h3', info).textContent = n[0]; $('p', info).textContent = n[1]; const a = $('a', info); a.hidden = !n[4]; if (n[4]) { a.href = REPO + n[4]; a.textContent = n[5]; } }
  function para() { corre++; punto.style.opacity = 0; for (const k in L) L[k].classList.remove('va'); $('#viaje').textContent = 'Ver el recorrido'; }
  function mueve(a, b, viva) { return new Promise(ok => { const t0 = performance.now(), ms = quieto.matches ? 1 : 750; const f = t => { if (!viva()) return ok(false); const q = Math.min(1, Math.max(0, (t - t0) / ms)), e = q * q * (3 - 2 * q), [x, y] = donde(a), [u, v] = donde(b), r = plano.getBoundingClientRect(); punto.setAttribute('cx', (x + (u - x) * e) / 100 * r.width); punto.setAttribute('cy', (y + (v - y) * e) / 100 * r.height); q < 1 ? requestAnimationFrame(f) : ok(true); }; requestAnimationFrame(f); }); }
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
