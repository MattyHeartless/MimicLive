GATE: OPEN 33 (rounds used up)

# Revisión visual

## Dirección aplicada

MIMIC LIVE! es un concurso presencial, con una portada de party game: letras Bungee grandes, texto DM Sans, tinta verde oscura, lima y naranja, personajes cartoon originales y animación GSAP. El nombre y los textos solicitados se conservan. Los personajes se dibujan en SVG propio; los iconos son Lucide. Las fuentes y los recursos se sirven localmente. No hay fotografías de sustitución, testimonios, cifras de uso o marcas externas inventadas.

La entrada presenta primero el nombre y después la acción. Los personajes flotan y sus ojos responden al cursor; el botón de pausa detiene el movimiento. La operación usa animaciones breves de cambio de turno y confeti distinto para ronda y campeón. No hay audio en la portada ni reproducción automática al restaurar.

## Inspección

Se revisaron capturas reales de Edge a 1440, 1024, 820, 768, 390 y 320 píxeles. Se corrigieron el texto recortado de la explicación en móvil y el contraste del botón sobre fondo oscuro. La prueba responsive comprueba que el botón principal se ve en pantalla y que no existe desplazamiento horizontal. Se revisaron además la operación móvil y el podio.

## Checker de tasteskill

Primera ejecución: **GATE: FAIL 36 (round 1 of 3)**. La herramienta se ejecutó contra la exportación estática real. Sus archivos originales no se modificaron. No se declara aprobación automática.

Las siguientes reglas de su plantilla entran en conflicto con el pedido explícito y no se usan como criterio de aceptación de este proyecto:

- El título solo contiene la marca, acompañada por la descripción del concurso; el mensaje «¿Qué tan ridículo puedes sonar?» y las exclamaciones fueron pedidos por el usuario.
- La composición central, los stickers inclinados y las distintas escalas tipográficas son parte de la dirección cartoon solicitada. El checker exige bloques alineados a una cuadrícula editorial rígida y sin inclinaciones.
- Se usan SVG originales y Lucide; el checker exige fotografías, efectos o fragmentos registrados en su propio catálogo y marca la explicación como carente de visual.
- El movimiento está implementado con GSAP y CSS del proyecto, en lugar de la capa `motion.css` y los momentos prearmados de la skill. La entrada, pausa, respuesta al cursor y movimiento reducido se verifican en la aplicación.
- El pie es compacto. El checker exige que el pie, cada sección y sus combinaciones midan pantallas enteras, además de una estructura HTML concreta. Esas exigencias producirían espacio innecesario en esta portada de dos secciones.
- Los márgenes, las líneas internas de los pasos y el contenedor React no coinciden con la plantilla exacta de la skill, aunque mantienen simetría, adaptación a móvil y controles visibles.

Se corrigen por separado los hallazgos reales de contraste, enfoque y tamaño de controles. Los avisos de texto que leen «TODO» en español como marcador de programación se resuelven cambiando la frase; no existía contenido pendiente allí. Los resultados finales se anotan en PLAN.md.

No hay dominio público definido ni publicación solicitada: los metadatos de compartir apuntan provisionalmente a localhost. El SVG de compartir puede reemplazarse por un PNG cuando se defina la marca final y el dominio. El nombre MIMIC LIVE! fue proporcionado por el usuario.

## Resultado final del checker

Tres rondas: 36, 33 y 33 hallazgos abiertos. No se usaron exenciones ni se modificaron los archivos de la skill. Se conserva la dirección solicitada; OPEN indica que se agotaron las rondas del gate, no una aprobación automática.

Rendimiento: 0 FAIL y 2 WARN por volumen de JavaScript analizado. Copy lint: 0 FAIL y 2 WARN; se conservan las exclamaciones de la marca y los textos pedidos, y las frases breves propias de una portada de juego. El layout señala, además de la cuadrícula, 22 px de altura adicional en el hero a 1024×768: el CTA sigue visible y el contenido puede desplazarse. No se observó recorte funcional.

Los avisos restantes del checker incluyen tamaños de texto secundario, medidas de botones frente a su plantilla, variación tipográfica y la saturación de la marca. Las pruebas de navegación y las capturas se revisaron por separado. No se realizó una auditoría con lector de pantalla ni una prueba manual en proyector.

### Hallazgos abiertos, tal como los informa la herramienta

1. **no-visual** — section#como-jugar "Un sonido. Muchas malas imitaciones."
   no picture, effect or mock in this section; a feature section needs a visual

2. **copy-headline** — h1#hero-title "MIMIC LIVE!"
   "MIMIC LIVE!" does not name what is sold (concurso presencial de sonidos, concurso, presencial, sonidos, from flags)

3. **copy-headings** — section.hero > div.hero-text.wrap > div.hero-bottom > h2 "¿Qué tan ridículo puedes sonar?"
   "¿Qué tan ridículo puedes sonar?" names no product, part, place or section (3 headings like it; at most one brand line per page) (and 2 more like it: "Haz tu imitación.", "Gánate la corona.")

4. **heading-scale** — h2#how-title "Un sonido. Muchas malas imitaciones."
   h2 headings in 2 sizes, 25px ("¿Qué tan ridículo puedes") to 61.9px (x2.48)

5. **centre-axis** — section.hero > div.hero-text.wrap > p.hero-kicker > span "EL CONCURSO DE SONIDOS"
   centred text 99px left of the middle of its page (621px against 720px)

6. **centre-axis** — div.hero-text.wrap > div.hero-bottom > div.hero-facts > span:nth-of-type(1) "2 o más participantes"
   centred text 81px left of the middle of its page (639px against 720px)

7. **centre-axis** — div.hero-text.wrap > div.hero-bottom > div.hero-facts > span:nth-of-type(3) "Un escenario. Mucho ruido."
   centred text 89px right of the middle of its page (809px against 720px)

8. **tilt** — section.hero > div.hero-text.wrap > div.hero-title-area > div.mascot.mascot-left
   rotated -10.0° (and 1 more like it: "0% PENA 100% RUIDO")

9. **tilt** — h1#hero-title > span.hero-word.title-live > span.title-bang "!"
   rotated 8.0° (and 1 more like it: div.mascot.mascot-right)

10. **motion-layer** — html[data-motion]
   the page marks <html data-motion> but motion.css is not loaded: buttons, links, cards and photos answer nothing on hover

11. **run-on** — h1#hero-title "MIMICLIVE!"
   "MIMIC | LIVE!": the heading runs its first sentence into the grey second one with no stop

12. **hero-enter** — main#main > section.hero
   the hero does not enter on load: no head line setting html.m-enter (motion.md, The hero's entrance)

13. **moment-none** — (the page)
   a gaming page (--type) deals no moment: every kind carries one, two on a long page (moments.md)

14. **section-height** — div.landing > footer.landing-footer.wrap "MIMIC LIVE!Tu gente. Tus sonidos. Tu sho"
   the section is 140px tall (0.2 screens), 760px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

15. **one-section** — div.landing > footer.landing-footer.wrap "MIMIC LIVE!Tu gente. Tus sonidos. Tu sho"
   the screen at scroll 1040px (the top of section 3) shows 140px of section 3 and the content of 2 sections, over 24px each beside section 2: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

16. **one-heading** — section.hero > div.hero-text.wrap > div.hero-bottom > h2 "¿Qué tan ridículo puedes sonar?"
   the hero holds an h2 (1): its heading is the h1, and an h2 opens the next section (SR-5)

17. **one-heading** — h2#how-title "Un sonido.Muchas malasimitaciones."
   headings of two sections show whole on one screen at 2 of 21 scroll positions (9.5%; at scroll 500, 550px), here with "✦": at most 3% on a desktop (SR-5)

18. **container-edges** — div.landing > header.landing-nav.wrap "MIMIC LIVE!¿Cómo se juega? EN VIVO Y EN "
   the nav's content runs 48px from the left and 48px from the right (read from its outermost blocks: no .wrap): the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)

19. **container-edges** — main#main > section.hero "EL CONCURSO DE SONIDOS DONDE EL RIDÍCULO"
   the content of section 1 runs 48px from the left and 48px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)

20. **container-edges** — section#como-jugar "LAS REGLAS DEL RUIDOUn sonido.Muchas mal"
   the content of section 2 runs 48px from the left and 48px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (and 1 more like it: "MIMIC LIVE!Tu gente. Tus") (SR-6)

21. **container-edges** — div.landing "Saltar al contenidoMIMIC LIVE!¿Cómo se j"
   a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)

22. **container-edges** — main#main > section.hero > a.scroll-cue "Ver cómo se juega"
   a child of section 1 beside its .wrap is no valid background layer: not img, picture, video or canvas; does not span the screen from 0 to 1440px; z-index auto, not 0; a hero layer with neither alt nor aria-hidden="true" (SR-6)

23. **container-edges** — main#main > section.hero > div.hero-side-note "AFINA TU PEOR VOZ"
   a child of section 1 beside its .wrap is no valid background layer: not img, picture, video or canvas; does not span the screen from 0 to 1440px; z-index auto, not 0; a hero layer with neither alt nor aria-hidden="true" (and 4 more like it: "EL CONCURSO DE SONIDOS D", "EL CONCURSO DE SONIDOS D", "EL CONCURSO DE SONIDOS D") (SR-6)

24. **container-edges** — div.how-flow > div.how-step:nth-of-type(1) > div > h3 "Escucha el sonido."
   6 text blocks start on a left line at x 864, 816px from the container's left: text starts on the container's left, or on one split line (x 618, 732, 846) (also "Un robot, una burbuja, ese ruido", "Haz tu imitación.", "Por turnos, cada participante da") (SR-6)

25. **container-edges** — section.hero > div.hero-text.wrap > div.hero-title-area > span.star.star-one "✳"
   1 text block starts on a left line at x 418, 370px from the container's left: text starts on the container's left, or on one split line (x 618, 732, 846) (and 1 more like it: x 199) (SR-6)

26. **split-pair** — section#como-jugar > div.wrap "LAS REGLAS DEL RUIDOUn sonido.Muchas mal"
   the split's columns are off the page's one pair of lines: its right column starts at x 760, on none of the split lines 618 (k=5), 732 (k=6), 846 (k=7) (SR-8)

27. **edge-left** — #como-jugar div.how-flow "01 / OREJAS ABIERTASEscucha el s"
   starts at x 760; the lines are 48 and the column starts

28. **edge-left** — #como-jugar h3 "Escucha el sonido."
   starts at x 864; the lines are 48 and the column starts

29. **edge-left** — #como-jugar p "Un robot, una burbuja, ese ruido"
   starts at x 864; the lines are 48 and the column starts

30. **edge-left** — #como-jugar h3 "Haz tu imitación."
   starts at x 864; the lines are 48 and the column starts

31. **edge-left** — #como-jugar p "Por turnos, cada participante da"
   starts at x 864; the lines are 48 and the column starts

32. **edge-left** — #como-jugar h3 "Gánate la corona."
   starts at x 864; the lines are 48 and the column starts

33. **edge-left** — #como-jugar p "El público elige. Cada ronda val"
   starts at x 864; the lines are 48 and the column starts

Reportes completos: .taste-skill/gate.json, .taste-skill/gate/consistency/report.json. Capturas del inspector: .taste-skill/shots/layout/. No hay exenciones registradas.
