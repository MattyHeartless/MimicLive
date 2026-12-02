"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flag,
  Maximize,
  Mic2,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Shuffle,
  Home,
  Play,
} from "lucide-react";
import type { Contest } from "@/types/domain";
import { useApp } from "@/stores/use-app";
import { audio } from "@/lib/audio/controller";
import { victorySound, championSound } from "@/config/sounds";
import { APP } from "@/config/app";
import {
  awardRound,
  beginRound,
  finishTie,
  makeContest,
  moveTurn,
  nextRound,
  openTie,
  openVoting,
  ranking,
  shuffle,
  transition,
} from "@/features/contests/rules";
import { games, suggestGame } from "@/features/tiebreakers/catalog";
import {
  Avatar,
  Confirm,
  Modal,
  PersonChoice,
  Player,
} from "@/components/ui/shared";
import { ContestSummary } from "@/features/contests/contests";
export function Game({
  contestId,
  onMenu,
}: {
  contestId: string;
  onMenu: () => void;
}) {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const busy = useApp((s) => s.busy);
  const c = data.contests.find((c) => c.id === contestId)!;
  const [selected, setSelected] = useState<string[]>([]);
  const [tieMode, setTieMode] = useState(false);
  const [confirm, setConfirm] = useState<"winner" | "tie">();
  const [summary, setSummary] = useState(false);
  const [exit, setExit] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const r = c.rounds[c.currentRoundIndex];
  const stage = c.stage;
  const people = c.participantIds.map((pid) =>
    data.participants.find((p) => p.id === pid)!,
  );
  const sound = data.sounds.find((s) => s.id === r.soundId);
  const person = data.participants.find(
    (p) =>
      p.id ===
      (stage === "ParticipantIntroduction"
        ? c.participantIds[c.introductionIndex]
        : r.participantOrder[r.currentParticipantIndex]),
  )!;
  const rows = ranking(c);
  const isTie = stage === "RoundTieBreak" || stage === "FinalTieBreak";
  const isCelebration =
    stage === "RoundCelebration" || stage === "ContestResults";
  async function act(recipe: (contest: Contest) => void) {
    audio.stop();
    return commit((d) => {
      const contest = d.contests.find((x) => x.id === contestId);
      if (!contest) throw new Error("No se encontró este concurso.");
      recipe(contest);
    });
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setFullscreenError("");
    } catch {
      setFullscreenError(
        "No se pudo abrir la pantalla completa. Puedes usar el control de pantalla de tu navegador.",
      );
    }
  }
  useEffect(() => {
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !data.preferences.motion
    )
      return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".stage-enter",
        { y: 16, opacity: 0.35, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.38,
          ease: "back.out(1.3)",
          stagger: 0.04,
        },
      );
    }, stageRef);
    return () => ctx.revert();
  }, [
    stage,
    r.currentParticipantIndex,
    c.introductionIndex,
    data.preferences.motion,
  ]);
  useEffect(() => {
    if (
      !isCelebration ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !data.preferences.motion
    )
      return;
    const final = stage === "ContestResults";
    void confetti({
      particleCount: final ? 180 : 65,
      spread: final ? 105 : 65,
      origin: { y: 0.65 },
      colors: ["#e4ff58", "#ff7448", "#a5d8fb", "#ffb8ce"],
      disableForReducedMotion: true,
    });
  }, [isCelebration, stage, data.preferences.motion]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable ||
            ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)))
      )
        return;
      const currentSound =
        stage === "ParticipantIntroduction"
          ? data.sounds.find((s) => s.id === person.welcomeAudioId)
          : ["SoundPlayback", "ParticipantTurn", "AudienceVoting"].includes(
                stage,
              )
            ? sound
            : undefined;
      if (e.code === "Space" && currentSound) {
        e.preventDefault();
        audio.toggle(
          currentSound,
          stage === "ParticipantIntroduction" ? "welcome" : "sound",
        );
      }
      if (e.key.toLowerCase() === "r" && currentSound)
        void audio.play(
          currentSound,
          stage === "ParticipantIntroduction" ? "welcome" : "sound",
          true,
        );
      if (
        stage === "ParticipantTurn" &&
        ["ArrowRight", "ArrowLeft"].includes(e.key)
      ) {
        e.preventDefault();
        audio.stop();
        void commit((d) =>
          moveTurn(
            d.contests.find((x) => x.id === contestId)!,
            e.key === "ArrowRight" ? 1 : -1,
          ),
        );
      }
      if (e.key.toLowerCase() === "m")
        void commit((d) => {
          d.preferences.muted = !d.preferences.muted;
        });
      if (e.key.toLowerCase() === "f") void fullscreen();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [stage, sound, person, contestId, data.sounds, commit]);
  useEffect(() => () => audio.stop(), []);
  const select = (pid: string) =>
    setSelected((old) =>
      tieMode
        ? old.includes(pid)
          ? old.filter((x) => x !== pid)
          : [...old, pid]
        : [pid],
    );
  async function confirmResult() {
    const ok = await act((contest) => {
      if (confirm === "tie") openTie(contest, selected);
      else if (contest.stage === "FinalTieBreak")
        finishTie(contest, selected[0]);
      else awardRound(contest, selected[0]);
    });
    if (ok) {
      setConfirm(undefined);
      setSelected([]);
      setTieMode(false);
      if (confirm === "winner")
        void audio.play(
          stage === "FinalTieBreak" ? championSound : victorySound,
          "sfx",
          true,
        );
    }
  }
  async function replay() {
    const library = data.sounds.filter(
      (s) => !s.purpose || s.purpose === "sound",
    );
    const count = Math.min(c.rounds.length, library.length);
    const fresh = makeContest(
      `${c.name} · revancha`,
      [...c.participantIds],
      shuffle(library)
        .slice(0, count)
        .map((s) => s.id),
    );
    if (
      await commit((d) => {
        d.contests.push(fresh);
        d.activeContestId = undefined;
      })
    )
      onMenu();
  }
  return (
    <div className="game-shell">
      <header className="game-header">
        <button className="text-btn" onClick={() => setExit(true)}>
          <ArrowLeft size={18} /> Menú
        </button>
        <a className="brand small-brand" href="/">
          {APP.name}
        </a>
        <div className="actions">
          <button
            className="icon-btn"
            aria-label={
              data.preferences.muted ? "Activar audio" : "Silenciar audio"
            }
            onClick={() =>
              void commit((d) => {
                d.preferences.muted = !d.preferences.muted;
              })
            }
          >
            {data.preferences.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            className="icon-btn"
            aria-label="Cambiar pantalla completa"
            onClick={() => void fullscreen()}
          >
            <Maximize />
          </button>
        </div>
      </header>
      <main id="main" className="game-content">
        <div className="game-progress">
          <span>{c.name}</span>
          <strong>
            {stage === "ContestResults"
              ? "SHOW TERMINADO"
              : `RONDA ${r.roundNumber} DE ${c.rounds.length}`}
          </strong>
          <div
            className="round-dots"
            aria-label={`${c.rounds.filter((r) => r.status === "completed").length} rondas completadas de ${c.rounds.length}`}
          >
            {c.rounds.map((round, i) => (
              <span
                key={round.id}
                className={
                  round.status === "completed"
                    ? "done"
                    : i === c.currentRoundIndex
                      ? "active"
                      : ""
                }
              >
                {round.status === "completed" ? <Check size={13} /> : i + 1}
              </span>
            ))}
          </div>
        </div>
        {fullscreenError && (
          <p role="status" className="notice">
            {fullscreenError}
          </p>
        )}
        <div
          className={`game-layout ${stage === "ContestResults" ? "results-layout" : ""}`}
        >
          <div
            className="stage"
            ref={stageRef}
            aria-live="polite"
            aria-atomic="false"
          >
            {stage === "ParticipantIntroduction" && (
              <div className="intro-panel">
                <p className="eyebrow stage-enter">
                  PRESENTANDO A {c.introductionIndex + 1} DE {people.length}
                </p>
                <div className="stage-avatar stage-enter">
                  <Avatar participant={person} large />
                  <span className="stage-spark" aria-hidden="true">
                    ✳
                  </span>
                </div>
                <h1 className="stage-enter">
                  {person.name}
                  <span className="orange-text">!</span>
                </h1>
                <p className="stage-enter">
                  Un aplauso para este talento… por comprobar.
                </p>
                {person.welcomeAudioId ? (
                  <Player
                    sound={data.sounds.find(
                      (s) => s.id === person.welcomeAudioId,
                    )}
                    welcome
                  />
                ) : (
                  <p className="small">Su mejor sonido está por venir.</p>
                )}
                <div className="actions centered stage-enter">
                  <button
                    className="btn secondary"
                    disabled={busy}
                    onClick={() =>
                      void act((contest) =>
                        transition(contest, "RoundIntroduction"),
                      )
                    }
                  >
                    Omitir presentación
                  </button>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={async () => {
                      const next = c.introductionIndex + 1;
                      if (
                        await act((contest) => {
                          if (contest.stage !== "ParticipantIntroduction")
                            return;
                          if (next < contest.participantIds.length)
                            contest.introductionIndex = next;
                          else transition(contest, "RoundIntroduction");
                        })
                      ) {
                        const welcome = data.sounds.find(
                          (s) => s.id === people[next]?.welcomeAudioId,
                        );
                        if (welcome) void audio.play(welcome, "welcome");
                      }
                    }}
                  >
                    {c.introductionIndex < people.length - 1
                      ? "Siguiente estrella"
                      : "¡A la primera ronda!"}
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            )}
            {stage === "RoundIntroduction" && (
              <div className="round-intro">
                <p className="eyebrow stage-enter">
                  AFINEN ESAS CUERDAS VOCALES
                </p>
                <span className="huge-round stage-enter" aria-hidden="true">
                  {r.roundNumber}
                </span>
                <h1 className="stage-enter">
                  Ronda {r.roundNumber}
                  <span className="orange-text">.</span>
                </h1>
                <p className="stage-enter">
                  {sound?.name} · {r.participantIds.length} imitadores
                </p>
                <div className="avatar-line centered stage-enter">
                  {r.participantOrder.map((pid) => (
                    <Avatar
                      participant={people.find((p) => p.id === pid)!}
                      key={pid}
                    />
                  ))}
                </div>
                <button
                  className="btn big-btn stage-enter"
                  disabled={busy}
                  onClick={() => void act(beginRound)}
                >
                  <Play fill="currentColor" /> Escuchar el reto
                </button>
              </div>
            )}
            {(stage === "SoundPlayback" || stage === "ParticipantTurn") && (
              <>
                <div className="turn-heading stage-enter">
                  <p className="eyebrow">
                    {stage === "SoundPlayback"
                      ? "OREJAS BIEN ABIERTAS"
                      : `TURNO ${r.currentParticipantIndex + 1} DE ${r.participantOrder.length}`}
                  </p>
                  <h1>
                    {stage === "SoundPlayback"
                      ? "Así suena el reto."
                      : "Tu momento de ruido."}
                  </h1>
                </div>
                {stage === "ParticipantTurn" && (
                  <div className="current-person stage-enter">
                    <Avatar participant={person} large />
                    <div>
                      <span>AL MICRÓFONO</span>
                      <h2>{person.name}</h2>
                    </div>
                    <Mic2 className="turn-mic" size={48} />
                  </div>
                )}
                <Player sound={sound} />
                <div className="turn-queue" aria-label="Orden de turnos">
                  {r.participantOrder.map((pid, i) => {
                    const p = people.find((p) => p.id === pid)!;
                    return (
                      <span
                        key={pid}
                        className={
                          stage === "ParticipantTurn" &&
                          i === r.currentParticipantIndex
                            ? "on-turn"
                            : ""
                        }
                      >
                        <i style={{ background: p.color }}>
                          {r.completedParticipantIds.includes(pid)
                            ? "✓"
                            : i + 1}
                        </i>
                        {p.name}
                      </span>
                    );
                  })}
                </div>
                {stage === "SoundPlayback" ? (
                  <button
                    className="btn big-btn full"
                    disabled={busy}
                    onClick={() =>
                      void act((contest) =>
                        transition(contest, "ParticipantTurn"),
                      )
                    }
                  >
                    <Mic2 /> Comenzar imitaciones
                  </button>
                ) : (
                  <div className="turn-actions">
                    <button
                      className="btn secondary"
                      disabled={busy || r.currentParticipantIndex === 0}
                      onClick={() =>
                        void act((contest) => moveTurn(contest, -1))
                      }
                    >
                      <ArrowLeft size={18} /> Anterior
                    </button>
                    {r.currentParticipantIndex <
                    r.participantOrder.length - 1 ? (
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          void act((contest) => moveTurn(contest, 1))
                        }
                      >
                        Siguiente participante
                        <ArrowRight size={18} />
                      </button>
                    ) : (
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() => void act(openVoting)}
                      >
                        <Flag size={18} /> ¡Que vote el público!
                      </button>
                    )}
                  </div>
                )}
                {stage === "ParticipantTurn" &&
                  r.currentParticipantIndex < r.participantOrder.length - 1 && (
                    <button
                      className="text-btn centered"
                      disabled={busy}
                      onClick={() => void act(openVoting)}
                    >
                      Finalizar imitaciones y votar
                    </button>
                  )}
              </>
            )}
            {(stage === "AudienceVoting" || isTie) && (
              <div className="voting-panel">
                <p className="eyebrow stage-enter">
                  {stage === "FinalTieBreak"
                    ? "UNA CORONA. UN DESEMPATE."
                    : isTie
                      ? "SE PUSO BUENO EL ASUNTO"
                      : "EL APLAUSÓMETRO MANDA"}
                </p>
                <h1 className="stage-enter">
                  {isTie ? "¡Tenemos empate!" : "¿Quién se llevó al público?"}
                </h1>
                {isTie ? (
                  <div className="tiebreak-game stage-enter">
                    <span className="game-sticker" aria-hidden="true">
                      VS.
                    </span>
                    <h2>{c.pendingTieBreak?.suggestedGame}</h2>
                    <p>
                      {
                        games.find(
                          (g) => g.name === c.pendingTieBreak?.suggestedGame,
                        )?.instructions
                      }
                    </p>
                    <button
                      className="text-btn"
                      onClick={() =>
                        void act((contest) => {
                          if (contest.pendingTieBreak)
                            contest.pendingTieBreak.suggestedGame = suggestGame(
                              contest.pendingTieBreak.participantIds.length,
                              contest.pendingTieBreak.suggestedGame,
                            );
                        })
                      }
                    >
                      <Shuffle size={17} /> Proponer otro juego
                    </button>
                  </div>
                ) : (
                  <>
                    <p>
                      La votación ocurre aquí, frente a ustedes. Registra su
                      decisión.
                    </p>
                    <label className="checkbox-label tie-toggle">
                      <input
                        type="checkbox"
                        checked={tieMode}
                        onChange={(e) => {
                          setTieMode(e.target.checked);
                          setSelected([]);
                        }}
                      />{" "}
                      Hay empate entre varias personas
                    </label>
                  </>
                )}
                <p className="selection-hint">
                  {tieMode
                    ? "Selecciona a todas las personas empatadas."
                    : "Selecciona a quien ganó."}
                </p>
                <div className="voting-grid">
                  {(isTie
                    ? c.pendingTieBreak!.participantIds
                    : r.participantIds
                  ).map((pid) => (
                    <PersonChoice
                      key={pid}
                      participant={people.find((p) => p.id === pid)!}
                      selected={selected.includes(pid)}
                      onClick={() => select(pid)}
                    />
                  ))}
                </div>
                <button
                  className="btn big-btn full"
                  disabled={
                    busy ||
                    (tieMode ? selected.length < 2 : selected.length !== 1)
                  }
                  onClick={() => setConfirm(tieMode ? "tie" : "winner")}
                >
                  {tieMode ? "Preparar desempate" : "Registrar ganador"}
                  <Trophy size={20} />
                </button>
                {stage === "AudienceVoting" && <Player sound={sound} />}
              </div>
            )}
            {stage === "RoundCelebration" && (
              <div className="celebration-panel">
                <p className="eyebrow stage-enter">
                  RONDA {r.roundNumber} · VICTORIA CONFIRMADA
                </p>
                <div className="trophy-sun stage-enter">
                  <Trophy size={68} strokeWidth={2.5} />
                </div>
                <h1 className="stage-enter">
                  {people.find((p) => p.id === r.winnerId)?.name}
                </h1>
                <p className="point-gain stage-enter">+1 punto. +100 de ego.</p>
                <p>El público ha hablado. Ese ruido merece un aplauso.</p>
                <button
                  className="btn big-btn stage-enter"
                  disabled={busy}
                  onClick={async () => {
                    if (await act(nextRound)) {
                      setSelected([]);
                      const latest = useApp
                        .getState()
                        .data?.contests.find((x) => x.id === contestId);
                      if (latest?.stage === "ContestResults")
                        void audio.play(championSound, "sfx", true);
                    }
                  }}
                >
                  {c.currentRoundIndex < c.rounds.length - 1
                    ? "Siguiente ronda"
                    : "Descubrir al campeón"}
                  <ArrowRight size={20} />
                </button>
              </div>
            )}
            {stage === "ContestResults" && (
              <div className="results-panel">
                <p className="eyebrow stage-enter">LA LEYENDA TIENE NOMBRE</p>
                <Trophy className="champion-trophy stage-enter" size={52} />
                <h1 className="stage-enter">
                  {people.find((p) => p.id === c.winnerId)?.name}
                </h1>
                <p className="stage-enter">¡Campeón del ruido!</p>
                <div className="podium stage-enter">
                  {[...rows]
                    .sort((a, b) =>
                      a.participantId === c.winnerId
                        ? -1
                        : b.participantId === c.winnerId
                          ? 1
                          : b.points - a.points,
                    )
                    .slice(0, 3)
                    .map((row, i) => {
                      const p = people.find((p) => p.id === row.participantId)!;
                      return (
                        <div className={`podium-person place-${i}`} key={p.id}>
                          <Avatar participant={p} large />
                          <strong>{p.name}</strong>
                          <span>
                            {row.points}{" "}
                            {row.points === 1
                              ? "ronda ganada"
                              : "rondas ganadas"}
                          </span>
                          <div className="podium-step">
                            {i === 0 ? <Trophy /> : i + 1}
                          </div>
                        </div>
                      );
                    })}
                </div>
                <div className="actions centered">
                  <button
                    className="btn secondary"
                    onClick={() => setSummary(true)}
                  >
                    Consultar resultados
                  </button>
                  <button className="btn" onClick={() => void replay()}>
                    <RotateCcw size={18} /> Preparar revancha
                  </button>
                </div>
                <button className="text-btn centered" onClick={onMenu}>
                  <Home size={18} /> Volver al menú y crear otro
                </button>
              </div>
            )}
          </div>
          {stage !== "ContestResults" && (
            <aside className="scoreboard">
              <div className="heading-row">
                <h2>El marcador</h2>
                <Trophy size={20} />
              </div>
              <p>Cada ronda ganada vale un punto.</p>
              {rows.map((row, i) => {
                const p = people.find((p) => p.id === row.participantId)!;
                return (
                  <div
                    className={`score-row ${p.id === person?.id && stage === "ParticipantTurn" ? "score-active" : ""}`}
                    key={p.id}
                  >
                    <span className="score-place">{i + 1}</span>
                    <Avatar participant={p} />
                    <strong>{p.name}</strong>
                    <b>{row.points}</b>
                  </div>
                );
              })}
              <div className="score-footer">
                <Mic2 size={20} />
                <span>
                  El talento se discute.
                  <br />
                  Los puntos se guardan.
                </span>
              </div>
            </aside>
          )}
        </div>
        <footer className="keyboard-hints">
          <span>
            <kbd>Espacio</kbd> reproducir / pausar
          </span>
          <span>
            <kbd>←</kbd>
            <kbd>→</kbd> turnos
          </span>
          <span>
            <kbd>R</kbd> repetir
          </span>
          <span>
            <kbd>M</kbd> silenciar
          </span>
          <span>
            <kbd>F</kbd> pantalla completa
          </span>
        </footer>
      </main>
      {confirm && (
        <Confirm
          title={
            confirm === "tie"
              ? "¿Confirmar este empate?"
              : "¿Confirmar esta victoria?"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={() => void confirmResult()}
          label={
            confirm === "tie" ? "Iniciar desempate" : "Sí, registrar victoria"
          }
        >
          <p>
            {selected
              .map((pid) => people.find((p) => p.id === pid)?.name)
              .join(" y ")}
            {confirm === "tie"
              ? " competirán en un minijuego presencial."
              : stage === "FinalTieBreak"
                ? " será el campeón. Los puntos acumulados se conservarán."
                : " recibirá un punto por esta ronda. Este resultado quedará guardado."}
          </p>
        </Confirm>
      )}
      {summary && (
        <Modal title="Así quedó el show" onClose={() => setSummary(false)}>
          <ContestSummary contest={c} />
        </Modal>
      )}
      {exit && (
        <Confirm
          title="¿Volver al menú?"
          onClose={() => setExit(false)}
          onConfirm={onMenu}
          label="Guardar y volver"
        >
          <p>
            El show queda guardado en esta etapa. Puedes reanudarlo desde
            Concursos.
          </p>
        </Confirm>
      )}
    </div>
  );
}
