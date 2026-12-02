import { create } from "zustand";
import type { Sound, Preferences } from "@/types/domain";
export const useAudio = create<{
  playing: boolean;
  currentId?: string;
  progress: number;
  duration: number;
  error: string;
}>(() => ({ playing: false, progress: 0, duration: 0, error: "" }));
class AudioController {
  private audio?: HTMLAudioElement;
  private url?: string;
  private sound?: Sound;
  private kind: "sound" | "welcome" | "sfx" = "sound";
  private prefs?: Preferences;
  private generation = 0;
  configure(prefs: Preferences) {
    this.prefs = prefs;
    if (this.audio)
      this.audio.volume =
        prefs.muted || (this.kind === "sfx" && prefs.muteEffects)
          ? 0
          : prefs.master * prefs[this.kind];
  }
  stop() {
    this.generation++;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.audio = undefined;
    }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = undefined;
    this.sound = undefined;
    useAudio.setState({
      playing: false,
      currentId: undefined,
      progress: 0,
      duration: 0,
    });
  }
  pause() {
    this.audio?.pause();
    useAudio.setState({ playing: false });
  }
  async play(
    sound: Sound,
    kind: "sound" | "welcome" | "sfx" = "sound",
    restart = false,
  ) {
    if (kind === "sfx" && this.prefs?.muteEffects) return;
    if (this.sound?.id !== sound.id || restart || !this.audio) {
      this.stop();
      this.sound = sound;
      this.kind = kind;
      const source = sound.audioBlob
        ? (this.url = URL.createObjectURL(sound.audioBlob))
        : sound.sourcePath;
      if (!source) {
        useAudio.setState({
          error: "Este sonido no tiene un archivo. Carga uno desde Sonidos.",
        });
        return;
      }
      const audio = (this.audio = new Audio());
      // Set CORS mode before src so mobile browsers can use precached media.
      audio.crossOrigin = "anonymous";
      audio.preload = "auto";
      audio.onloadedmetadata = () => {
        if (this.audio === audio)
          useAudio.setState({
            duration: Number.isFinite(audio.duration)
              ? audio.duration
              : sound.duration,
          });
      };
      audio.ontimeupdate = () => {
        if (this.audio === audio)
          useAudio.setState({ progress: audio.currentTime });
      };
      audio.onended = () => {
        if (this.audio === audio) useAudio.setState({ playing: false });
      };
      audio.onerror = () => {
        if (this.audio === audio)
          useAudio.setState({
            playing: false,
            error:
              kind === "sfx"
                ? ""
                : "No se pudo reproducir el archivo. Revisa su formato o reemplázalo.",
          });
      };
      useAudio.setState({
        currentId: sound.id,
        duration: sound.duration,
        progress: 0,
        error: "",
      });
      audio.src = source;
    }
    const generation = this.generation;
    if (this.prefs) this.configure(this.prefs);
    try {
      if (this.audio!.ended) this.audio!.currentTime = 0;
      await this.audio!.play();
      if (this.generation === generation)
        useAudio.setState({ playing: true, error: "" });
    } catch (e) {
      if (this.generation === generation && kind !== "sfx")
        useAudio.setState({
          playing: false,
          error:
            e instanceof Error && e.name === "NotAllowedError"
              ? "Pulsa Reproducir para habilitar el audio."
              : "Este navegador no pudo reproducir el audio. Prueba MP3 o WAV.",
        });
    }
  }
  toggle(sound: Sound, kind: "sound" | "welcome" | "sfx" = "sound") {
    if (useAudio.getState().playing && this.sound?.id === sound.id)
      this.pause();
    else void this.play(sound, kind);
  }
  seek(time: number) {
    if (this.audio && Number.isFinite(this.audio.duration)) {
      this.audio.currentTime = Math.min(time, this.audio.duration);
      useAudio.setState({ progress: this.audio.currentTime });
    }
  }
}
export const audio = new AudioController();
export function readAudioFile(
  file: File,
): Promise<{ duration: number; audioBlob: Blob }> {
  return new Promise((resolve, reject) => {
    if (!/\.(mp3|wav|ogg|m4a)$/i.test(file.name)) {
      reject(new Error("Elige un archivo MP3, WAV, OGG o M4A."));
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      reject(new Error("Cada audio puede ocupar hasta 50 MB."));
      return;
    }
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    const finish = () => {
      clearTimeout(timer);
      probe.removeAttribute("src");
      probe.load();
      URL.revokeObjectURL(url);
    };
    const timer = setTimeout(() => {
      finish();
      reject(
        new Error(
          "No se pudo leer la duración del audio. Prueba otro archivo.",
        ),
      );
    }, 12000);
    probe.onloadedmetadata = () => {
      const duration = probe.duration;
      finish();
      if (!Number.isFinite(duration) || duration <= 0)
        reject(new Error("El archivo no contiene una duración válida."));
      else resolve({ duration, audioBlob: file });
    };
    probe.onerror = () => {
      finish();
      reject(
        new Error(
          `No se puede leer ${file.name}. Prueba otro formato compatible con tu navegador.`,
        ),
      );
    };
    probe.src = url;
  });
}
