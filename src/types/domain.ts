export type Stage =
  | "ContestSetup"
  | "ParticipantIntroduction"
  | "RoundIntroduction"
  | "SoundPlayback"
  | "ParticipantTurn"
  | "AudienceVoting"
  | "RoundTieBreak"
  | "RoundCelebration"
  | "FinalTieBreak"
  | "ContestResults";
export interface Participant {
  id: string;
  name: string;
  welcomeAudioId?: string;
  color: string;
  avatar?: string;
  createdAt: number;
}
export interface Sound {
  id: string;
  name: string;
  category?: string;
  duration: number;
  sourceType: "bundled" | "uploaded" | "shared";
  sourcePath?: string;
  audioBlob?: Blob;
  external?: {
    provider: "myinstants";
    id: string;
    sourceUrl: string;
    permissionReference: string;
    importedAt: number;
  };
  purpose?: "sound" | "welcome" | "sfx";
  createdAt: number;
}
export interface TieBreak {
  id: string;
  context: "round" | "contest";
  participantIds: string[];
  suggestedGame: string;
  winnerId?: string;
  resolvedAt?: number;
}
export interface Round {
  id: string;
  roundNumber: number;
  soundId: string;
  participantIds: string[];
  participantOrder: string[];
  completedParticipantIds: string[];
  currentParticipantIndex: number;
  winnerId?: string;
  tieBreakResult?: TieBreak;
  status: "pending" | "in_progress" | "completed";
}
export interface Contest {
  id: string;
  name: string;
  participantIds: string[];
  rounds: Round[];
  status: "draft" | "in_progress" | "completed";
  currentRoundIndex: number;
  winnerId?: string;
  tieBreakResults: TieBreak[];
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  stage: Stage;
  introductionIndex: number;
  allowRepeat: boolean;
  pendingTieBreak?: TieBreak;
}
export interface Preferences {
  master: number;
  sound: number;
  welcome: number;
  sfx: number;
  muteEffects: boolean;
  muted: boolean;
  motion: boolean;
}
export interface Snapshot {
  version: 1;
  knownBundledSoundIds?: string[];
  participants: Participant[];
  sounds: Sound[];
  contests: Contest[];
  preferences: Preferences;
  activeContestId?: string;
}
