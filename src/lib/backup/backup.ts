import type { Snapshot, Sound, Stage } from "@/types/domain";
import { validateSetup, transitions, ranking } from "@/features/contests/rules";
import { games } from "@/features/tiebreakers/catalog";
import { myinstantsUrl } from "@/features/sounds/myinstants-service";
function blobData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () =>
      reject(new Error("No se pudo leer un audio del respaldo."));
    reader.readAsDataURL(blob);
  });
}
export async function exportBackup(data: Snapshot) {
  const sounds = await Promise.all(
    data.sounds.map(async ({ audioBlob, ...sound }) => ({
      ...sound,
      ...(audioBlob ? { audioData: await blobData(audioBlob) } : {}),
    })),
  );
  const blob = new Blob([JSON.stringify({ ...data, sounds })], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mimic-live-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function assert(
  condition: unknown,
  message = "El respaldo contiene datos incompletos o inconsistentes.",
): asserts condition {
  if (!condition) throw new Error(message);
}
const text = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 300;
const list = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(text) && new Set(v).size === v.length;
const time = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const index = (v: unknown, length: number) =>
  Number.isInteger(v) && Number(v) >= 0 && Number(v) < length;
export async function importBackup(file: File): Promise<Snapshot> {
  assert(
    file.size < 350 * 1024 * 1024,
    "El respaldo supera los 350 MB permitidos.",
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error(
      "No se pudo leer el respaldo. Elige un archivo JSON exportado desde esta aplicación.",
    );
  }
  const data = parsed as Snapshot & {
    sounds: (Sound & { audioData?: string })[];
  };
  assert(
    data && data.version === 1,
    "Este archivo no es un respaldo compatible de MIMIC LIVE!",
  );
  assert(
    Array.isArray(data.participants) &&
      Array.isArray(data.sounds) &&
      Array.isArray(data.contests),
  );
  assert(
    data.knownBundledSoundIds === undefined || list(data.knownBundledSoundIds),
  );
  assert(
    data.participants.length <= 500 &&
      data.sounds.length <= 1000 &&
      data.contests.length <= 1000,
  );
  for (const collection of [data.participants, data.sounds, data.contests])
    assert(list(collection.map((item) => item?.id)));
  for (const p of data.participants)
    assert(text(p.name) && /^#[\da-f]{6}$/i.test(p.color) && time(p.createdAt));
  for (const s of data.sounds) {
    delete s.audioBlob;
    assert(
      text(s.name) && time(s.duration) && s.duration > 0 && time(s.createdAt),
    );
    assert(s.category === undefined || typeof s.category === "string");
    if (s.external !== undefined) {
      const e = s.external;
      assert(
        e &&
          e.provider === "myinstants" &&
          text(e.id) &&
          /^[\w-]+$/.test(e.id) &&
          text(e.permissionReference) &&
          time(e.importedAt),
      );
      assert(myinstantsUrl(e.sourceUrl).endsWith(`/instant/${e.id}/`));
      assert(
        s.sourceType === "uploaded" && s.sourcePath === undefined,
        "El audio de Myinstants debe estar guardado dentro del respaldo.",
      );
    }
    assert(
      s.purpose === undefined ||
        ["sound", "welcome", "sfx"].includes(s.purpose),
    );
    if (s.sourceType === "uploaded" || s.sourceType === "shared") {
      if (s.sourceType === "shared")
        assert(
          typeof s.sourcePath === "string" &&
            /^\/api\/bank\/bank-[0-9a-f-]+\/audio$/.test(s.sourcePath),
        );
      assert(
        typeof s.audioData === "string" &&
          /^data:(audio\/[\w.+-]+|application\/octet-stream)?;base64,[A-Za-z\d+/=]+$/.test(
            s.audioData,
          ),
        "Uno de los audios del respaldo no es válido.",
      );
      const comma = s.audioData.indexOf(",");
      const binary = atob(s.audioData.slice(comma + 1));
      assert(binary.length <= 50 * 1024 * 1024);
      s.audioBlob = new Blob(
        [Uint8Array.from(binary, (ch) => ch.charCodeAt(0))],
        { type: s.audioData.slice(5, s.audioData.indexOf(";")) || "audio/wav" },
      );
      delete s.audioData;
    } else
      assert(
        s.sourceType === "bundled" &&
          typeof s.sourcePath === "string" &&
          /^\/audio\/(sounds|welcome|sfx)\/[\w.-]+\.(wav|mp3|ogg|m4a)$/.test(
            s.sourcePath,
          ),
      );
  }
  for (const p of data.participants)
    assert(
      !p.welcomeAudioId || data.sounds.some((s) => s.id === p.welcomeAudioId),
    );
  const prefs = data.preferences;
  assert(
    prefs &&
      ["master", "sound", "welcome", "sfx"].every((k) => {
        const n = prefs[k as "master"];
        return typeof n === "number" && n >= 0 && n <= 1;
      }) &&
      ["muted", "muteEffects", "motion"].every(
        (k) => typeof prefs[k as "muted"] === "boolean",
      ),
  );
  for (const c of data.contests) {
    assert(
      list(c.participantIds) &&
        c.participantIds.length >= 2 &&
        Array.isArray(c.rounds) &&
        c.rounds.length > 0 &&
        c.rounds.length <= 100 &&
        typeof c.allowRepeat === "boolean" &&
        Array.isArray(c.tieBreakResults),
    );
    assert(
      ["draft", "in_progress", "completed"].includes(c.status) &&
        Object.hasOwn(transitions, c.stage) &&
        index(c.currentRoundIndex, c.rounds.length) &&
        index(c.introductionIndex, c.participantIds.length) &&
        time(c.createdAt),
    );
    assert(list(c.rounds.map((r) => r?.id)));
    for (const [i, r] of c.rounds.entries()) {
      assert(
        r.roundNumber === i + 1 &&
          list(r.participantIds) &&
          list(r.participantOrder) &&
          list(r.completedParticipantIds) &&
          r.completedParticipantIds.every((p) =>
            r.participantIds.includes(p),
          ) &&
          index(r.currentParticipantIndex, r.participantOrder.length),
      );
      assert(["pending", "in_progress", "completed"].includes(r.status));
      assert(
        r.status === "completed"
          ? r.participantIds.includes(r.winnerId!)
          : !r.winnerId,
      );
      assert(
        i < c.currentRoundIndex
          ? r.status === "completed"
          : i > c.currentRoundIndex
            ? r.status === "pending"
            : true,
      );
    }
    validateSetup(c, data);
    const round = c.rounds[c.currentRoundIndex];
    const stages: Stage[] = [
      "SoundPlayback",
      "ParticipantTurn",
      "AudienceVoting",
      "RoundTieBreak",
    ];
    assert(
      c.status !== "draft" ||
        (c.stage === "ContestSetup" &&
          c.rounds.every((r) => r.status === "pending")),
    );
    assert(
      c.status !== "in_progress" ||
        (c.stage !== "ContestSetup" && c.stage !== "ContestResults"),
    );
    assert(!stages.includes(c.stage) || round.status === "in_progress");
    assert(c.stage !== "RoundCelebration" || round.status === "completed");
    assert(
      !["ParticipantIntroduction", "RoundIntroduction"].includes(c.stage) ||
        round.status === "pending",
    );
    const ties = [
      ...c.tieBreakResults,
      ...(c.pendingTieBreak ? [c.pendingTieBreak] : []),
      ...c.rounds.flatMap((r) => (r.tieBreakResult ? [r.tieBreakResult] : [])),
    ];
    for (const t of ties) {
      assert(
        text(t.id) &&
          ["round", "contest"].includes(t.context) &&
          list(t.participantIds) &&
          t.participantIds.length >= 2 &&
          t.participantIds.every((p) => c.participantIds.includes(p)) &&
          games.some((g) => g.name === t.suggestedGame),
      );
      if (t.winnerId)
        assert(t.participantIds.includes(t.winnerId) && time(t.resolvedAt));
    }
    if (c.stage === "RoundTieBreak" || c.stage === "FinalTieBreak") {
      assert(
        c.pendingTieBreak &&
          !c.pendingTieBreak.winnerId &&
          c.pendingTieBreak.context ===
            (c.stage === "RoundTieBreak" ? "round" : "contest"),
      );
      if (c.stage === "RoundTieBreak")
        assert(
          c.pendingTieBreak.participantIds.every((p) =>
            round.participantIds.includes(p),
          ),
        );
    }
    if (c.stage === "ContestResults" || c.stage === "FinalTieBreak")
      assert(c.rounds.every((r) => r.status === "completed"));
    if (c.stage === "FinalTieBreak") {
      const rows = ranking(c);
      assert(
        JSON.stringify([...c.pendingTieBreak!.participantIds].sort()) ===
          JSON.stringify(
            rows
              .filter((r) => r.points === rows[0].points)
              .map((r) => r.participantId)
              .sort(),
          ),
      );
    }
    if (c.status === "completed") {
      const rows = ranking(c);
      assert(
        c.stage === "ContestResults" &&
          c.participantIds.includes(c.winnerId!) &&
          rows.find((r) => r.participantId === c.winnerId)?.points ===
            rows[0].points &&
          time(c.completedAt),
      );
    }
  }
  assert(data.contests.filter((c) => c.status === "in_progress").length <= 1);
  assert(
    !data.activeContestId ||
      data.contests.some((c) => c.id === data.activeContestId),
  );
  return data;
}
