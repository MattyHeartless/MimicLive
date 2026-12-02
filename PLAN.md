gaming — MIMIC LIVE!, concurso presencial de imitación de sonidos.
Dirección: portada tipográfica cartoon, tinta #19251d, lima #e4ff58, naranja #ff7448 y papel #fffdf3. La petición de composición irreverente, GSAP y rebote prevalece sobre las recetas sobrias de tasteskill. Voz: español cotidiano, bromista, instrucciones cortas; sin estadísticas inventadas.

# Plan de implementación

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

- Next.js App Router, React, TypeScript y Tailwind. Exportación estática: solo `/` y `/play`, sin API ni backend.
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
