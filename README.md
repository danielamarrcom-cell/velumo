<img src="public/logo.svg" width="72" alt="Logo de Velumo">

# Velumo

Intérprete en vivo para videollamadas en inglés. Escucha lo que dice la otra persona, lo traduce al español y sugiere una respuesta corta en inglés a partir de tu perfil.

[**Ver Velumo en vivo**](https://velumo.oncecinco-web.workers.dev) · [Abrir la aplicación](https://velumo.oncecinco-web.workers.dev/app/)

Es un **prototipo** y el nombre es provisional.

## Qué hace

- Traduce del inglés al español mientras hablan y detecta las preguntas.
- Sugiere respuestas en nivel B2, C1 o C2 con lo que escribiste en tu perfil. Si falta un dato, lo dice.
- Tiene un modo Entrevista y un modo Presentación o Daily, con material cargado (PowerPoint, PDF, Word o texto).
- Al terminar, resume la llamada: preguntas, promesas, próximos pasos y un borrador de correo para copiar.
- Tiene un chat para pedir frases o preguntas durante la llamada, con imágenes y archivos.
- Separa por temas o empresas y arma tarjetas para practicar las palabras y preguntas más frecuentes.
- Muestra el texto en una ventana flotante o en una vista compacta.

## Qué falta

- Solo oye el micrófono: con audífonos no escucha a la otra persona.
- Se ha probado con voz y respuestas simuladas, no en llamadas reales.
- El perfil y las conversaciones se guardan solo en el navegador donde se usa.
- La aplicación para Mac está propuesta, no construida.

## Uso responsable

Es un apoyo de idioma. Avisa a las demás personas y pide permiso antes de usarlo. En una entrevista, pregunta antes si aceptan este tipo de ayuda.

## Cómo está hecho

| Archivo | Qué contiene |
| --- | --- |
| `public/index.html` | Página de presentación |
| `public/app/index.html` | La aplicación completa, sin framework |
| `public/app/claude.js` | Conexión de la aplicación con el servidor y ejemplos ya escritos |
| `src/index.ts` | Worker de Cloudflare: código de acceso, límites y llamada a Claude |
| `pruebas/extremo.mjs` | Pruebas de extremo a extremo con voz y Claude simulados |

El servidor no guarda ni registra lo que se dice. El texto, el perfil y las imágenes adjuntas se envían a Claude. El navegador puede enviar el audio a su propio servicio de voz.

## Instalar tu propia copia

Necesitas Node 22 o posterior, una cuenta de Cloudflare y una clave de la API de Claude.

```sh
npm install
cp .dev.vars.example .dev.vars   # escribe tu clave y un código de acceso
npm run dev
```

Para publicarla:

```sh
npx wrangler login
npm run deploy
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put ACCESS_CODE   # usa el resultado de: openssl rand -hex 16
```

Sin esos dos secretos, o con un código de menos de 16 caracteres, la página funciona solo con los ejemplos y nadie puede gastar tu saldo. Pon además un límite de gasto en la consola de Claude: los límites de uso del Worker son aproximados.

El modelo se cambia en `wrangler.jsonc` (`MODEL`). El que viene, `claude-opus-5-6`, exige que Anthropic conserve los datos durante 30 días.

## Pruebas

```sh
npm run check
npm test
```

## Cambiar el nombre o el logo

`npm run renombrar -- NuevoNombre` cambia el nombre en todos los archivos. El logo está en `public/logo.svg`.

## Componentes de terceros

- [PDF.js](https://github.com/mozilla/pdf.js), de Mozilla, con licencia Apache 2.0 (`public/app/lib`).
- [Inter Tight](https://github.com/rsms/inter), con licencia SIL Open Font 1.1 (`public/fuentes`).

## Publicación

Cloudflare está conectado a este repositorio: cada cambio en `main` se publica solo, y cada propuesta de cambio recibe su propia dirección de prueba.
