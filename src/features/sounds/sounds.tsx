"use client";
import { useState, type FormEvent } from "react";
import { Upload, Search, Pencil, Trash2, Music2 } from "lucide-react";
import { useApp } from "@/stores/use-app";
import { id, soundUsed } from "@/features/contests/rules";
import { readAudioFile, audio } from "@/lib/audio/controller";
import {
  Modal,
  Confirm,
  Empty,
  Player,
  formatTime,
} from "@/components/ui/shared";
import type { Sound } from "@/types/domain";
import { SharedBank } from "./shared-bank";
import { MyinstantsExplorer } from "./myinstants-explorer";
export function Sounds() {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [edit, setEdit] = useState<Sound>();
  const [remove, setRemove] = useState<Sound>();
  const [upload, setUpload] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState<"local" | "bank" | "myinstants">(
    "local",
  );
  const library = data.sounds.filter(
    (s) => !s.purpose || s.purpose === "sound",
  );
  const categories = [
    ...new Set(library.map((s) => s.category).filter(Boolean)),
  ];
  const sounds = library.filter(
    (s) =>
      s.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (!category || s.category === category),
  );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">EL MATERIAL DEL RIDÍCULO</p>
          <h1>
            Banco de ruidos<span className="orange-text">.</span>
          </h1>
          <p>Elige sonidos compartidos o trae los tuyos.</p>
        </div>
        <button className="btn" onClick={() => setUpload(true)}>
          <Upload size={20} /> Cargar sonidos
        </button>
      </div>
      <div
        className="sound-source-tabs"
        role="group"
        aria-label="Origen de los sonidos"
      >
        <button
          className={source === "local" ? "btn" : "btn secondary"}
          aria-pressed={source === "local"}
          onClick={() => {
            audio.stop();
            setSource("local");
          }}
        >
          Mi biblioteca
        </button>
        <button
          className={source === "myinstants" ? "btn" : "btn secondary"}
          aria-pressed={source === "myinstants"}
          onClick={() => {
            audio.stop();
            setSource("myinstants");
          }}
        >
          Explorar Myinstants
        </button>
        <button
          className={source === "bank" ? "btn" : "btn secondary"}
          aria-pressed={source === "bank"}
          onClick={() => {
            audio.stop();
            setSource("bank");
          }}
        >
          Banco compartido
        </button>
      </div>
      {source === "myinstants" ? (
        <MyinstantsExplorer />
      ) : source === "bank" ? (
        <SharedBank />
      ) : (
        <>
          <div className="filters">
            <label className="search">
              <Search size={20} />
              <span className="sr-only">Buscar sonidos</span>
              <input
                placeholder="Encuentra ese sonido…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="filter-select">
              <span className="sr-only">Filtrar por categoría</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="sound-list">
            {sounds.map((s, i) => (
              <article className="sound-row" key={s.id}>
                <span className="sound-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <Player sound={s} compact />
                <span className="tag">{s.category || "Sin categoría"}</span>
                <span className="sound-meta">
                  {formatTime(s.duration)} ·{" "}
                  {s.sourceType === "bundled"
                    ? "Incluido"
                    : s.external?.provider === "myinstants"
                      ? "Myinstants · guardado aquí"
                      : s.sourceType === "shared"
                        ? "Del banco · guardado aquí"
                        : "Local"}
                </span>
                <button
                  className="icon-btn"
                  aria-label={`Editar ${s.name}`}
                  onClick={() => setEdit(s)}
                >
                  <Pencil size={18} />
                </button>
                <button
                  className="icon-btn"
                  aria-label={`Eliminar ${s.name}`}
                  onClick={() => setRemove(s)}
                >
                  <Trash2 size={18} />
                </button>
              </article>
            ))}
          </div>
          {!sounds.length && (
            <Empty title="Un silencio sospechoso">
              <p>Carga un sonido o cambia los filtros.</p>
            </Empty>
          )}
        </>
      )}
      {upload && (
        <Modal
          title="Que suene algo"
          onClose={() => !reading && setUpload(false)}
        >
          <div className="stack">
            <div className="upload-zone big">
              <Music2 size={40} />
              <h3>Trae tus mejores ruidos</h3>
              <p>
                MP3, WAV, OGG o M4A · hasta 50 MB por archivo.
                <br />
                Se guardan únicamente en este navegador.
              </p>
              <label className="btn file-label">
                <Upload size={18} />{" "}
                {reading ? "Leyendo archivos…" : "Elegir uno o varios audios"}
                <input
                  disabled={reading}
                  type="file"
                  multiple
                  accept=".mp3,.wav,.ogg,.m4a"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    if (!files.length) return;
                    setReading(true);
                    setError("");
                    const loaded: Sound[] = [];
                    const errors: string[] = [];
                    for (const file of files) {
                      try {
                        loaded.push({
                          ...(await readAudioFile(file)),
                          id: id(),
                          name: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
                          category: "Mis sonidos",
                          sourceType: "uploaded",
                          purpose: "sound",
                          createdAt: Date.now(),
                        });
                      } catch (e) {
                        errors.push((e as Error).message);
                      }
                    }
                    let saved = true;
                    if (loaded.length)
                      saved = await commit((d) => {
                        d.sounds.push(...loaded);
                      });
                    setReading(false);
                    if (errors.length) setError(errors.join(" "));
                    else if (saved) setUpload(false);
                  }}
                />
              </label>
            </div>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {edit && <SoundForm sound={edit} onClose={() => setEdit(undefined)} />}
      {remove && (
        <Confirm
          title="¿Eliminar este sonido?"
          onClose={() => setRemove(undefined)}
          onConfirm={async () => {
            if (
              await commit((d) => {
                if (soundUsed(d, remove.id))
                  throw new Error(
                    "Este sonido está en un concurso o en una bienvenida. Conservamos el archivo para que siga funcionando.",
                  );
                d.sounds = d.sounds.filter((s) => s.id !== remove.id);
              })
            ) {
              audio.stop();
              setRemove(undefined);
            }
          }}
          label="Eliminar sonido"
        >
          <p>
            Se eliminará «{remove.name}» si no tiene referencias que conservar.
          </p>
        </Confirm>
      )}
    </>
  );
}
function SoundForm({ sound, onClose }: { sound: Sound; onClose: () => void }) {
  const commit = useApp((s) => s.commit);
  const [name, setName] = useState(sound.name);
  const [category, setCategory] = useState(sound.category || "");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (
      await commit((d) => {
        if (!name.trim()) throw new Error("Escribe un nombre para el sonido.");
        d.sounds = d.sounds.map((s) =>
          s.id === sound.id
            ? {
                ...s,
                name: name.trim(),
                category: category.trim() || undefined,
              }
            : s,
        );
      })
    )
      onClose();
  }
  return (
    <Modal title="Editar sonido" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>
          Nombre del sonido
          <input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Categoría (opcional)
          <input
            maxLength={40}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </label>
        <Player sound={sound} />
        {sound.external && (
          <p className="notice">
            Guardado desde{" "}
            <a
              href={sound.external.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Myinstants
            </a>
            . Permiso: {sound.external.permissionReference}
          </p>
        )}
        <button className="btn">Guardar sonido</button>
      </form>
    </Modal>
  );
}
