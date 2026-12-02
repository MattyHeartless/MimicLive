import { create } from "zustand";
import type { Snapshot } from "@/types/domain";
import { restore, save, storageError } from "@/lib/storage/db";
interface State {
  data?: Snapshot;
  ready: boolean;
  busy: boolean;
  error: string;
  hydrate: () => Promise<void>;
  commit: (recipe: (data: Snapshot) => void) => Promise<boolean>;
  replace: (data: Snapshot) => Promise<boolean>;
  clearError: () => void;
}
let queue = Promise.resolve();
export const useApp = create<State>((set, get) => ({
  ready: false,
  busy: false,
  error: "",
  clearError: () => set({ error: "" }),
  hydrate: async () => {
    try {
      set({ data: await restore(), ready: true, error: "" });
    } catch (e) {
      set({
        ready: true,
        error: `No se pudo abrir el almacenamiento local. ${storageError(e)}`,
      });
    }
  },
  commit: (recipe) =>
    new Promise((resolve) => {
      queue = queue.then(async () => {
        set({ busy: true });
        try {
          const current = get().data;
          if (!current) throw new Error("Todavía no se cargaron los datos.");
          const next = structuredClone(current);
          recipe(next);
          await save(next);
          set({ data: next, error: "" });
          resolve(true);
        } catch (e) {
          set({ error: storageError(e) });
          resolve(false);
        } finally {
          set({ busy: false });
        }
      });
    }),
  replace: async (data) => {
    await queue;
    set({ busy: true });
    try {
      await save(data);
      set({ data, error: "" });
      return true;
    } catch (e) {
      set({ error: storageError(e) });
      return false;
    } finally {
      set({ busy: false });
    }
  },
}));
