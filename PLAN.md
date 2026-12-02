gaming — MIMIC LIVE!, concurso presencial de imitación de sonidos.
Dirección: portada tipográfica cartoon, tinta #19251d, lima #e4ff58, naranja #ff7448 y papel #fffdf3. La petición de composición irreverente, GSAP y rebote prevalece sobre las recetas sobrias de tasteskill. Voz: español cotidiano, bromista, instrucciones cortas; sin estadísticas inventadas.

# Plan de implementación

## Integración Myinstants

- [x] Revisar el repositorio de referencia y probar trending/search/recent/best: HTTP 200 con desafío HTML, sin JSON ni CORS. No se sortea la protección.
- [x] Revisar condiciones del sitio y API: la incorporación a bancos existentes requiere autorización adicional; la licencia MIT del adaptador no licencia los audios.
- [x] Servicio independiente con URL configurable, validación de respuestas, caché y límites. El responsable confirmó autorización escrita; conexión habilitada y opción de desactivarla si se revoca.
- [x] Pestañas Mi biblioteca / Explorar Myinstants, búsqueda con espera breve, México, recientes, mejores, páginas y escucha previa. Banco compartido conservado.
- [x] Importación individual autorizada a IndexedDB, identificación de duplicados y procedencia en respaldos; concursos sin dependencia externa.
- [x] Pruebas de contrato con respuestas controladas, fallos, límites, respaldos; TypeScript, lint y build. 24 pruebas de dominio/integración y 9 del servidor aprobadas; banco compartido con 3 recorridos aprobados. Flujo completo MP3 y concurso offline aprobado en Chromium/Android emulado. WebKit Windows: exploración, páginas y rechazo seguro del MP3 incompatible; Safari real pendiente. Imagen Docker construida correctamente.
- [x] Documentar configuración y bloqueo real de disponibilidad. El adaptador está habilitado tras la autorización del responsable, pero el recorrido real contra la instancia pública no está verificado ni disponible actualmente.

Decisión: consultas directas del navegador a una API compatible con CORS, sin proxy ni scraper. Configuración de build por tratarse de exportación estática. No se cambia el servidor, la landing ni las reglas del juego. El banco compartido conserva su almacenamiento en volumen; las copias Myinstants son privadas y locales en IndexedDB.

## Corrección de audio móvil

- [x] Inspeccionar la versión publicada: el servidor responde `206` a `Range: bytes=0-1`, pero el service worker devuelve `200` con todo el audio y conserva encabezados de compresión.
- [x] Responder correctamente a solicitudes parciales desde la caché y quitar los encabezados de compresión que no describen los bytes ya decodificados.
- [x] Configurar el reproductor en modo CORS antes de asignar la fuente de audio, manteniendo la reproducción iniciada por una pulsación.
- [x] Verificar reproducción y progreso con WebKit/iPhone y Chromium/Android emulados, tanto online como offline; documentar los límites frente a dispositivos físicos.

Verificación: las dos pruebas táctiles de motores móviles pasan con progreso del audio, respuestas `206` y reproducción sin red. También pasan las cuatro regresiones afectadas (concurso, audios/respaldo, offline y bienvenida grabada), las 18 pruebas de reglas y las 9 pruebas de servidor/audio. TypeScript, lint, build local y construcción Docker correctos. La respuesta incorrecta de la versión publicada se observó directamente en `https://mimic.foodiesmx.com/play/`. No se ha probado un teléfono físico ni se ha modificado el despliegue de Coolify desde esta sesión.

## Banco de sonidos compartido y volumen persistente

La solicitud nueva amplía el alcance original: se añade un servicio pequeño de archivos y metadatos en el servidor. Los concursos, participantes, bienvenidas y audios propios siguen en IndexedDB. El frontend conserva su exportación de Next.js y su aspecto actual. El contenedor pasa a servir el frontend y el banco con Node, sin base de datos externa.

- [x] Definir contrato del banco y persistencia en disco con escrituras atómicas, límites de tamaño y archivos identificados por UUID.
- [x] Agregar una vista `/banco/` para administrar el catálogo compartido y conservar archivos retirados para no romper referencias.
- [x] Mostrar el banco en Sonidos y permitir agregar audios a la biblioteca local para jugar y usarlos sin conexión.
- [x] Conservar las cargas personales, las grabaciones y los respaldos con sus archivos.
- [x] Configurar Docker, Compose y Coolify con un volumen en `/data`; el servicio escucha en el mismo puerto 8080.
- [x] Comprobar administración sin clave (elección del usuario), cargas inválidas, rangos de audio y persistencia al recrear el contenedor.
- [x] Ejecutar TypeScript, lint, pruebas de reglas, API y navegador; actualizar documentación y subir el cambio al repositorio.

Validación: TypeScript, lint y build correctos; 18 pruebas de reglas/respaldo, 6 de API/almacenamiento y 16 de navegador aprobadas. Imagen Docker construida y probada con volumen: un audio y su catálogo se conservaron al eliminar y recrear el contenedor. Las cargas personales no se publican; las copias del banco funcionan offline. El servicio local se actualizó en el puerto 4317. La configuración de Coolify está documentada en README; no se modificó la instancia remota de Coolify.

## Despliegue con Docker

- [x] Preparar una imagen en dos etapas: compilación con Node y servicio de archivos estáticos con Nginx en el puerto 8080.
- [x] Excluir dependencias locales, respaldos comprimidos, cachés y archivos de entorno del contexto de construcción.
- [x] Configurar rutas estáticas, caché para actualizaciones y comprobación de disponibilidad; conservar los datos en el navegador.
- [x] Agregar Compose y documentar dominio público, HTTPS, ejecución y actualización.
- [x] Construir y comprobar la imagen real: inicio, rutas, audio y encabezados de caché.

Docker verificado: `docker build -t mimic-live:local .`, configuración de Compose válida, `nginx -t` correcto y contenedor con usuario `nginx` en estado `healthy`. Las rutas `/` y `/play/` responden 200; rutas inexistentes responden 404. Se comprobaron los tipos de WAV/manifiesto, solicitudes parciales de audio (206), `no-store` en el service worker e `immutable` en recursos versionados. En navegador sobre el contenedor se verificaron la pantalla de participantes, el botón de grabación, las dos pantallas offline y la reproducción de audio sin red, sin errores de JavaScript. El contenedor temporal de comprobación se detuvo; la imagen queda disponible para el despliegue.

## Corrección: mostrar la versión actual al recargar

- [x] Reproducir el problema con una pantalla anterior guardada en la caché offline.
- [x] Consultar la pantalla actual al navegar con conexión y conservar la copia guardada como alternativa sin conexión. Los recursos con nombres versionados siguen usando la caché.
- [x] Comprobar que Editar muestra «Grabar con micrófono» tras recargar y que la misma pantalla vuelve a abrir sin red. Sin cambios en IndexedDB ni eliminación de datos del usuario.

## Ajuste: grabación de bienvenidas

- [x] Conservar la selección de archivos y agregar grabación opcional desde el micrófono en el formulario de participantes.
- [x] Permitir detener, escuchar, repetir, descartar y aceptar una toma antes de guardar.
- [x] Conservar la bienvenida anterior hasta guardar el reemplazo; persistir el audio nuevo y llevarlo en los respaldos.
- [x] Liberar el micrófono al detener, cancelar o cerrar, incluso si el permiso se concede después de cerrar la ventana.
- [x] Mostrar errores claros de permisos, dispositivo y compatibilidad; limitar cada toma a un minuto.
- [x] Cerrar la verificación con micrófono sintético, recarga, respaldo y regresión de archivos locales.

Verificación del ajuste: TypeScript, lint y build aprobados; las 17 pruebas de reglas siguen aprobadas. Pasaron cuatro pruebas nuevas de grabación real con entrada sintética (incluidos permiso rechazado, navegador no compatible y permiso concedido después del cierre), más dos recorridos existentes de archivos/respaldo y operación móvil. No se utilizó el micrófono físico durante las pruebas. No se añadieron dependencias ni se modificó la landing o el motor del concurso.

## Decisiones de arquitectura

- Next.js App Router, React, TypeScript y Tailwind. Exportación del frontend con `/`, `/play` y `/banco`. El servicio Node conserva el banco en el volumen; el motor del concurso sigue ejecutándose en el cliente.
- Modelos y reglas puras separados de los componentes; máquina de estados explícita y transiciones comprobadas.
- Zustand mantiene el estado operativo; Dexie guarda una instantánea atómica de participantes, biblioteca, concursos y preferencias. Los archivos se conservan como Blob en IndexedDB.
- Un controlador HTML Audio evita superposiciones y libera URLs temporales. Audio del proyecto registrado en un manifiesto; cinco WAV sintéticos locales incluidos para demostrar todo el flujo sin archivos ausentes.
- Resultados y puntos derivados de rondas completadas. Referencias históricas protegidas. Configuración bloqueada al iniciar.
- Service worker precarga rutas y recursos del build para uso offline; respaldo JSON versionado con audio incorporado y validado antes de reemplazar datos.
- Diseño: hero con nombre central y personajes geométricos propios; entrada GSAP, respuesta al cursor y botón de pausa. Movimiento reducido respetado. Escenario operativo legible, controles grandes y navegación reducida durante el juego.
- Proyecto local en el directorio solicitado; no requiere servicios externos ni publicación.

## Fases

- [x] 1. Fundamentos: inicialización, modelos, reglas, estado persistente y audio.
- [x] 2. Administración: participantes, sonidos, configuración de concursos y referencias protegidas.
- [x] 3. Concurso: presentaciones, rondas, turnos, votación confirmada, desempates y campeón.
- [x] 4. Experiencia: portada cartoon, GSAP, celebraciones, pantalla completa y responsive.
- [x] 5. Estabilización: recuperación, respaldo, offline, accesibilidad, pruebas y documentación.

## Criterios de aceptación y verificación

- [x] Registrar y editar participantes, sus colores y audios de bienvenida.
- [x] Cargar varios audios locales, reproducir/pausar/detener, editar, buscar y filtrar.
- [x] Configurar concursos con 2+ personas y 1+ rondas, orden configurable y sonidos sin repetición salvo autorización.
- [x] Presentar concursantes, escuchar sonidos, avanzar y corregir turnos.
- [x] Confirmar ganadores, resolver empates de ronda y finales sin duplicar puntos.
- [x] Completar el concurso, mostrar podio, historial y revancha.
- [x] Recargar y recuperar etapa, ronda, turno y resultados sin autoplay.
- [x] Exportar e importar datos con archivos; manejar errores y conservar referencias.
- [x] Usar atajos y pantalla completa, respetar movimiento reducido y funcionar en móvil.
- [x] Verificar TypeScript, lint, pruebas de dominio, build y recorrido real en navegador.
- [x] Verificar arranque y audio offline después de preparar el caché.

## Registro de validación

- Fundamentos: modelos tipados, reglas puras, estado con guardado atómico y controlador de audio comprobados con TypeScript y pruebas.
- Administración: CRUD de participantes, cargas múltiples, audios de bienvenida, selección de sonidos y orden, validación de rondas vacías y protección de referencias verificados.
- Motor: recorrido real con presentación de cuatro personas, reproducción, corrección de turno, recarga, empate de ronda, empate final y podio. Las puntuaciones permanecen correctas.
- Experiencia: capturas inspeccionadas a 1440, 1024, 820, 768, 390 y 320 píxeles. Sin desplazamiento horizontal; controles visibles y animaciones pausables. Pantalla completa implementada con la API del navegador; no se ha revisado manualmente en proyector.
- Estabilización: 17 pruebas de reglas aprobadas; 8 pruebas de navegador aprobadas. Tras el último ajuste de lectura de respaldos se repitieron los dos recorridos afectados (respaldos y offline), ambos aprobados. TypeScript, lint y build sin errores.
- Offline: 42 rutas y archivos precargados. Recarga, navegación entre ambas pantallas y reproducción sin red verificadas.
- Almacenamiento: respaldo con los bytes de tres audios cargados, importación tras borrar un participante y reproducción después de recargar. Simulación de QuotaExceededError comprobó que no se aplica ni se pierde el estado anterior.
- Manifiesto: incorporación de archivos nuevos sin recuperar sonidos borrados cubierta por una prueba. Cinco retos WAV y dos celebraciones disponibles.
- Rendimiento de portada: 0 FAIL, 2 WARN por JavaScript analizado (530 KiB antes de compresión). Transferencia medida: aproximadamente 232 KiB. Sin recursos rotos, tareas largas o bloqueo medido; desplazamiento de diseño 0,014 en escritorio y 0 en móvil. Estas mediciones son locales, no garantías de velocidad en otros equipos.
- Tasteskill: se ejecutó su gate, el análisis de rendimiento y el inspector de layout sobre `out/`. El checker conserva diferencias con su plantilla rígida; no se presenta como aprobado. Véase DESIGN-REVIEW.md y los reportes `.taste-skill/`.
- Documentación: README con ejecución, audios, respaldos, administración de archivos, atajos, límites del navegador y despliegue estático opcional.
