import type { Sound } from "@/types/domain";
// Registra aquí cada archivo. El navegador no enumera las carpetas públicas.
export const bundledSounds: Sound[] = [
  {
    id: "sound-robot",
    name: "Robot con hipo",
    category: "Máquinas",
    duration: 2.4,
    sourcePath: "/audio/sounds/robot.wav",
  },
  {
    id: "sound-space",
    name: "Nave a la fuga",
    category: "Máquinas",
    duration: 2.4,
    sourcePath: "/audio/sounds/space.wav",
  },
  {
    id: "sound-bird",
    name: "Pájaro dramático",
    category: "Animales",
    duration: 2.4,
    sourcePath: "/audio/sounds/bird.wav",
  },
  {
    id: "sound-bubble",
    name: "Burbuja rebelde",
    category: "Disparates",
    duration: 2.4,
    sourcePath: "/audio/sounds/bubble.wav",
  },
  {
    id: "sound-alarm",
    name: "Alarma de lunes",
    category: "Disparates",
    duration: 2.4,
    sourcePath: "/audio/sounds/alarm.wav",
  },
].map(
  (s) =>
    ({ ...s, sourceType: "bundled", purpose: "sound", createdAt: 0 }) as Sound,
);
export const victorySound: Sound = {
  id: "sfx-victory",
  name: "Victoria",
  sourceType: "bundled",
  sourcePath: "/audio/sfx/victory.wav",
  duration: 1.2,
  purpose: "sfx",
  createdAt: 0,
};
export const championSound: Sound = {
  id: "sfx-champion",
  name: "La gran corona",
  sourceType: "bundled",
  sourcePath: "/audio/sfx/champion.wav",
  duration: 2.8,
  purpose: "sfx",
  createdAt: 0,
};
