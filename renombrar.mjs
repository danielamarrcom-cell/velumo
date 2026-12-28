// Cambia el nombre provisional en todo el proyecto. Uso: npm run renombrar -- NuevoNombre
// El logo está en un solo archivo: public/logo.svg
import { readFileSync, writeFileSync } from 'node:fs';
const nuevo = process.argv[2], viejo = JSON.parse(readFileSync('package.json', 'utf8')).marca;
if (!nuevo || !/^[A-Za-zÀ-ÿ]{2,20}$/.test(nuevo)) { console.error('Escribe un nombre de una palabra. Ejemplo: npm run renombrar -- Velumo'); process.exit(1); }
const corto = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
for (const f of ['package.json', 'package-lock.json', 'wrangler.jsonc', 'README.md', 'public/index.html', 'public/404.html', 'public/logo.svg', 'public/app/index.html', 'pruebas/extremo.mjs'])
  writeFileSync(f, readFileSync(f, 'utf8').replaceAll(viejo, nuevo).replaceAll(corto(viejo), corto(nuevo)));
console.log('Listo. Cambia también el nombre del repositorio en GitHub: los enlaces ya apuntan a «' + corto(nuevo) + '».');
