# Myinstants: integración y verificación

## Revisión previa — 2 de diciembre de 2026

Referencia: https://github.com/abdipr/myinstants-api (adaptador comunitario PHP, licencia MIT; no es la API oficial ni licencia su catálogo).

El README publica estos contratos:

| Colección | Consulta |
| --- | --- |
| Populares de México | `GET /trending?q=mx&page=1` |
| Buscar | `GET /search?q=texto&page=1` |
| Recientes | `GET /recent?page=1` |
| Mejores de México | `GET /best?q=mx&page=1` |

Respuesta esperada: JSON `{status:200,page,has_next,data:[{id,title,url,mp3}]}`. No se solicita `with_duration`: ese parámetro hace que el proveedor consulte todos los MP3 del listado. La duración se calcula desde el único archivo que la persona decide incorporar.

Las cuatro rutas en `https://myinstants-api.page.gd/` respondieron HTTP 200 **con HTML y una verificación JavaScript**, sin `Access-Control-Allow-Origin`. No son respuestas utilizables como API desde esta aplicación. No se ejecutó el desafío, copiaron cookies, añadieron proxies ni buscaron dominios alternativos para evadirlo. La aplicación comprueba el tipo de contenido y muestra indisponibilidad.

La consulta directa a un MP3 de muestra desde este entorno no obtuvo respuesta; **no se ha confirmado CORS ni descarga real del proveedor**. Cada descarga usa CORS normal, sin cookies ni redirecciones. Si el servidor no la permite, falla con un aviso. No hay reproducción garantizada desde la API publicada.

Fuentes revisadas:

- https://www.myinstants.com/en/terms_of_use.html: acceso limitado, restricciones de copia y solicitudes automatizadas.
- https://www.myinstants.com/nl/api_terms_of_service.html: sección 1 restringe crear o ampliar un banco con contenido obtenido de sus servicios; también exige atribución y marca para usos autorizados.

El responsable del proyecto confirmó en esta conversación que cuenta con autorización escrita para este uso. Se habilita el adaptador sobre esa declaración; no se ha inspeccionado el acuerdo ni se presume una licencia libre para cada audio. La persona que incorpora un archivo confirma su derecho de descarga y reutilización e indica el permiso aplicable. Si la autorización se revoca, establecer `NEXT_PUBLIC_MYINSTANTS_ENABLED=false` y reconstruir. Revisar con el proveedor cualquier requisito de marca o atribución específico del acuerdo antes de publicar la integración; las condiciones estándar no autorizan por sí solas este banco.

## Configuración de Coolify / Docker

Son **variables de build**, porque Next.js genera archivos estáticos. No contienen secretos:

| Variable | Valor por defecto / propósito |
| --- | --- |
| `NEXT_PUBLIC_MYINSTANTS_API_URL` | `https://myinstants-api.page.gd/`, base HTTPS de una instancia compatible y autorizada, con CORS habilitado por su operador. Puede incluir una subruta. |
| `NEXT_PUBLIC_MYINSTANTS_ENABLED` | `true`; `false` impide consultas y descargas si ya no hay autorización. |
| `NEXT_PUBLIC_MYINSTANTS_AUTHORIZATION` | Referencia pública opcional del acuerdo. No poner documentos confidenciales ni credenciales. |

Dockerfile y compose aceptan los tres argumentos. Cambiar la dirección requiere reconstruir la imagen. No se incluye ni despliega el servidor PHP del repositorio de referencia. Hace falta una API operativa y autorizada: **cambiar variables no resuelve por sí solo el desafío de la instancia pública**.

## Arquitectura y límites

- `myinstants-service.ts`: servicio sin React, consultas directas y validación estricta del contrato y de URLs Myinstants. 20 segundos de espera, 1 MiB por respuesta JSON, hasta 100 resultados y 1.000 páginas.
- Caché solo en memoria: 5 minutos, hasta 30 consultas, solicitudes idénticas en curso se comparten. No se indexa el catálogo externo en una base de datos.
- Hasta 10 solicitudes por minuto y una por segundo por instancia del navegador; el proveedor puede imponer límites adicionales. HTTP 429 aplica una pausa mínima de un minuto, respetando `Retry-After` en segundos. Sin reintentos automáticos.
- Búsqueda con espera de 600 ms y consultas espaciadas; se descartan resultados de búsquedas anteriores. Paginación explícita, sin precarga ni descarga masiva.
- Vista previa con el reproductor existente; cambiar de colección, pestaña o página detiene el audio. No hay reproducción automática. Los enlaces de origen permiten consultar el sonido en el sitio del proveedor.
- Una importación cada vez, hasta 50 MiB, comprobación de firma MP3 y duración real mediante HTML Audio. La descarga puede fallar por formato, CORS, red, tamaño o almacenamiento; no se registra una copia incompleta.
- `Sound.sourceType='uploaded'` + `audioBlob`, sin `sourcePath` remoto. `external` conserva proveedor, ID, URL de origen, permiso e instante de importación. Duplicados detectados por proveedor e ID dentro de la transacción local.
- Los concursos siguen utilizando el Blob, sin cambios en el motor. La biblioteca y los audios propios funcionan aunque la API falle. El banco compartido existente conserva su volumen `/data`; Myinstants no se publica allí automáticamente.
- Los respaldos incluyen el MP3 y la procedencia. La importación de respaldos rechaza copias externas sin archivo o con una URL remota de reproducción.

## Verificación

`npm test` comprueba contrato, caché, deduplicación, México, paginación, errores de red/HTML, autorización, 429, límites, URLs, archivos falsos, tamaño y recuperación de respaldos. `tests/browser/myinstants.spec.ts` utiliza respuestas controladas y un MP3 generado a partir del robot local; prueba búsqueda, vista previa, copia, exportación y reproducción del concurso offline en pantalla móvil. **Estas pruebas no demuestran que la instancia pública funcione.**

`npm run test:mobile` utiliza WebKit/iPhone y Chromium/Android emulados; no sustituye un teléfono físico. En este equipo Windows, WebKit no puede decodificar el MP3 de prueba ni siquiera desde un Blob local (error de medio 4). Su prueba comprueba búsqueda, paginación, aviso de incompatibilidad y rechazo de la copia sin dañar la biblioteca. El recorrido completo MP3, respaldo y concurso offline se valida en Chromium/Edge. **La reproducción MP3 de Safari real queda pendiente de un iPhone o WebKit/macOS**: [Playwright documenta diferencias de códecs entre sistemas](https://playwright.dev/docs/browsers#webkit). Para poder interceptar respuestas externas en WebKit, las pruebas demoran la instalación del service worker hasta después de la importación; la aplicación no incorpora ese cambio.
