// Prueba de extremo a extremo: levanta el Worker, un Claude simulado y un navegador con voz simulada.
// No usa claves reales ni gasta saldo. Uso: npm test, npm test app, npm test landing
// (CHROMIUM=/ruta/al/navegador si hace falta)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const PARTE = process.argv[2] ?? 'todo', app = PARTE !== 'landing', landing = PARTE !== 'app';
const PUERTO = app ? 8788 : 8789, CLAUDE = PUERTO + 100;
const CODIGO = 'codigo-de-prueba-0001', URL0 = 'http://127.0.0.1:' + PUERTO, pedidos = [];
let modo = 'bien';
const falso = createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c;
  const p = JSON.parse(b); pedidos.push(p);
  if (modo === 'limite') { r.writeHead(429, { 'content-type': 'application/json' }); return r.end('{"type":"error","error":{"type":"rate_limit_error","message":"x"}}'); }
  const t = p.messages[0].content.at(-1).text;
  const sal = t.startsWith('Summarize') ? JSON.stringify({ tema: 'Hablaron de tu trabajo actual.', preguntas: ['Qué haces en tu trabajo'], promesas: ['Enviar el portafolio el viernes'], pasos: [], correo: 'Subject: Thank you\n\nHi [Name],\n\nThank you for your time.', correoes: 'Asunto: Gracias' })
    : t.includes('<message>') ? 'MSG: none\nEN: What does success look like in this role?\nTR: ¿Cómo se ve el éxito en este puesto?\nEN: Who would I work with?\nTR: ¿Con quién trabajaría?\nNOTE: none'
    : 'ES: ¿Qué haces en tu trabajo actual?\nQ: yes\nKEY: projects · 5 people\nEN: I coordinate projects and lead a small team.\nTR: Coordino proyectos y lidero un equipo pequeño.\nMISS: none';
  r.writeHead(200, { 'content-type': 'text/event-stream' });
  const ev = (type, o) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
  ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: p.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (let i = 0; i < sal.length; i += 25) ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: sal.slice(i, i + 25) } });
  ev('content_block_stop', { index: 0 });
  ev('message_delta', { delta: { stop_reason: modo === 'rechazo' ? 'refusal' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } });
  ev('message_stop', {}); r.end();
}).listen(CLAUDE);

const vars = `/tmp/velumo-${PUERTO}.vars`;
async function worker(texto) {
  writeFileSync(vars, texto);
  const w = spawn('npx', ['wrangler', 'dev', '--port', String(PUERTO), '--inspector-port', '0', '--persist-to', '/tmp/velumo-' + PUERTO, '--ip', '127.0.0.1', '--env-file', vars, '--show-interactive-dev-session=false'], { stdio: 'pipe', detached: true });
  let log = ''; w.stdout.on('data', d => log += d); w.stderr.on('data', d => log += d);
  for (let i = 0; i < 80; i++) { try { if ((await fetch(URL0 + '/api/estado')).ok) return { para: async () => { process.kill(-w.pid, 'SIGTERM'); await new Promise(r => w.once('exit', r)); }, log: () => log }; } catch {} await new Promise(r => setTimeout(r, 500)); }
  console.error(log); throw new Error('El Worker no arrancó');
}
const llama = (codigo, cuerpo = { prompt: 'hola' }) => fetch(URL0 + '/api/claude', { method: 'POST', headers: { 'content-type': 'application/json', 'x-codigo': codigo }, body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) });
const VOZ = () => {
  class R { start() { window.rec = this; setTimeout(() => this.onstart?.(), 10); } stop() {} abort() {} }
  window.SpeechRecognition = window.webkitSpeechRecognition = R;
  window.oye = t => window.rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] });
};
rmSync('/tmp/velumo-' + PUERTO, { recursive: true, force: true }); // los límites de uso se recuerdan entre ejecuciones
let w, b;
const FOTOS = process.env.FOTOS; if (FOTOS) mkdirSync(FOTOS, { recursive: true });
try {
  let p;
  b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errores = [];
  const abre = async (ancho, alto, ruta) => { const p = await b.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2 }); p.on('pageerror', e => errores.push(String(e))); p.on('console', m => m.type() === 'error' && !/status of (401|404|429)/.test(m.text()) && errores.push(m.text())); await p.addInitScript(VOZ); await p.goto(URL0 + ruta); await p.waitForTimeout(500); return p; };
  const foto = async (p, n) => FOTOS && (await p.waitForTimeout(3000), await p.screenshot({ path: `${FOTOS}/${n}.png` }));
  if (app) {
  // 1. Sin configurar: cerrado, y el ejemplo funciona
  w = await worker('# vacío\n');
  assert.deepEqual(await (await fetch(URL0 + '/api/estado')).json(), { listo: false });
  assert.equal((await llama(CODIGO)).status, 503);
  p = await abre(390, 844, '/app/');
  await foto(p, 'inicio');
  await p.click('#ej'); await p.waitForTimeout(300);
  assert.match(await p.innerText('#say'), /shared board/); assert.match(await p.innerText('#miss'), /Ejemplo ya escrito/);
  await foto(p, 'respuesta');
  await p.fill('#ask', '¿Cómo digo hola?'); await p.press('#ask', 'Enter'); await p.waitForTimeout(400);
  assert.match(await p.innerText('#hilo'), /todavía no está conectado Claude/);
  await p.close(); await w.para();

  // 2. Código corto: sigue cerrado
  w = await worker('ANTHROPIC_API_KEY=x\nACCESS_CODE=corto\n'); assert.equal((await llama('corto')).status, 503); await w.para();

  // 3. Configurado
  w = await worker(`ANTHROPIC_API_KEY=clave-falsa\nACCESS_CODE=${CODIGO}\nANTHROPIC_BASE_URL=http://127.0.0.1:${CLAUDE}\n`);
  assert.equal((await llama('')).status, 401); assert.equal((await llama('otro-codigo-largo-xx')).status, 401);
  assert.equal((await llama(CODIGO, '{')).status, 400); assert.equal((await llama(CODIGO, { prompt: 'x'.repeat(260_001) })).status, 400);
  assert.equal((await fetch(URL0 + '/api/claude')).status, 405); assert.equal(pedidos.length, 0);
  for (const [ancho, alto] of [[390, 844], [1240, 800]]) {
    p = await abre(ancho, alto, '/app/');
    await p.click('#mic'); await p.waitForTimeout(100); await p.evaluate(() => oye('what do you do in your current job')); await p.waitForTimeout(1500);
    await p.fill('#codigo', 'mal'); await p.click('#acceso .main'); await p.waitForTimeout(300);
    assert.match(await p.innerText('#codmal'), /no es correcto/);
    await p.fill('#codigo', CODIGO); await p.click('#acceso .main'); await p.waitForTimeout(500);
    assert.equal(await p.innerText('#say'), 'I coordinate projects and lead a small team.');
    assert.equal(pedidos.at(-1).model, 'claude-opus-5-6'); assert.equal(pedidos.at(-1).fallbacks, 'default');
    await p.setInputFiles('#afile', { name: 'nota.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await p.waitForFunction(() => document.querySelector('#adj button')?.innerText.startsWith('nota.png'));
    await p.fill('#ask', 'Sugiéreme preguntas'); await p.press('#ask', 'Enter'); await p.waitForTimeout(700);
    assert.match(await p.innerText('#hilo'), /success look like/); assert.equal(pedidos.at(-1).messages[0].content[0].type, 'image');
    // Resumen al terminar la llamada
    assert.ok(await p.isHidden('#res')); await p.click('#cx'); await p.click('#mic'); await p.click('#res'); await p.waitForTimeout(700);
    assert.match(await p.innerText('#rc'), /portafolio el viernes/); assert.match(await p.inputValue('#rc textarea'), /^Subject: Thank you\n/); assert.match(pedidos.at(-1).messages[0].content.at(-1).text, /what do you do in your current job/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= ancho); await foto(p, 'resumen-' + ancho);
    await p.fill('#rc textarea', 'Subject: Hi Ana'); await p.click('#rx'); assert.ok(await p.isHidden('#rs'));
    await p.waitForTimeout(1300); await p.reload(); await p.waitForTimeout(500);
    await p.click('#nav a:nth-child(3)'); await p.waitForTimeout(200); assert.equal(await p.locator('#list details').count(), 1); assert.match(await p.innerText('#where'), /solo en este navegador/);
    await p.click('#list summary'); await p.click('#list >> text=Resumen'); assert.equal(await p.inputValue('#rc textarea'), 'Subject: Hi Ana'); await p.click('#rx');
    if (!await p.isVisible('#list >> text=Borrar')) await p.click('#list summary'); await p.click('#list >> text=Borrar'); await p.click('#list >> text=Toca otra vez'); await p.reload(); await p.waitForTimeout(400); assert.match(await p.innerText('#list'), /Todavía no hay/);
    await p.click('#nav a:nth-child(4)'); await p.waitForTimeout(200); assert.match(await p.innerText('#acct'), /código guardado/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= ancho);
    // lector de PDF local
    assert.equal((await p.request.get(URL0 + '/app/lib/pdf.min.js')).status(), 200);
    await p.close();
  }
  modo = 'rechazo'; assert.match(await (await llama(CODIGO)).text(), /"error":"rechazado"/);
  modo = 'limite'; assert.match(await (await llama(CODIGO)).text(), /"error":"rate_limited"/);
  assert.ok(!w.log().includes('current job'), 'El registro no debe contener lo que se dijo');
  let s = 0; for (let i = 0; i < 40 && s !== 429; i++) s = (await llama('adivinando-codigo-xx')).status; assert.equal(s, 429);

  }
  if (landing) {
  if (!app) w = await worker('# vacío\n');
  // 4. Landing
  for (const [ancho, alto] of [[390, 844], [820, 1100], [1440, 900]]) {
    p = await abre(ancho, alto, '/');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= ancho, 'La landing se desborda en ' + ancho);
    await p.click('#mic'); await p.waitForTimeout(6500); assert.match(await p.innerText('.res .s'), /12 to 5/); assert.equal(await p.locator('.res .no').count(), 0);
    await p.click('#amp'); assert.match(await p.innerText('.res .s'), /every morning/);
    if (FOTOS) await p.screenshot({ path: `${FOTOS}/hero-${ancho}.png` });
    await p.click('.nv [data-ir=guardadas]'); assert.match(await p.getAttribute('.capa', 'src'), /guardadas/); await p.click('.nv [data-ir=vivo]'); assert.ok(await p.isHidden('.capa'));
    await p.click('#casos button:nth-child(2)'); await p.waitForTimeout(5200);
    assert.match(await p.innerText('.fr'), /finishing the tests/); assert.equal(await p.locator('.flota .no').count(), 0);
    assert.ok(await p.evaluate(() => { const f = document.querySelector('.flota').getBoundingClientRect(), g = document.querySelector('.gente').getBoundingClientRect(); return f.bottom <= g.top + 1; }), 'La ventana tapa a las personas en ' + ancho);
    await p.waitForFunction(() => document.querySelector('#otra img').naturalWidth > 0 && /lider/.test(document.querySelector('#otra img').src));
    if (FOTOS) { await p.locator('#demo').scrollIntoViewIfNeeded(); await p.waitForTimeout(1200); await p.screenshot({ path: `${FOTOS}/llamada-${ancho}.png` }); }
    await p.locator('.flota').focus(); for (let i = 0; i < 60; i++) await p.keyboard.press('ArrowDown');
    assert.ok(await p.evaluate(() => { const f = document.querySelector('.flota').getBoundingClientRect(), g = document.querySelector('.pant').getBoundingClientRect(); return f.bottom <= g.bottom && f.top > g.top + 50; }), 'La ventana no se mueve o se sale');
    await p.click('#con button:nth-child(2)'); await p.waitForTimeout(500); assert.ok(await p.locator('.flota').evaluate(e => +getComputedStyle(e).opacity) < .01); await p.click('#con button:nth-child(1)');
    await p.click('#niv button:nth-child(3)'); assert.match(await p.innerText('#vozt'), /through the cracks/);
    await p.click('#t-resumen'); assert.match(await p.getAttribute('#carro img:not([aria-hidden=true])', 'src'), /resumen/); if (FOTOS) { await p.waitForTimeout(900); await p.screenshot({ path: `${FOTOS}/pantallas-${ancho}.png` }); }
    await p.waitForFunction(() => [...document.querySelectorAll('#carro img')].every(i => i.naturalWidth > 0));
    await p.click('.plano >> text=Cloudflare'); assert.match(await p.innerText('.info'), /No guarda/);
    if (ancho === 1440) { await p.click('#viaje'); await p.waitForTimeout(19000); assert.equal(await p.innerText('.info h3'), 'Tu pantalla'); assert.equal(await p.innerText('#viaje'), 'Ver otra vez'); }
    const E = await p.$$eval('a', a => a.map(x => x.getAttribute('href')));
    assert.ok(E.filter(h => h.startsWith('https://github.com/')).length >= 5);
    for (const h of E.filter(h => h.startsWith('#'))) assert.equal(await p.locator(h).count(), 1, h);
    if (FOTOS) { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400); await p.screenshot({ path: `${FOTOS}/landing-${ancho}.png`, fullPage: true }); }
    await p.close();
  }
  assert.equal((await fetch(URL0 + '/nada')).status, 404);
  }
  assert.deepEqual(errores, []);
  console.log('Todo bien');
} finally { await b?.close(); await w?.para().catch(() => {}); falso.close(); rmSync(vars, { force: true }); }
