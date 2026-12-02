import type { Contest, Snapshot, Stage, TieBreak } from "@/types/domain";
import { suggestGame } from "@/features/tiebreakers/catalog";
export const id = () => crypto.randomUUID();
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export const transitions: Record<Stage, Stage[]> = {
  ContestSetup: ["ParticipantIntroduction"],
  ParticipantIntroduction: ["RoundIntroduction"],
  RoundIntroduction: ["SoundPlayback"],
  SoundPlayback: ["ParticipantTurn"],
  ParticipantTurn: ["AudienceVoting"],
  AudienceVoting: ["RoundTieBreak", "RoundCelebration"],
  RoundTieBreak: ["RoundCelebration"],
  RoundCelebration: ["RoundIntroduction", "FinalTieBreak", "ContestResults"],
  FinalTieBreak: ["ContestResults"],
  ContestResults: [],
};
export function transition(c: Contest, to: Stage) {
  if (!transitions[c.stage].includes(to))
    throw new Error("Esta acción no está disponible en esta etapa.");
  c.stage = to;
}
export function ranking(c: Contest) {
  return c.participantIds
    .map((participantId) => ({
      participantId,
      points: c.rounds.filter(
        (r) => r.status === "completed" && r.winnerId === participantId,
      ).length,
    }))
    .sort((a, b) => b.points - a.points);
}
export function validateSetup(c: Contest, data: Snapshot) {
  if (!c.name.trim()) throw new Error("Escribe un nombre para el concurso.");
  if (
    c.participantIds.length < 2 ||
    new Set(c.participantIds).size !== c.participantIds.length
  )
    throw new Error("Selecciona al menos dos participantes diferentes.");
  if (c.participantIds.some((p) => !data.participants.some((x) => x.id === p)))
    throw new Error("No se encontró a uno de los participantes.");
  if (!c.rounds.length) throw new Error("Agrega al menos una ronda.");
  if (
    !c.allowRepeat &&
    new Set(c.rounds.map((r) => r.soundId)).size !== c.rounds.length
  )
    throw new Error(
      "Hay sonidos repetidos. Cámbialos o autoriza su repetición.",
    );
  for (const r of c.rounds) {
    if (
      !data.sounds.some(
        (s) =>
          s.id === r.soundId && s.purpose !== "welcome" && s.purpose !== "sfx",
      )
    )
      throw new Error("Selecciona un sonido disponible para cada ronda.");
    if (
      !r.participantIds.length ||
      r.participantIds.some((p) => !c.participantIds.includes(p)) ||
      new Set(r.participantIds).size !== r.participantIds.length
    )
      throw new Error("Revisa los participantes de las rondas.");
    if (
      r.participantOrder.length !== r.participantIds.length ||
      new Set(r.participantOrder).size !== r.participantIds.length ||
      r.participantOrder.some((p) => !r.participantIds.includes(p))
    )
      throw new Error("Revisa el orden de los turnos.");
  }
}
export function makeContest(
  name: string,
  participantIds: string[],
  soundIds: string[],
  allowRepeat = false,
): Contest {
  return {
    id: id(),
    name: name.trim(),
    participantIds,
    rounds: soundIds.map((soundId, i) => ({
      id: id(),
      roundNumber: i + 1,
      soundId,
      participantIds: [...participantIds],
      participantOrder: [...participantIds],
      completedParticipantIds: [],
      currentParticipantIndex: 0,
      status: "pending",
    })),
    status: "draft",
    currentRoundIndex: 0,
    tieBreakResults: [],
    createdAt: Date.now(),
    stage: "ContestSetup",
    introductionIndex: 0,
    allowRepeat,
  };
}
export function startContest(c: Contest, data: Snapshot) {
  if (c.status !== "draft") throw new Error("El concurso ya comenzó.");
  if (data.contests.some((x) => x.id !== c.id && x.status === "in_progress"))
    throw new Error("Termina el concurso en curso antes de empezar otro.");
  validateSetup(c, data);
  transition(c, "ParticipantIntroduction");
  c.status = "in_progress";
  c.startedAt = Date.now();
  data.activeContestId = c.id;
}
export function beginRound(c: Contest) {
  transition(c, "SoundPlayback");
  c.rounds[c.currentRoundIndex].status = "in_progress";
}
export function moveTurn(c: Contest, direction: number) {
  if (c.stage !== "ParticipantTurn") return;
  const r = c.rounds[c.currentRoundIndex];
  if (direction > 0)
    r.completedParticipantIds = [
      ...new Set([
        ...r.completedParticipantIds,
        r.participantOrder[r.currentParticipantIndex],
      ]),
    ];
  r.currentParticipantIndex = Math.max(
    0,
    Math.min(
      r.participantOrder.length - 1,
      r.currentParticipantIndex + direction,
    ),
  );
}
export function openVoting(c: Contest) {
  transition(c, "AudienceVoting");
  c.rounds[c.currentRoundIndex].completedParticipantIds = [
    ...c.rounds[c.currentRoundIndex].participantIds,
  ];
}
export function openTie(c: Contest, participantIds: string[]) {
  if (
    participantIds.length < 2 ||
    new Set(participantIds).size !== participantIds.length
  )
    throw new Error("Selecciona al menos dos personas para el desempate.");
  const eligible = c.rounds[c.currentRoundIndex].participantIds;
  if (participantIds.some((p) => !eligible.includes(p)))
    throw new Error("Selecciona participantes de esta ronda.");
  transition(c, "RoundTieBreak");
  c.pendingTieBreak = {
    id: id(),
    context: "round",
    participantIds,
    suggestedGame: suggestGame(participantIds.length),
  };
}
function resolveTie(t: TieBreak, winnerId: string) {
  if (!t.participantIds.includes(winnerId))
    throw new Error("Elige a una persona del desempate.");
  t.winnerId = winnerId;
  t.resolvedAt = Date.now();
}
export function awardRound(c: Contest, winnerId: string) {
  const r = c.rounds[c.currentRoundIndex];
  if (r.status === "completed")
    throw new Error("Esta ronda ya tiene un resultado.");
  if (r.status !== "in_progress" || c.status !== "in_progress")
    throw new Error("Primero comienza la ronda y realiza las imitaciones.");
  if (!r.participantIds.includes(winnerId))
    throw new Error("Elige a una persona de esta ronda.");
  if (c.stage === "RoundTieBreak") {
    if (!c.pendingTieBreak) throw new Error("No hay desempate pendiente.");
    resolveTie(c.pendingTieBreak, winnerId);
    r.tieBreakResult = c.pendingTieBreak;
    c.tieBreakResults.push(c.pendingTieBreak);
    c.pendingTieBreak = undefined;
  }
  transition(c, "RoundCelebration");
  r.winnerId = winnerId;
  r.status = "completed";
  r.completedParticipantIds = [...r.participantIds];
}
export function nextRound(c: Contest) {
  if (
    c.stage !== "RoundCelebration" ||
    c.rounds[c.currentRoundIndex].status !== "completed"
  )
    throw new Error("Primero registra el resultado de la ronda.");
  if (c.currentRoundIndex < c.rounds.length - 1) {
    transition(c, "RoundIntroduction");
    c.currentRoundIndex++;
    return;
  }
  if (
    c.rounds.some(
      (r) =>
        r.status !== "completed" ||
        !r.winnerId ||
        !r.participantIds.includes(r.winnerId),
    )
  )
    throw new Error("Todavía hay rondas pendientes.");
  const rows = ranking(c);
  const leaders = rows
    .filter((r) => r.points === rows[0].points)
    .map((r) => r.participantId);
  if (leaders.length > 1) {
    transition(c, "FinalTieBreak");
    c.pendingTieBreak = {
      id: id(),
      context: "contest",
      participantIds: leaders,
      suggestedGame: suggestGame(leaders.length),
    };
  } else {
    transition(c, "ContestResults");
    c.winnerId = leaders[0];
    c.status = "completed";
    c.completedAt = Date.now();
  }
}
export function finishTie(c: Contest, winnerId: string) {
  if (
    c.stage !== "FinalTieBreak" ||
    !c.pendingTieBreak ||
    c.rounds.some((r) => r.status !== "completed")
  )
    throw new Error("Primero completa todas las rondas.");
  resolveTie(c.pendingTieBreak, winnerId);
  transition(c, "ContestResults");
  c.tieBreakResults.push(c.pendingTieBreak);
  c.pendingTieBreak = undefined;
  c.winnerId = winnerId;
  c.status = "completed";
  c.completedAt = Date.now();
}
export function participantUsed(data: Snapshot, participantId: string) {
  return data.contests.some((c) => c.participantIds.includes(participantId));
}
export function soundUsed(data: Snapshot, soundId: string) {
  return (
    data.contests.some((c) => c.rounds.some((r) => r.soundId === soundId)) ||
    data.participants.some((p) => p.welcomeAudioId === soundId)
  );
}
