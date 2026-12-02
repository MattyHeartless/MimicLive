import Dexie, { type Table } from "dexie";
import type { Snapshot, Sound } from "@/types/domain";
import { bundledSounds } from "@/config/sounds";
import { COLORS } from "@/config/app";
import { makeContest } from "@/features/contests/rules";
class LocalDatabase extends Dexie {
  snapshots!: Table<Snapshot & { key: string }, string>;
  constructor() {
    super("mimic-live");
    this.version(1).stores({ snapshots: "&key" });
  }
}
export const db = new LocalDatabase();
export function seed(): Snapshot {
  const participants = [
    "La Chispa",
    "Don Croac",
    "La Ruidosa",
    "Capitán Eco",
  ].map((name, i) => ({
    id: `demo-${i}`,
    name,
    color: COLORS[i],
    createdAt: Date.now(),
  }));
  return {
    version: 1,
    knownBundledSoundIds: bundledSounds.map((s) => s.id),
    participants,
    sounds: bundledSounds,
    contests: [
      makeContest(
        "La primera gran imitadera",
        participants.map((p) => p.id),
        bundledSounds.map((s) => s.id),
      ),
    ],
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
}
export async function save(data: Snapshot) {
  await db.snapshots.put({ ...data, key: "main" });
}
export async function restore() {
  const stored = await db.snapshots.get("main");
  if (stored) {
    const { key: _key, ...data } = stored;
    void _key;
    if (syncBundled(data)) await save(data);
    return data;
  }
  const data = seed();
  await save(data);
  return data;
}
// New manifest entries appear after an update; intentionally deleted entries stay deleted.
export function syncBundled(data: Snapshot, manifest: Sound[] = bundledSounds) {
  const known = new Set(data.knownBundledSoundIds ?? manifest.map((s) => s.id));
  const fresh = manifest.filter(
    (s) =>
      !known.has(s.id) && !data.sounds.some((existing) => existing.id === s.id),
  );
  const changed = fresh.length > 0 || !data.knownBundledSoundIds;
  data.sounds.push(...fresh);
  data.knownBundledSoundIds = [
    ...new Set([...known, ...manifest.map((s) => s.id)]),
  ];
  return changed;
}
export function storageError(e: unknown) {
  return e instanceof Error && /quota/i.test(e.name + e.message)
    ? "No queda espacio en este navegador. Exporta un respaldo y libera espacio antes de volver a intentar."
    : e instanceof Error
      ? e.message
      : "No se pudo guardar el cambio. Inténtalo de nuevo.";
}
