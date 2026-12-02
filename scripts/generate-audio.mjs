import { mkdir, writeFile } from "node:fs/promises";
const rate = 22050;
async function wav(path, duration, sample) {
  const count = Math.floor(rate * duration);
  const out = Buffer.alloc(44 + count * 2);
  out.write("RIFF");
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const fade = Math.min(1, t * 30, (duration - t) * 30);
    out.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, sample(t))) * 16000 * fade),
      44 + i * 2,
    );
  }
  await writeFile(path, out);
}
for (const folder of ["sounds", "welcome", "sfx"])
  await mkdir(`public/audio/${folder}`, { recursive: true });
const tone = (f, t) => Math.sin(2 * Math.PI * f * t);
await wav(
  "public/audio/sounds/robot.wav",
  2.4,
  (t) =>
    tone(160 + (Math.floor(t * 5) % 4) * 80, t) *
    (Math.sin(t * 25) > 0 ? 0.5 : 0.08),
);
await wav(
  "public/audio/sounds/space.wav",
  2.4,
  (t) =>
    Math.sin(2 * Math.PI * (700 * t - 105 * t * t)) *
    0.5 *
    (0.7 + 0.3 * Math.sin(t * 45)),
);
await wav(
  "public/audio/sounds/bird.wav",
  2.4,
  (t) =>
    tone(1100 + 350 * Math.sin(t * 25), t) *
    Math.max(0, Math.sin(t * 11)) *
    0.45,
);
await wav("public/audio/sounds/bubble.wav", 2.4, (t) => {
  const x = t % 0.4;
  return tone(180 + 800 * Math.exp(-x * 22), x) * Math.exp(-x * 13) * 0.7;
});
await wav(
  "public/audio/sounds/alarm.wav",
  2.4,
  (t) => tone(Math.sin(t * 8) > 0 ? 440 : 660, t) * 0.4,
);
await wav("public/audio/sfx/victory.wav", 1.2, (t) => {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  return (
    (tone(notes[Math.min(3, Math.floor(t * 4))], t) +
      0.3 * tone(notes[Math.min(3, Math.floor(t * 4))] * 2, t)) *
    0.4
  );
});
await wav("public/audio/sfx/champion.wav", 2.8, (t) => {
  const notes = [392, 523.25, 659.25, 783.99, 1046.5];
  const note = notes[Math.min(4, Math.floor(t * 4))];
  const flourish = t < 1.2 ? 0.6 + 0.4 * Math.sin(t * 50) ** 2 : 1;
  return (
    (tone(note, t) + 0.3 * tone(note * 1.25, t) + 0.25 * tone(note * 1.5, t)) *
    0.32 *
    flourish
  );
});
console.log("Cinco retos y dos celebraciones generados localmente.");
