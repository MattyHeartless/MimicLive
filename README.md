# MIMIC LIVE!

Concurso presencial de imitación de sonidos. Una persona dirige el show; el público elige a quien gana. La aplicación reproduce audios, organiza turnos, registra victorias y conserva el historial en el navegador.

## Ejecutar

### Explorar Myinstants

En **Sonidos → Explorar Myinstants** puedes buscar, consultar populares de México, recientes y mejores, escuchar una vista previa e incorporar individualmente los audios que tengas permiso de usar. **Mi biblioteca** conserva tus copias y cargas propias; **Banco compartido** sigue disponible como antes.

Cada copia incluye el MP3, duración y procedencia en este navegador y en los respaldos. Los concursos usan el archivo local y funcionan sin Myinstants. No se publica automáticamente en el banco compartido ni ocupa su volumen `/data`.

**Disponibilidad:** al revisar la instancia pública del repositorio, sus endpoints devolvieron una verificación HTML en lugar de JSON y no permitieron acceso CORS. En ese caso la aplicación muestra un aviso y mantiene tus sonidos disponibles. El responsable confirmó autorización de uso; se necesita además una API operativa compatible para explorar contenido real. No se evaden las protecciones del proveedor.

En Coolify configura `NEXT_PUBLIC_MYINSTANTS_API_URL` como **variable de build** con la dirección HTTPS de una instancia autorizada y con CORS, y reconstruye la imagen. La predeterminada es `https://myinstants-api.page.gd/`. Si se revoca la autorización, usa `NEXT_PUBLIC_MYINSTANTS_ENABLED=false` y reconstruye. No pongas claves privadas en variables `NEXT_PUBLIC_*`.

Consulta [contrato, condiciones revisadas, configuración y límites](docs/myinstants.md).

### Desarrollo local

Requiere Node.js 22 o posterior y npm.

```sh
npm install
npm run dev
```

Next.js indicará la dirección de desarrollo disponible. Para probar la versión completa con soporte sin conexión:

```sh
npm run build
npm start
```

Abre **http://127.0.0.1:4317**. El servidor Node entrega la exportación de `out/` y la API del banco compartido. Sus archivos y catálogo se guardan por defecto en `.data/sounds/`; esa carpeta se excluye de Git. No abras `index.html` mediante `file://`.

Las dos pantallas principales son `/` (portada) y `/play/` (concurso). La vista especial `/banco/` administra los sonidos compartidos. No se requieren cuentas ni servicios externos. Fuentes, iconos y audios incluidos se sirven desde la aplicación.

Para desarrollar con recarga automática, ejecuta `npm run dev:bank` en otra terminal además de `npm run dev`. Next.js enviará las peticiones del banco al servicio local del puerto 4318. `npm start` sirve ambos desde el mismo puerto y no necesita ese proceso adicional.

## Desplegar con Docker

El Dockerfile compila Next.js y entrega una imagen de Node que sirve la aplicación y el banco en el puerto **8080**. El contenedor final no instala dependencias de producción adicionales, se ejecuta con el usuario `node` y tiene una comprobación de disponibilidad. Los audios compartidos y su catálogo se guardan en **`/data/sounds/`**; monta un volumen en **`/data`** para conservarlos.

Con Docker Compose:

```sh
docker compose up -d --build
```

Abre **http://localhost:8080**. Para consultar el estado o detener este despliegue:

```sh
docker compose ps
docker compose logs -f
docker compose down
```

También puedes usar Docker directamente:

```sh
docker build -t mimic-live:local .
docker run -d --name mimic-live --restart unless-stopped -p 8080:8080 -v mimic-sounds:/data mimic-live:local
```

Para un dominio propio, configura su dirección al construir la imagen:

```sh
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://mimic.tudominio.com -t mimic-live:local .
```

Con Compose puedes definir `NEXT_PUBLIC_SITE_URL` en el entorno o en un archivo `.env` junto a `compose.yaml`. `MIMIC_HTTP_PORT` permite cambiar el puerto externo, por ejemplo a `8090`. La dirección pública se incorpora al compilar: si cambia, vuelve a construir la imagen.

En un servidor, dirige tu dominio al puerto del contenedor mediante un proxy o plataforma que termine **HTTPS**. HTTPS es necesario para grabar con el micrófono y preparar el modo offline fuera de localhost. El contenedor entrega HTTP; el certificado se configura en esa plataforma o proxy.

Compose ya monta el volumen `mimic-sounds` en `/data`. Su nombre real puede tener el prefijo del proyecto de Compose. Los participantes, concursos, bienvenidas grabadas y audios personales siguen en el navegador; el servidor recibe únicamente lo que se carga en `/banco/`. Antes de cambiar de dominio, puerto o protocolo, exporta el respaldo local y luego impórtalo en la dirección nueva.

El servidor evita guardar una versión antigua de `sw.js`. Los recursos con nombres versionados pueden conservarse en caché. Al publicar cambios usa `docker compose up -d --build`: mientras conserves el volumen, los audios del banco permanecen disponibles. `docker compose down` conserva el volumen; `docker compose down -v` lo elimina y borra el banco.

### Volumen en Coolify

Conserva **Build Pack: Dockerfile**, la rama `main`, el Dockerfile en la raíz y **Ports Exposes: 8080**. En **Persistent Storage → Add → Volume Mount** configura:

| Campo               | Valor                                         |
| ------------------- | --------------------------------------------- |
| Storage Name / Name | `mimic-sounds`                                |
| Destination Path    | `/data`                                       |
| Source Path         | Vacío para un volumen administrado por Docker |
| Solo lectura        | Desactivado                                   |

Guarda el volumen antes de volver a desplegar. `BANK_DATA_DIR=/data/sounds` ya viene configurada en la imagen; si la cambias, su valor es de **runtime** y debe quedar dentro del volumen. `NEXT_PUBLIC_SITE_URL` sigue siendo una variable de **build**. Si utilizas Compose en Coolify, el volumen se declara en `compose.yaml` en lugar del editor de montajes. [Configuración de almacenamiento de Coolify](https://coolify.io/docs/applications/configuration/persistent-storage).

Los volúmenes nuevos funcionan con el usuario `node` de la imagen. Si conectas una carpeta existente del servidor, su propietario debe permitir escritura al UID/GID `1000:1000`. No hace falta montar el código, `public/`, `out/` ni `/app`.

Después del despliegue, abre `https://tu-dominio/banco/` para cargar el catálogo. El banco es administrable por cualquiera que abra esa vista, como se solicitó: no hay clave, cuentas ni roles.

### Respaldar el banco del servidor

El respaldo JSON de la aplicación conserva las copias que un usuario guardó en su dispositivo; no respalda todo el banco central. Para recuperar el catálogo completo, respalda el volumen `/data` con Coolify. Detén temporalmente las cargas mientras tomas la copia y conserva tanto `sounds/catalog.json` como los archivos de audio. El volumen permite reemplazar contenedores, pero no sustituye ese respaldo.

## Dirigir un concurso

1. En **Participantes**, registra nombres y colores. Puedes elegir un archivo de bienvenida o grabarlo con el micrófono del dispositivo. Los cuatro personajes iniciales son ficticios.
2. En **Sonidos → Mis sonidos**, carga tus propios MP3, WAV, OGG o M4A compatibles con el navegador, de hasta 50 MB cada uno. Para usar el catálogo central, abre **Banco compartido** y pulsa **Agregar para jugar** en cada audio que quieras usar. Se descarga una copia local y aparece en Mis sonidos y en la preparación de concursos.
3. En **Concursos**, crea uno o abre el borrador de demostración. Selecciona participantes, cambia su orden, elige las rondas y sus sonidos. Puedes mezclarlos y elegir un subconjunto de personas por ronda. Los sonidos no se repiten salvo autorización explícita.
4. Revisa el resumen y empieza. Desde ese momento se fijan participantes, sonidos y rondas. La presentación puede omitirse; los audios no se reproducen al recargar.
5. Escucha el reto y comienza los turnos. Puedes regresar al turno anterior, repetir el audio o finalizar las imitaciones para votar.
6. El público vota en persona. Selecciona al ganador y confirma. Si hay empate, selecciona a las personas empatadas; la aplicación propone un juego presencial y tú registras quién ganó.
7. Avanza manualmente a la siguiente ronda. Al final aparece el podio; si hay empate por el primer puesto se requiere otro desempate. Este último elige al campeón sin sumar puntos adicionales.

Cada ronda completada vale un punto. El marcador se calcula a partir de las rondas guardadas, sin un contador independiente. El resultado de una ronda no puede registrarse dos veces. Para probar otra configuración, prepara una revancha o crea otro concurso.

Puedes volver al menú, cerrar o recargar. **Reanudar concurso** recupera la etapa, ronda y turno guardados. Solo se permite un concurso en progreso a la vez. Los concursos terminados aparecen en **Historial**, con sus rondas y desempates.

## Audios incluidos en el proyecto

```text
public/audio/sounds/    Retos de imitación
public/audio/welcome/   Entradas de participantes
public/audio/sfx/       Efectos y celebraciones
```

La biblioteca inicial usa cinco WAV sintéticos originales, generados mediante `node scripts/generate-audio.mjs`. No requiere descargas ni archivos ausentes. Los dos efectos de victoria son también locales: uno breve para cada ronda y una fanfarria más larga para el campeón.

Para incluir otro reto, coloca el archivo en `public/audio/sounds/` y agrega una entrada en `src/config/sounds.ts`, con un identificador estable, nombre, categoría, duración en segundos y `sourcePath`. El manifiesto es explícito: el navegador no enumera carpetas. Después vuelve a compilar. Las entradas nuevas del manifiesto se incorporan al abrir la aplicación; los sonidos que eliminaste desde la interfaz no reaparecen. Conserva los identificadores y archivos anteriores si todavía se usan en concursos guardados. Para vincular una bienvenida incluida puedes usar su archivo desde la interfaz, o registrar el sonido y asignar su identificador a `welcomeAudioId` en los datos iniciales. `victorySound` y `championSound`, en el mismo manifiesto, configuran las celebraciones; si el archivo falla el juego continúa.

Los audios de **Mis sonidos** se guardan como Blob en IndexedDB y no se envían al servidor. Lo que se sube en **`/banco/`** sí se envía al servidor y queda en el volumen compartido. Su compatibilidad depende del navegador y del códec real del archivo, especialmente en M4A.

## Administrar el banco compartido

Abre **`/banco/`**, también accesible desde **Sonidos → Banco compartido → Administrar banco**. Puedes subir varios audios, reproducirlos, buscar por nombre, cambiar nombres y categorías o retirar entradas. Cada archivo puede ocupar hasta 50 MB. La carga múltiple informa cuántos archivos se compartieron y cuáles fallaron; los que ya se guardaron se conservan.

Al retirar un sonido desaparece del catálogo público. Se conserva su archivo en el volumen y las copias que cada persona haya descargado siguen funcionando. No se reutilizan identificadores ni se sobrescriben archivos de audio. Los cambios de nombre y categoría en el catálogo no cambian las copias locales existentes.

Los audios elegidos con **Agregar para jugar** se guardan íntegros en el dispositivo: pueden usarse en concursos sin conexión y se incluyen en sus respaldos. Las vistas previas del banco necesitan conexión; para jugar offline agrega primero los sonidos que vayas a usar. No se descarga todo el banco automáticamente.

El controlador central detiene la reproducción anterior antes de iniciar otra, libera las URLs temporales y muestra errores de reproducción. En **Ajustes** puedes controlar el volumen general, el de retos, el de bienvenidas y el de efectos, o silenciar las celebraciones.

### Grabar una bienvenida

Al agregar o editar un participante, pulsa **Grabar con micrófono** y permite el acceso cuando lo pida el navegador. El contador muestra el tiempo; puedes grabar hasta un minuto. Pulsa **Detener grabación**, escucha el resultado y elige **Usar esta grabación**, **Volver a grabar** o **Descartar grabación**. Después guarda al participante. Su bienvenida anterior se conserva hasta que aceptes y guardes el reemplazo.

Cancelar o cerrar la ventana apaga el micrófono y descarta la toma pendiente. No se abre el micrófono al entrar al formulario ni al recargar. Las grabaciones se guardan como audio local y se incluyen en los respaldos, igual que los archivos elegidos. El formato se elige según lo que permita el navegador; no se envía audio a servicios externos.

La captura requiere HTTPS o localhost y autorización del navegador ([documentación de acceso al micrófono](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)). Si el permiso se rechaza, no hay micrófono o el navegador no puede grabar, puedes seguir eligiendo un archivo.

## Respaldos y almacenamiento

Abre el botón de **Ajustes y respaldos** en la esquina superior derecha:

- **Exportar respaldo** descarga un JSON versionado con participantes, concursos, preferencias, audios propios y las copias descargadas del banco. No incluye las entradas centrales que no descargaste.
- **Importar respaldo** valida la estructura, las referencias y los resultados antes de mostrar una confirmación. La importación reemplaza los datos actuales; exporta primero si quieres conservarlos. Si la validación o el guardado falla, se conserva el estado anterior.
- **Solicitar que el navegador conserve los datos** pide almacenamiento persistente cuando está disponible. El navegador decide si lo concede.

Los respaldos admiten hasta 350 MB; los archivos de audio individuales, hasta 50 MB. El espacio real disponible lo decide el navegador. Si falta espacio se muestra el error y el cambio no se aplica. Evita usar navegación privada para una sesión importante. Borrar los datos del sitio o cambiar de navegador, dominio o puerto crea un almacenamiento distinto: conserva un respaldo fuera del navegador.

No se pueden eliminar participantes o audios que tengan referencias en un concurso, incluso si ya terminó. Los borradores pueden eliminarse para liberar sus referencias. Al reemplazar una bienvenida, el archivo anterior solo se retira si ya no tiene referencias.

## Sin conexión

El soporte offline se genera con `npm run build`; está deshabilitado durante el desarrollo. Abre `/play/` con conexión y espera **Listo sin conexión** en la cabecera. El service worker guarda las pantallas, JavaScript, CSS, fuentes y los audios incluidos. Después puedes desconectarte y recargar. Los archivos propios y los audios descargados del banco permanecen en IndexedDB. Consultar o administrar el banco central requiere conexión.

El service worker requiere HTTPS o una dirección local de confianza, como `127.0.0.1`. La aplicación puede ejecutarse desconectada usando el servidor local, o conservarse como sitio instalado si el navegador ofrece esa opción. La preparación offline no equivale a un respaldo: el navegador puede borrar su caché o almacenamiento si no lo conserva.

## Teclado y pantalla completa

Durante el concurso: **Espacio** reproduce o pausa; **← / →** cambia de participante; **R** repite; **M** silencia; **F** cambia la pantalla completa. No se ejecutan atajos al escribir, cambiar un campo o confirmar en una ventana. También hay controles visibles para cada acción. La pantalla completa depende de que el navegador la permita.

Los diálogos usan el elemento nativo `dialog`, con enfoque contenido, cierre mediante Escape y etiquetas visibles. Se respeta `prefers-reduced-motion`; puedes desactivar las animaciones del juego desde Ajustes. La portada incluye su propio control de pausa y no reproduce audio automáticamente.

## Organización y decisiones

```text
src/app/                    Rutas, metadatos y estilos
src/config/                 Marca, colores y manifiesto de sonidos
src/types/                  Modelos del concurso
src/features/participants/  Participantes y bienvenida
src/features/sounds/        Biblioteca local, banco y administración compartida
src/features/contests/      Preparación, historial y reglas puras
src/features/game/          Escenario operativo y atajos
src/features/tiebreakers/   Catálogo presencial
src/features/landing/       Portada original con GSAP
src/components/ui/          Diálogos, reproductor y ajustes
src/lib/audio/              Controlador único de HTML Audio
src/lib/storage/            IndexedDB con Dexie
src/lib/backup/             Exportación e importación validadas
src/stores/                 Estado con Zustand
server/                    Servicio de archivos y banco compartido en disco
tests/                     Reglas, API HTTP e integración en navegador
scripts/                   Audios, caché offline y arranque compatible
docs/                      Contrato del banco compartido
```

La marca visible está centralizada en `src/config/app.ts`. Si cambias la identidad, actualiza también el icono, la imagen de compartir y `public/manifest.webmanifest`. Los metadatos de compartir usan una dirección local provisional hasta definir un dominio propio; puedes establecer `NEXT_PUBLIC_SITE_URL` antes de compilar.

La máquina de estados y sus transiciones permitidas viven en `src/features/contests/rules.ts`. Los cambios pasan por una cola de guardado: se clona el estado, se comprueban las reglas, se guarda una instantánea atómica y solo entonces se actualiza Zustand. Un fallo de escritura no deja una victoria visible sin guardar. La grabación es opcional y solo sirve para las bienvenidas: no hay evaluación de voz, eliminación automática ni puntuación por inteligencia artificial.

## Verificar

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

Las pruebas de navegador usan Microsoft Edge, ya disponible en el equipo. En otro sistema cambia `channel: 'msedge'` en `playwright.config.ts` por un navegador instalado, o instala Chromium con Playwright y elimina esa opción. Las pruebas inician el servidor de la aplicación en el puerto 4317; ciérralo antes si estás usando `npm start`. Para usar otro servidor ya iniciado, define `MIMIC_TEST_BASE_URL`, por ejemplo `http://127.0.0.1:18080` para comprobar un contenedor.

Si ya está ejecutándose esta aplicación en ese puerto, puedes reutilizarla estableciendo `MIMIC_TEST_REUSE_SERVER=1` al ejecutar las pruebas. Las pruebas de micrófono usan un dispositivo sintético del navegador, sin capturar el micrófono físico.

Cubren configuración, transiciones inválidas, puntuación sin duplicados, referencias protegidas, desempates, audios subidos y recuperados, respaldos, recuperación por recarga, ambas rutas offline y tamaños desde 320 hasta 1440 píxeles. Las capturas quedan en `test-results/`. El estado de implementación está en `PLAN.md`; la revisión visual y las diferencias deliberadas con tasteskill, en `DESIGN-REVIEW.md`.

### Compatibilidad de audio móvil

El service worker devuelve respuestas parciales `206` cuando el navegador solicita fragmentos de un audio guardado. También elimina los encabezados de compresión de origen al entregar bytes ya decodificados por la caché. El reproductor establece `crossOrigin` antes de asignar la fuente. Estas medidas evitan entregar un archivo completo o encabezados incoherentes a los reproductores móviles. [Referencia sobre audio guardado y solicitudes por partes](https://developer.chrome.com/docs/workbox/serving-cached-audio-and-video).

Para probar esa ruta de reproducción con pulsaciones táctiles:

```sh
npx playwright install webkit
npm run test:mobile
```

La configuración usa WebKit con emulación de iPhone y Chromium/Edge con emulación de Android. Comprueba la respuesta por partes, la reproducción y el avance del audio con conexión y sin conexión. Es una prueba del motor y del flujo táctil; no sustituye comprobarlo en un iPhone o Android físico. Tras desplegar una corrección de audio, abre la aplicación con conexión y recarga para incorporar los archivos y el service worker nuevos; no es necesario borrar los datos del sitio.
