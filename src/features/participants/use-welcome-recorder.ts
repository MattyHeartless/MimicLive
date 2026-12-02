"use client";

import { useEffect, useRef, useState } from "react";
import { audio } from "@/lib/audio/controller";
import { id } from "@/features/contests/rules";
import type { Sound } from "@/types/domain";

export const MAX_WELCOME_SECONDS = 60;
const MAX_BYTES = 50 * 1024 * 1024;
type Phase = "idle" | "requesting" | "recording" | "finishing";
interface Session {
  stream?: MediaStream;
  recorder?: MediaRecorder;
  timer?: ReturnType<typeof setInterval>;
  startedAt: number;
  stoppedAt?: number;
  chunks: Blob[];
  size: number;
}

function release(session: Session) {
  clearInterval(session.timer);
  if (session.recorder) {
    session.recorder.ondataavailable = null;
    session.recorder.onstop = null;
    session.recorder.onerror = null;
    if (session.recorder.state !== "inactive") session.recorder.stop();
  }
  session.stream?.getTracks().forEach((track) => {
    track.onended = null;
    track.stop();
  });
}

function stopCapture(session: Session) {
  session.stoppedAt = performance.now();
  clearInterval(session.timer);
  if (session.recorder?.state !== "inactive") session.recorder?.stop();
  session.stream?.getTracks().forEach((track) => track.stop());
}

function microphoneError(error: unknown) {
  const name =
    error instanceof Error || error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "No se permitió usar el micrófono. Puedes habilitarlo en los permisos del navegador o elegir un archivo de audio.";
  if (name === "NotFoundError")
    return "No encontramos un micrófono. Conecta uno o elige un archivo de audio.";
  if (name === "NotReadableError" || name === "AbortError")
    return "No pudimos abrir el micrófono. Revisa que esté conectado y que otra aplicación no lo esté usando.";
  return "No se pudo grabar la bienvenida. Inténtalo de nuevo o elige un archivo de audio.";
}

export function useWelcomeRecorder() {
  const active = useRef<Session | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState<Sound>();
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      const session = active.current;
      active.current = undefined;
      if (session) release(session);
    },
    [],
  );

  function cancel() {
    const session = active.current;
    active.current = undefined;
    if (session) release(session);
    audio.stop();
    setPhase("idle");
    setElapsed(0);
    setDraft(undefined);
    setError("");
  }

  function stop(session = active.current) {
    if (
      !session ||
      active.current !== session ||
      !session.recorder ||
      session.stoppedAt !== undefined
    )
      return;
    setPhase("finishing");
    // The final dataavailable event must arrive before assembling the Blob.
    stopCapture(session);
  }

  async function start() {
    if (active.current) return;
    audio.stop();
    setError("");
    if (!window.isSecureContext) {
      setError(
        "Para grabar, abre la aplicación desde HTTPS o desde localhost en este equipo. También puedes elegir un archivo de audio.",
      );
      return;
    }
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Este navegador no permite grabar audio aquí. Prueba otro navegador o elige un archivo de audio.",
      );
      return;
    }
    const session: Session = { startedAt: 0, chunks: [], size: 0 };
    active.current = session;
    setDraft(undefined);
    setElapsed(0);
    setPhase("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      // Permission can be granted after cancellation or after the dialog closes.
      if (active.current !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = (session.recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      ));
      recorder.ondataavailable = (event) => {
        if (active.current !== session || !event.data.size) return;
        session.chunks.push(event.data);
        session.size += event.data.size;
        if (session.size > MAX_BYTES) {
          active.current = undefined;
          release(session);
          setPhase("idle");
          setError(
            "La grabación supera los 50 MB. Graba una bienvenida más corta.",
          );
        }
      };
      recorder.onerror = () => {
        if (active.current !== session) return;
        active.current = undefined;
        release(session);
        setPhase("idle");
        setError(
          "La grabación se interrumpió. Revisa el micrófono e inténtalo de nuevo.",
        );
      };
      recorder.onstop = () => {
        if (active.current !== session) return;
        const duration = Math.min(
          MAX_WELCOME_SECONDS,
          ((session.stoppedAt ?? performance.now()) - session.startedAt) / 1000,
        );
        // Keep the container's actual type, without codec parameters, for backups.
        const type = (
          recorder.mimeType ||
          session.chunks[0]?.type ||
          mimeType ||
          "audio/webm"
        ).split(";")[0];
        const audioBlob = new Blob(session.chunks, { type });
        active.current = undefined;
        release(session);
        setPhase("idle");
        setElapsed(0);
        if (!audioBlob.size || duration < 0.2) {
          setError(
            "La grabación quedó muy corta. Graba al menos un segundo e inténtalo de nuevo.",
          );
          return;
        }
        setDraft({
          id: id(),
          name: "Grabación de bienvenida",
          duration,
          sourceType: "uploaded",
          audioBlob,
          purpose: "welcome",
          createdAt: Date.now(),
        });
      };
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => stop(session);
      });
      recorder.start(250);
      session.startedAt = performance.now();
      setPhase("recording");
      session.timer = setInterval(() => {
        if (active.current !== session) return;
        const seconds = (performance.now() - session.startedAt) / 1000;
        setElapsed(Math.min(MAX_WELCOME_SECONDS, seconds));
        if (seconds >= MAX_WELCOME_SECONDS) stop(session);
      }, 250);
    } catch (error) {
      if (active.current !== session) return;
      active.current = undefined;
      release(session);
      setPhase("idle");
      setError(microphoneError(error));
    }
  }

  return {
    phase,
    elapsed,
    draft,
    error,
    busy: phase !== "idle",
    start,
    stop: () => stop(),
    cancel,
  };
}
