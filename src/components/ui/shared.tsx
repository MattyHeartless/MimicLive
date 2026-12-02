"use client";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type CSSProperties,
} from "react";
import { X, Play, Pause, Square, RotateCcw, Volume2 } from "lucide-react";
import type { Participant, Sound } from "@/types/domain";
import { audio, useAudio } from "@/lib/audio/controller";
import { useApp } from "@/stores/use-app";
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  const storageError = useApp((s) => s.error);
  const audioError = useAudio((s) => s.error);
  useEffect(() => {
    ref.current?.showModal();
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={label}
      className="modal"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <header className="modal-head">
        <h2 id={label}>{title}</h2>
        <button
          className="icon-btn"
          aria-label="Cerrar ventana"
          onClick={onClose}
        >
          <X />
        </button>
      </header>
      {children}
      {(storageError || audioError) && (
        <p role="alert" className="error">
          {storageError || audioError}
        </p>
      )}
    </dialog>
  );
}
export function Confirm({
  title,
  children,
  onConfirm,
  onClose,
  label = "Confirmar",
}: {
  title: string;
  children: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
  label?: string;
}) {
  const busy = useApp((s) => s.busy);
  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack">
        <div>{children}</div>
        <div className="actions">
          <button className="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn" disabled={busy} onClick={onConfirm}>
            {label}
          </button>
        </div>
      </div>
    </Modal>
  );
}
export function Avatar({
  participant,
  large = false,
}: {
  participant: Participant;
  large?: boolean;
}) {
  return (
    <span
      className={`avatar ${large ? "large" : ""}`}
      style={{ "--person-color": participant.color } as CSSProperties}
      aria-hidden="true"
    >
      <span className="avatar-eyes">
        <i />
        <i />
      </span>
      <span>
        {participant.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")
          .toUpperCase()}
      </span>
    </span>
  );
}
export function PersonChoice({
  participant,
  selected,
  onClick,
  subtitle,
}: {
  participant: Participant;
  selected?: boolean;
  onClick: () => void;
  subtitle?: string;
}) {
  return (
    <button
      type="button"
      className={`person-choice ${selected ? "selected" : ""}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      <Avatar participant={participant} />
      <span>
        <strong>{participant.name}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
      <span className="choice-dot">{selected ? "✓" : "+"}</span>
    </button>
  );
}
export function formatTime(n: number) {
  return `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
}
export function Player({
  sound,
  compact = false,
  welcome = false,
}: {
  sound?: Sound;
  compact?: boolean;
  welcome?: boolean;
}) {
  const state = useAudio();
  const commit = useApp((s) => s.commit);
  const prefs = useApp((s) => s.data?.preferences);
  if (!sound)
    return (
      <p className="notice">Selecciona o carga un sonido para escucharlo.</p>
    );
  const active = state.currentId === sound.id;
  const playing = active && state.playing;
  return (
    <div className={`player ${compact ? "compact" : ""}`}>
      <div className="player-main">
        <button
          type="button"
          className="play-disc"
          aria-label={
            playing ? `Pausar ${sound.name}` : `Reproducir ${sound.name}`
          }
          onClick={() => audio.toggle(sound, welcome ? "welcome" : "sound")}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <div className="player-info">
          <small>
            {welcome
              ? "AUDIO DE BIENVENIDA"
              : sound.category || "ESCUCHA E IMITA"}
          </small>
          <strong>{sound.name}</strong>
          <div className="waveform" aria-hidden="true">
            {Array.from({ length: compact ? 22 : 45 }, (_, i) => (
              <i
                key={i}
                style={{
                  height: `${18 + (Math.sin(i * 2.4) + 1) * 35}%`,
                  background:
                    active &&
                    i / (compact ? 22 : 45) < state.progress / state.duration
                      ? "var(--orange)"
                      : undefined,
                }}
              />
            ))}
          </div>
        </div>
        <span className="time">
          {formatTime(active ? state.progress : 0)} /{" "}
          {formatTime(sound.duration)}
        </span>
      </div>
      {!compact && (
        <>
          <label className="sr-only" htmlFor={`seek-${sound.id}`}>
            Progreso del audio
          </label>
          <input
            id={`seek-${sound.id}`}
            className="seek"
            type="range"
            min="0"
            max={active ? state.duration || sound.duration : sound.duration}
            step="0.05"
            value={active ? state.progress : 0}
            disabled={!active}
            onChange={(e) => audio.seek(Number(e.target.value))}
          />
          <div className="player-controls">
            <button
              type="button"
              className="text-btn"
              onClick={() => audio.stop()}
            >
              <Square size={17} /> Detener
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={() =>
                void audio.play(sound, welcome ? "welcome" : "sound", true)
              }
            >
              <RotateCcw size={17} /> Repetir
            </button>
            <label className="volume">
              <Volume2 size={18} />
              <span className="sr-only">Volumen general</span>
              <input
                type="range"
                min="0"
                max="1"
                step=".05"
                value={prefs?.master ?? 0.8}
                onChange={(e) =>
                  void commit((d) => {
                    d.preferences.master = Number(e.target.value);
                  })
                }
              />
            </label>
          </div>
        </>
      )}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span aria-hidden="true">✳</span>
      <h3>{title}</h3>
      {children}
    </div>
  );
}
