# MIMIC LIVE!

Concurso presencial de imitación de sonidos. Una persona dirige el show; el público elige a quien gana. La aplicación reproduce audios, organiza turnos, registra victorias y conserva el historial en el navegador.

## Ejecutar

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

Abre **http://127.0.0.1:4317**. Se utiliza este puerto porque el 3000 ya estaba ocupado en el equipo de desarrollo. El servidor de vista previa únicamente entrega los archivos estáticos de `out/`: no hay backend ni API. Puedes servir esa carpeta con cualquier servidor estático, conservando las rutas `/`, `/play/` y `/sw.js`. No abras `index.html` mediante `file://`.

Las dos pantallas son `/` (portada) y `/play/` (concurso y administración). No se requieren cuentas ni servicios externos. Fuentes, iconos y audios incluidos se sirven localmente.

## Desplegar con Docker

El Dockerfile compila con Node y copia la exportación estática a una imagen de Nginx. El contenedor final no incluye Node, dependencias de desarrollo ni datos de participantes. Sirve la aplicación en el puerto **8080**, con un usuario sin privilegios de administrador y una comprobación de disponibilidad.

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
docker run -d --name mimic-live --restart unless-stopped -p 8080:8080 mimic-live:local
```

Para un dominio propio, configura su dirección al construir la imagen:

```sh
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://mimic.tudominio.com -t mimic-live:local .
```

Con Compose puedes definir `NEXT_PUBLIC_SITE_URL` en el entorno o en un archivo `.env` junto a `compose.yaml`. `MIMIC_HTTP_PORT` permite cambiar el puerto externo, por ejemplo a `8090`. La dirección pública se incorpora al compilar: si cambia, vuelve a construir la imagen.

En un servidor, dirige tu dominio al puerto del contenedor mediante un proxy o plataforma que termine **HTTPS**. HTTPS es necesario para grabar con el micrófono y preparar el modo offline fuera de localhost. El contenedor entrega HTTP; el certificado se configura en esa plataforma o proxy.

Los participantes, los concursos y los audios siguen guardándose en el navegador de cada dispositivo. El contenedor no necesita volúmenes ni recibe esos datos. Antes de pasar de la dirección local a otro dominio, puerto o protocolo, exporta un respaldo y luego impórtalo en la nueva dirección.

Nginx comprueba las pantallas al recargar y evita guardar una versión antigua de `sw.js`. Los recursos con nombres versionados pueden conservarse en caché. Al publicar cambios usa `docker compose up -d --build`; el modo offline se preparará de nuevo al abrir la versión actual.

## Dirigir un concurso

1. En **Participantes**, registra nombres y colores. Puedes elegir un archivo de bienvenida o grabarlo con el micrófono del dispositivo. Los cuatro personajes iniciales son ficticios.
2. En **Sonidos**, carga uno o varios MP3, WAV, OGG o M4A compatibles con el navegador, de hasta 50 MB cada uno. Puedes cambiar su nombre y categoría, buscar y escuchar una vista previa.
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

Los audios subidos desde la interfaz se guardan como Blob en IndexedDB. No se escriben en `public/` y no se envían a internet. Su compatibilidad depende del navegador y del códec real del archivo, especialmente en M4A.

El controlador central detiene la reproducción anterior antes de iniciar otra, libera las URLs temporales y muestra errores de reproducción. En **Ajustes** puedes controlar el volumen general, el de retos, el de bienvenidas y el de efectos, o silenciar las celebraciones.

### Grabar una bienvenida

Al agregar o editar un participante, pulsa **Grabar con micrófono** y permite el acceso cuando lo pida el navegador. El contador muestra el tiempo; puedes grabar hasta un minuto. Pulsa **Detener grabación**, escucha el resultado y elige **Usar esta grabación**, **Volver a grabar** o **Descartar grabación**. Después guarda al participante. Su bienvenida anterior se conserva hasta que aceptes y guardes el reemplazo.

Cancelar o cerrar la ventana apaga el micrófono y descarta la toma pendiente. No se abre el micrófono al entrar al formulario ni al recargar. Las grabaciones se guardan como audio local y se incluyen en los respaldos, igual que los archivos elegidos. El formato se elige según lo que permita el navegador; no se envía audio a servicios externos.

La captura requiere HTTPS o localhost y autorización del navegador ([documentación de acceso al micrófono](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)). Si el permiso se rechaza, no hay micrófono o el navegador no puede grabar, puedes seguir eligiendo un archivo.

## Respaldos y almacenamiento

Abre el botón de **Ajustes y respaldos** en la esquina superior derecha:

- **Exportar respaldo** descarga un JSON versionado con participantes, concursos, preferencias y los bytes de todos los audios subidos.
- **Importar respaldo** valida la estructura, las referencias y los resultados antes de mostrar una confirmación. La importación reemplaza los datos actuales; exporta primero si quieres conservarlos. Si la validación o el guardado falla, se conserva el estado anterior.
- **Solicitar que el navegador conserve los datos** pide almacenamiento persistente cuando está disponible. El navegador decide si lo concede.

Los respaldos admiten hasta 350 MB; los archivos de audio individuales, hasta 50 MB. El espacio real disponible lo decide el navegador. Si falta espacio se muestra el error y el cambio no se aplica. Evita usar navegación privada para una sesión importante. Borrar los datos del sitio o cambiar de navegador, dominio o puerto crea un almacenamiento distinto: conserva un respaldo fuera del navegador.

No se pueden eliminar participantes o audios que tengan referencias en un concurso, incluso si ya terminó. Los borradores pueden eliminarse para liberar sus referencias. Al reemplazar una bienvenida, el archivo anterior solo se retira si ya no tiene referencias.

## Sin conexión

El soporte offline se genera con `npm run build`; está deshabilitado durante el desarrollo. Abre `/play/` con conexión y espera **Listo sin conexión** en la cabecera. El service worker ya habrá guardado las dos pantallas, JavaScript, CSS, fuentes y los audios incluidos. Después puedes desconectarte y recargar. Los archivos subidos permanecen en IndexedDB.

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
src/features/sounds/        Biblioteca y cargas locales
src/features/contests/      Preparación, historial y reglas puras
src/features/game/          Escenario operativo y atajos
src/features/tiebreakers/   Catálogo presencial
src/features/landing/       Portada original con GSAP
src/components/ui/          Diálogos, reproductor y ajustes
src/lib/audio/              Controlador único de HTML Audio
src/lib/storage/            IndexedDB con Dexie
src/lib/backup/             Exportación e importación validadas
src/stores/                 Estado con Zustand
tests/                     Reglas e integración en navegador
scripts/                   Audios, caché offline y servidor estático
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

Las pruebas de navegador usan Microsoft Edge, ya disponible en el equipo. En otro sistema cambia `channel: 'msedge'` en `playwright.config.ts` por un navegador instalado, o instala Chromium con Playwright y elimina esa opción. Las pruebas inician su propio servidor estático en el puerto 4317; ciérralo antes si estás usando `npm start`.

Si ya está ejecutándose esta aplicación en ese puerto, puedes reutilizarla estableciendo `MIMIC_TEST_REUSE_SERVER=1` al ejecutar las pruebas. Las pruebas de micrófono usan un dispositivo sintético del navegador, sin capturar el micrófono físico.

Cubren configuración, transiciones inválidas, puntuación sin duplicados, referencias protegidas, desempates, audios subidos y recuperados, respaldos, recuperación por recarga, ambas rutas offline y tamaños desde 320 hasta 1440 píxeles. Las capturas quedan en `test-results/`. El estado de implementación está en `PLAN.md`; la revisión visual y las diferencias deliberadas con tasteskill, en `DESIGN-REVIEW.md`.
