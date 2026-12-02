import { test } from "node:test";
import assert from "node:assert/strict";
import {
  awardRound,
  beginRound,
  finishTie,
  makeContest,
  moveTurn,
  nextRound,
  openTie,
  openVoting,
  participantUsed,
  ranking,
  soundUsed,
  startContest,
  transition,
  validateSetup,
} from "../src/features/contests/rules";
import { importBackup } from "../src/lib/backup/backup";
import { games, suggestGame } from "../src/features/tiebreakers/catalog";
import type { Snapshot, Contest } from "../src/types/domain";
import { syncBundled } from "../src/lib/storage/db";
test("un respaldo que no se puede leer explica cómo corregirlo", async () => {
  await assert.rejects(
    importBackup(new File(["esto no es JSON"], "bad.json")),
    /Elige un archivo JSON/,
  );
});
function fixture(rounds = 2) {
  const data: Snapshot = {
    version: 1,
    participants: ["a", "b", "c"].map((id) => ({
      id,
      name: id,
      color: "#ff7448",
      createdAt: 0,
    })),
    sounds: ["one", "two", "three"].map((id) => ({
      id,
      name: id,
      duration: 2,
      sourceType: "bundled",
      sourcePath: `/audio/sounds/${id}.wav`,
      createdAt: 0,
    })),
    contests: [],
    preferences: {
      master: 0.8,
      sound: 1,
      welcome: 1,
      sfx: 0.6,
      muteEffects: false,
      muted: false,
      motion: true,
    },
  };
  const c = makeContest(
    "El show",
    ["a", "b", "c"],
    data.sounds.slice(0, rounds).map((s) => s.id),
  );
  data.contests.push(c);
  return { data, c };
}
function voting(c: Contest) {
  if (c.stage === "ParticipantIntroduction") transition(c, "RoundIntroduction");
  beginRound(c);
  transition(c, "ParticipantTurn");
  openVoting(c);
}
test("la configuración requiere 2 personas, rondas, sonidos y orden válidos", () => {
  const { c, data } = fixture();
  validateSetup(c, data);
  c.participantIds = ["a"];
  assert.throws(() => validateSetup(c, data), /dos/);
  c.participantIds = ["a", "b", "c"];
  c.rounds[0].participantOrder = ["a", "a", "b"];
  assert.throws(() => validateSetup(c, data), /orden/);
});
test("una ronda vacía y un sonido desconocido se rechazan", () => {
  const { c, data } = fixture();
  c.rounds[0].participantIds = [];
  assert.throws(() => validateSetup(c, data), /participantes/);
  c.rounds[0].participantIds = ["a", "b", "c"];
  c.rounds[0].soundId = "missing";
  assert.throws(() => validateSetup(c, data), /sonido/);
});
test("los sonidos repetidos necesitan autorización explícita", () => {
  const { c, data } = fixture();
  c.rounds[1].soundId = c.rounds[0].soundId;
  assert.throws(() => validateSetup(c, data), /repetidos/);
  c.allowRepeat = true;
  validateSetup(c, data);
});
test("solo puede haber un concurso en progreso y no puede iniciarse dos veces", () => {
  const { c, data } = fixture();
  startContest(c, data);
  assert.throws(() => startContest(c, data), /comenzó/);
  const second = makeContest("Otro", ["a", "b"], ["one"]);
  data.contests.push(second);
  assert.throws(() => startContest(second, data), /curso/);
});
test("las transiciones inválidas no cambian el estado", () => {
  const { c } = fixture();
  assert.throws(() => transition(c, "ContestResults"));
  assert.equal(c.stage, "ContestSetup");
  assert.throws(() => nextRound(c), /resultado/);
});
test("corregir turnos no otorga puntos ni duplica participantes completados", () => {
  const { c, data } = fixture();
  startContest(c, data);
  transition(c, "RoundIntroduction");
  beginRound(c);
  transition(c, "ParticipantTurn");
  moveTurn(c, 1);
  moveTurn(c, -1);
  moveTurn(c, 1);
  assert.deepEqual(c.rounds[0].completedParticipantIds, ["a"]);
  assert.equal(c.rounds[0].currentParticipantIndex, 1);
  assert.ok(ranking(c).every((r) => r.points === 0));
});
test("ganar una ronda suma exactamente un punto y rechaza registros duplicados", () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  awardRound(c, "a");
  assert.equal(ranking(c)[0].points, 1);
  assert.throws(() => awardRound(c, "b"), /resultado/);
  assert.equal(ranking(c)[0].points, 1);
  assert.equal(c.currentRoundIndex, 0);
  nextRound(c);
  assert.equal(c.currentRoundIndex, 1);
});
test("el desempate de ronda admite solo participantes de la ronda", () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  assert.throws(() => openTie(c, ["a"]), /dos/);
  assert.throws(() => openTie(c, ["a", "missing"]), /ronda/);
  openTie(c, ["a", "b"]);
  assert.throws(() => awardRound(c, "c"), /desempate/);
  awardRound(c, "b");
  assert.equal(c.rounds[0].tieBreakResult?.winnerId, "b");
  assert.equal(ranking(c)[0].points, 1);
});
test("el desempate final elige campeón sin cambiar las puntuaciones", () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  awardRound(c, "a");
  nextRound(c);
  voting(c);
  awardRound(c, "b");
  nextRound(c);
  assert.equal(c.stage, "FinalTieBreak");
  assert.deepEqual(c.pendingTieBreak?.participantIds.sort(), ["a", "b"]);
  const before = ranking(c);
  assert.throws(() => finishTie(c, "c"), /desempate/);
  finishTie(c, "b");
  assert.equal(c.status, "completed");
  assert.equal(c.winnerId, "b");
  assert.deepEqual(ranking(c), before);
});
test("un campeón sin empate se determina a partir de todas las rondas", () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  awardRound(c, "a");
  nextRound(c);
  voting(c);
  awardRound(c, "a");
  nextRound(c);
  assert.equal(c.stage, "ContestResults");
  assert.equal(c.winnerId, "a");
  assert.equal(ranking(c)[0].points, 2);
});
test("no permite terminar mientras exista una ronda pendiente", () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  awardRound(c, "a");
  c.currentRoundIndex = 1;
  assert.throws(() => nextRound(c), /resultado/);
  c.rounds[1].status = "completed";
  assert.throws(() => nextRound(c), /pendientes/);
});
test("una ronda admite un subconjunto del concurso y conserva referencias históricas", () => {
  const { c, data } = fixture(1);
  c.rounds[0].participantIds = ["b"];
  c.rounds[0].participantOrder = ["b"];
  validateSetup(c, data);
  startContest(c, data);
  voting(c);
  assert.throws(() => awardRound(c, "a"), /ronda/);
  awardRound(c, "b");
  nextRound(c);
  assert.ok(participantUsed(data, "b"));
  assert.ok(soundUsed(data, "one"));
  assert.ok(!soundUsed(data, "three"));
});
test("las sugerencias respetan el número de participantes y evitan repetir la sugerencia", () => {
  for (let i = 0; i < 50; i++) {
    const name = suggestGame(4, "Duelo de baile");
    assert.notEqual(name, "Duelo de baile");
    assert.ok(games.find((g) => g.name === name)!.max >= 4);
  }
});
test("los nuevos sonidos del manifiesto se incorporan sin recuperar los eliminados", () => {
  const { data } = fixture();
  data.knownBundledSoundIds = ["one", "two", "three"];
  const manifest = [
    ...data.sounds,
    { ...data.sounds[0], id: "new", name: "Nuevo" },
  ];
  data.sounds = data.sounds.filter((s) => s.id !== "two");
  assert.equal(syncBundled(data, manifest), true);
  assert.ok(data.sounds.some((s) => s.id === "new"));
  assert.ok(!data.sounds.some((s) => s.id === "two"));
  assert.equal(syncBundled(data, manifest), false);
});
test("el respaldo acepta una partida en curso y rechaza resultados incoherentes", async () => {
  const { c, data } = fixture();
  startContest(c, data);
  voting(c);
  const restored = await importBackup(
    new File([JSON.stringify(data)], "backup.json"),
  );
  assert.equal(restored.contests[0].stage, "AudienceVoting");
  c.rounds[0].winnerId = "missing";
  await assert.rejects(
    importBackup(new File([JSON.stringify(data)], "bad.json")),
  );
});
test("el respaldo incluye los bytes del audio y rechaza rutas externas", async () => {
  const { data } = fixture();
  const raw = {
    ...data,
    sounds: [
      ...data.sounds,
      {
        id: "uploaded",
        name: "Mi audio",
        duration: 1,
        sourceType: "uploaded",
        createdAt: 0,
        audioData: "data:audio/wav;base64,AQIDBA==",
      },
    ],
  };
  const parsed = await importBackup(
    new File([JSON.stringify(raw)], "audio.json"),
  );
  assert.deepEqual(
    new Uint8Array(await parsed.sounds.at(-1)!.audioBlob!.arrayBuffer()),
    new Uint8Array([1, 2, 3, 4]),
  );
  raw.sounds[0] = {
    ...raw.sounds[0],
    sourcePath: "https://example.com/audio.wav",
  } as (typeof raw.sounds)[0];
  await assert.rejects(
    importBackup(new File([JSON.stringify(raw)], "remote.json")),
  );
});
test("el respaldo conserva copias del banco sin depender del servidor", async () => {
  const { data } = fixture();
  const sound = {
    id: "bank-11111111-1111-1111-1111-111111111111",
    name: "Compartido",
    duration: 2,
    sourceType: "shared",
    purpose: "sound",
    sourcePath: "/api/bank/bank-11111111-1111-1111-1111-111111111111/audio",
    createdAt: 0,
    audioData: "data:audio/wav;base64,AQIDBA==",
  };
  const restored = await importBackup(
    new File(
      [JSON.stringify({ ...data, sounds: [...data.sounds, sound] })],
      "bank.json",
    ),
  );
  assert.equal(restored.sounds.at(-1)?.sourceType, "shared");
  assert.equal(restored.sounds.at(-1)?.audioBlob?.size, 4);
  sound.sourcePath = "https://otro-sitio.example/archivo.wav";
  await assert.rejects(
    importBackup(
      new File(
        [JSON.stringify({ ...data, sounds: [...data.sounds, sound] })],
        "bad.json",
      ),
    ),
  );
});
