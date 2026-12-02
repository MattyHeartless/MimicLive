"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Upload,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  AudioLines,
} from "lucide-react";
import { APP } from "@/config/app";
import { audio, readAudioFile, useAudio } from "@/lib/audio/controller";
import { Modal, Confirm, Empty, Player } from "@/components/ui/shared";
import { OfflineStatus } from "@/components/ui/offline";
import {
  listBank,
  addToBank,
  editBank,
  retireBank,
  type SharedSound,
} from "./bank-client";

export function BankManager() {
  const audioError = useAudio((s) => s.error);
  const [sounds, setSounds] = useState<SharedSound[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [edit, setEdit] = useState<SharedSound>();
  const [remove, setRemove] = useState<SharedSound>();
  const [working, setWorking] = useState(false);
  useEffect(() => {
    let alive = true;
    void listBank()
      .then((items) => {
        if (alive) setSounds(items);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      audio.stop();
    };
  }, []);
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setSounds(await listBank());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    setUploading(true);
    setError("");
    setMessage("");
    audio.stop();
    const errors: string[] = [];
    let count = 0;
    for (const [i, file] of files.entries()) {
      setProgress(`Subiendo ${i + 1} de ${files.length}…`);
      try {
        const { duration } = await readAudioFile(file);
        const sound = await addToBank(
          file,
          file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Sonido compartido",
          "Compartidos",
          duration,
        );
        setSounds((old) => [...old, sound]);
        count++;
      } catch (e) {
        errors.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setUploading(false);
    setProgress("");
    if (count)
      setMessage(
        `${count === 1 ? "Un sonido quedó disponible" : `${count} sonidos quedaron disponibles`} en el banco compartido.`,
      );
    if (errors.length) setError(errors.join(" "));
  }
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <header className="app-header">
        <a className="brand" href="/">
          {APP.name}
        </a>
        <div className="header-right">
          <OfflineStatus />
          <a className="text-btn" href="/play/">
            <ArrowLeft size={18} /> Volver al juego
          </a>
        </div>
      </header>
      <main id="main" className="bank-manager-main">
        <div className="section-heading">
          <div>
            <p className="eyebrow">RUIDOS PARA COMPARTIR</p>
            <h1>
              El banco de todos<span className="orange-text">.</span>
            </h1>
            <p>
              Carga sonidos aquí para que puedan usarlos desde cualquier
              dispositivo.
            </p>
          </div>
          <label className="btn file-label">
            <Upload size={19} />
            {uploading ? progress : "Compartir sonidos"}
            <input
              disabled={uploading || working}
              type="file"
              multiple
              accept=".mp3,.wav,.ogg,.m4a"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void upload(files);
              }}
            />
          </label>
        </div>
        <div className="host-note">
          <span className="host-note-icon">
            <AudioLines size={32} />
          </span>
          <div>
            <strong>Un banco para toda la pandilla</strong>
            <p>
              Todos pueden agregar, editar y retirar sonidos desde esta vista.
              Los audios propios de cada usuario se cargan en Sonidos, dentro
              del juego.
            </p>
          </div>
        </div>
        <div className="bank-toolbar">
          <label className="search">
            <Search size={20} />
            <span className="sr-only">Buscar sonidos compartidos</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Encuentra un sonido compartido…"
            />
          </label>
          <button
            className="btn secondary"
            disabled={loading || uploading}
            onClick={() => void refresh()}
          >
            <RefreshCw size={17} /> Actualizar lista
          </button>
        </div>
        <p className="small">
          MP3, WAV, OGG o M4A · hasta 50 MB por archivo · nombre y categoría
          editables después de subir.
        </p>
        {loading && <p role="status">Abriendo el banco compartido…</p>}
        {uploading && (
          <p className="notice" role="status">
            {progress} Espera a que termine la carga antes de salir.
          </p>
        )}
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {(error || audioError) && (
          <p className="error" role="alert">
            {error || audioError}
          </p>
        )}
        <div className="sound-list">
          {sounds
            .filter((s) =>
              s.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
            )
            .map((sound) => (
              <article className="sound-row" key={sound.id}>
                <Player sound={sound} compact />
                <span className="tag">{sound.category || "Sin categoría"}</span>
                <button
                  className="icon-btn"
                  disabled={uploading || working}
                  aria-label={`Editar ${sound.name}`}
                  onClick={() => setEdit(sound)}
                >
                  <Pencil size={18} />
                </button>
                <button
                  className="icon-btn"
                  disabled={uploading || working}
                  aria-label={`Retirar ${sound.name}`}
                  onClick={() => setRemove(sound)}
                >
                  <Trash2 size={18} />
                </button>
              </article>
            ))}
        </div>
        {!loading && !sounds.length && (
          <Empty title="Aquí empieza el ruido">
            <p>Comparte los primeros sonidos del banco.</p>
          </Empty>
        )}
      </main>
      {edit && (
        <BankEdit
          sound={edit}
          onClose={() => setEdit(undefined)}
          onSaved={(updated) => {
            setSounds((old) =>
              old.map((s) => (s.id === updated.id ? updated : s)),
            );
            setEdit(undefined);
            setMessage("El sonido quedó actualizado para todos.");
          }}
        />
      )}
      {remove && (
        <Confirm
          title="¿Retirar este sonido del banco?"
          onClose={() => !working && setRemove(undefined)}
          label={working ? "Retirando…" : "Retirar del banco"}
          onConfirm={async () => {
            if (working) return;
            setWorking(true);
            setError("");
            try {
              await retireBank(remove.id);
              setSounds((old) => old.filter((s) => s.id !== remove.id));
              setRemove(undefined);
              audio.stop();
              setMessage(
                "El sonido ya no aparece en el banco. Las copias descargadas siguen funcionando.",
              );
            } catch (e) {
              setError((e as Error).message);
              setRemove(undefined);
            } finally {
              setWorking(false);
            }
          }}
        >
          <p>
            «{remove.name}» dejará de ofrecerse a otros usuarios. Se conserva el
            archivo para mantener las referencias existentes.
          </p>
        </Confirm>
      )}
    </div>
  );
}
function BankEdit({
  sound,
  onClose,
  onSaved,
}: {
  sound: SharedSound;
  onClose: () => void;
  onSaved: (sound: SharedSound) => void;
}) {
  const [name, setName] = useState(sound.name);
  const [category, setCategory] = useState(sound.category || "");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (working) return;
    setWorking(true);
    setError("");
    try {
      onSaved(await editBank(sound.id, name, category));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  }
  return (
    <Modal
      title="Editar sonido compartido"
      onClose={() => !working && onClose()}
    >
      <form className="stack" onSubmit={save}>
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
        <Player sound={sound} compact />
        <p className="small">
          El cambio se verá en el banco. Las copias ya guardadas por cada
          persona conservan sus nombres.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn" disabled={working}>
          {working ? "Guardando…" : "Guardar sonido compartido"}
        </button>
      </form>
    </Modal>
  );
}
