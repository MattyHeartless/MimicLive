"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  ArrowDown,
  AudioLines,
  Play,
  Pause,
  Volume2,
  Users,
  Trophy,
  ArrowUpRight,
} from "lucide-react";
import { APP } from "@/config/app";
export function Landing() {
  const titleWords = APP.name.trim().split(/\s+/);
  const titleTop =
    titleWords.length > 1 ? titleWords.slice(0, -1).join(" ") : APP.name;
  const titleBottom = titleWords.length > 1 ? titleWords.at(-1) : undefined;
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const loops = useRef<gsap.core.Tween[]>([]);
  const pauseRef = useRef(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hero-word",
        { y: 55, scaleY: 0.7, opacity: 0.4 },
        {
          y: 0,
          scaleY: 1,
          opacity: 1,
          duration: 0.85,
          stagger: 0.13,
          ease: "back.out(1.5)",
        },
      );
      gsap.fromTo(
        ".hero-bottom, .hero-kicker",
        { y: 15, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, delay: 0.25, stagger: 0.09 },
      );
      gsap.fromTo(
        ".mascot",
        { scale: 0.75 },
        { scale: 1, duration: 1, ease: "elastic.out(1, .7)" },
      );
      loops.current = gsap.utils
        .toArray<HTMLElement>(".floaty")
        .map((el, i) =>
          gsap.to(el, {
            y: i % 2 ? -12 : 12,
            duration: 2 + i * 0.3,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          }),
        );
    }, root);
    const move = (event: PointerEvent) => {
      if (pauseRef.current || event.pointerType !== "mouse") return;
      const x = (event.clientX / innerWidth - 0.5) * 12;
      const y = (event.clientY / innerHeight - 0.5) * 10;
      gsap.to(".mascot-eyes", { x, y, duration: 0.25, overwrite: true });
      gsap.to(".cursor-star", {
        x: x * 1.5,
        y: y * 1.5,
        duration: 0.5,
        overwrite: true,
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      ctx.revert();
    };
  }, []);
  function pause() {
    pauseRef.current = !paused;
    loops.current.forEach((t) => t.paused(!paused));
    setPaused(!paused);
  }
  function enter() {
    if (leaving) return;
    setLeaving(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.location.assign("/play/");
      return;
    }
    gsap.to(".landing", {
      scale: 1.025,
      opacity: 0,
      duration: 0.22,
      ease: "power2.in",
      onComplete: () => window.location.assign("/play/"),
    });
  }
  return (
    <div ref={root} className="landing">
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <header className="landing-nav wrap">
        <a href="/" className="brand">
          <AudioLines size={23} strokeWidth={3} />
          {APP.name}
        </a>
        <nav aria-label="Navegación principal">
          <a href="#como-jugar" className="nav-how">
            ¿Cómo se juega?
          </a>
          <span className="local-tag">
            <span /> EN VIVO Y EN PERSONA
          </span>
          <button
            className="icon-btn pause-motion"
            aria-label={paused ? "Reanudar animaciones" : "Pausar animaciones"}
            aria-pressed={paused}
            onClick={pause}
          >
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
        </nav>
      </header>
      <main id="main">
        <section className="hero" data-enter aria-labelledby="hero-title">
          <div className="hero-text wrap">
            <p className="hero-kicker">
              <span>EL CONCURSO DE SONIDOS</span> DONDE EL RIDÍCULO GANA
            </p>
            <div className="hero-title-area">
              <div className="mascot mascot-left floaty" aria-hidden="true">
                <MicMascot />
              </div>
              <h1 id="hero-title" aria-label={APP.name}>
                <span className="hero-word title-mimic">{titleTop}</span>
                {titleBottom && (
                  <span className="hero-word title-live">
                    {titleBottom.replace(/!$/, "")}
                    {titleBottom.endsWith("!") && (
                      <span className="title-bang">!</span>
                    )}
                  </span>
                )}
              </h1>
              <div className="mascot mascot-right floaty" aria-hidden="true">
                <SpeakerMascot />
              </div>
              <span className="star star-one cursor-star" aria-hidden="true">
                ✳
              </span>
              <span className="star star-two floaty" aria-hidden="true">
                ✦
              </span>
              <span className="sound-sticker" aria-hidden="true">
                ¡BRRRA!
              </span>
              <span className="live-sticker" aria-hidden="true">
                0% PENA
                <br />
                100% RUIDO
              </span>
            </div>
            <div className="hero-bottom">
              <h2>{APP.tagline}</h2>
              <p>{APP.description}</p>
              <button
                className="btn hero-cta"
                disabled={leaving}
                onClick={enter}
              >
                <Play size={22} fill="currentColor" /> ¡VAMOS A JUGAR!
                <span aria-hidden="true">✳</span>
              </button>
              <div className="hero-facts">
                <span>
                  <Users size={16} /> 2 o más participantes
                </span>
                <span className="fact-divider">/</span>
                <span>Un escenario. Mucho ruido.</span>
              </div>
            </div>
          </div>
          <a
            className="scroll-cue"
            href="#como-jugar"
            aria-label="Ver cómo se juega"
          >
            <ArrowDown size={18} />
          </a>
          <div className="hero-side-note">AFINA TU PEOR VOZ</div>
        </section>
        <section
          className="how-section"
          id="como-jugar"
          aria-labelledby="how-title"
        >
          <div className="wrap">
            <div className="how-heading">
              <span className="eyebrow">LAS REGLAS DEL RUIDO</span>
              <h2 id="how-title">
                Un sonido.
                <br />
                Muchas malas
                <br />
                <span>imitaciones.</span>
              </h2>
              <p>
                Una persona dirige el concurso.
                <br />
                El resto pone la voz… y las risas.
              </p>
            </div>
            <div className="how-flow">
              <div className="how-step">
                <span className="step-icon lime">
                  <Volume2 size={40} />
                </span>
                <div>
                  <span className="step-no">01 / OREJAS ABIERTAS</span>
                  <h3>Escucha el sonido.</h3>
                  <p>
                    Un robot, una burbuja, ese ruido raro. Escúchenlo las veces
                    que quieran.
                  </p>
                </div>
              </div>
              <div className="how-step">
                <span className="step-icon orange">
                  <AudioLines size={40} />
                </span>
                <div>
                  <span className="step-no">02 / CERO VERGÜENZA</span>
                  <h3>Haz tu imitación.</h3>
                  <p>
                    Por turnos, cada participante da su mejor versión. O la más
                    desastrosa.
                  </p>
                </div>
              </div>
              <div className="how-step">
                <span className="step-icon blue">
                  <Trophy size={40} />
                </span>
                <div>
                  <span className="step-no">03 / QUE DECIDA EL PÚBLICO</span>
                  <h3>Gánate la corona.</h3>
                  <p>
                    El público elige. Cada ronda vale un punto. Si hay empate,
                    ¡hay duelo!
                  </p>
                </div>
              </div>
              <button className="btn light-btn" onClick={enter}>
                Preparar mi concurso
                <ArrowUpRight size={20} />
              </button>
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer wrap">
        <a href="/" className="brand">
          {APP.name}
        </a>
        <p>Tu gente. Tus sonidos. Tu show.</p>
        <span>TUS DATOS SE GUARDAN EN ESTE NAVEGADOR.</span>
      </footer>
    </div>
  );
}
function MicMascot() {
  return (
    <svg viewBox="0 0 300 390" fill="none">
      <path
        d="M136 248L87 319 53 315M182 248L218 322 252 316"
        stroke="#19251d"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M95 158C30 138 26 198 47 216M205 163C267 118 273 171 254 190"
        stroke="#19251d"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <rect
        x="84"
        y="70"
        width="134"
        height="201"
        rx="64"
        fill="#8CDEC0"
        stroke="#19251d"
        strokeWidth="6"
      />
      <path
        d="M85 131H216M85 115H216M95 94H206"
        stroke="#19251d"
        strokeWidth="5"
      />
      <path d="M90 137H214V185C214 228 92 231 90 185V137Z" fill="#19251d" />
      <g className="mascot-eyes">
        <ellipse cx="126" cy="161" rx="14" ry="18" fill="#FFFDF3" />
        <ellipse cx="173" cy="161" rx="14" ry="18" fill="#FFFDF3" />
        <ellipse cx="130" cy="164" rx="5" ry="8" fill="#19251d" />
        <ellipse cx="177" cy="164" rx="5" ry="8" fill="#19251d" />
      </g>
      <path
        d="M126 213C124 188 183 186 182 211L180 226C175 245 132 245 128 225Z"
        fill="#FF7448"
        stroke="#19251d"
        strokeWidth="5"
      />
      <path d="M151 210V238" stroke="#19251d" strokeWidth="4" />
      <path
        d="M65 62L51 44M95 45L91 21M225 64L243 44"
        stroke="#19251d"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M55 315L38 331H83M252 316L269 330H228"
        stroke="#19251d"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function SpeakerMascot() {
  return (
    <svg viewBox="0 0 310 370" fill="none">
      <path
        d="M97 254L79 315 42 321M202 254L229 315 264 311"
        stroke="#19251d"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d="M70 139C19 91 20 146 38 160M229 127C274 73 294 130 278 151"
        stroke="#19251d"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M63 82L206 65 244 91V258L103 278 63 251V82Z"
        fill="#A5D8FB"
        stroke="#19251d"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M206 65V242L244 258M63 82L103 108V278M103 108L244 91"
        stroke="#19251d"
        strokeWidth="5"
      />
      <ellipse cx="174" cy="198" rx="45" ry="51" fill="#19251d" />
      <ellipse
        cx="174"
        cy="198"
        rx="26"
        ry="31"
        fill="#FF7448"
        stroke="#FFFDF3"
        strokeWidth="4"
      />
      <path
        d="M156 196C164 210 184 210 192 196"
        stroke="#19251d"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g className="mascot-eyes">
        <ellipse
          cx="144"
          cy="132"
          rx="15"
          ry="20"
          fill="#FFFDF3"
          stroke="#19251d"
          strokeWidth="4"
        />
        <ellipse
          cx="192"
          cy="126"
          rx="15"
          ry="20"
          fill="#FFFDF3"
          stroke="#19251d"
          strokeWidth="4"
        />
        <ellipse cx="148" cy="136" rx="5" ry="8" fill="#19251d" />
        <ellipse cx="196" cy="130" rx="5" ry="8" fill="#19251d" />
      </g>
      <path
        d="M41 320L26 333H74M265 312L283 327H240"
        stroke="#19251d"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M250 50L265 31M276 68L296 61M223 37L226 13"
        stroke="#19251d"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
