"use client";
import { useEffect, useState } from "react";
import { Search, Download, Check, ExternalLink, Square } from "lucide-react";
import { MYINSTANTS } from "@/config/myinstants";
import { useApp } from "@/stores/use-app";
import { audio, readAudioFile, useAudio } from "@/lib/audio/controller";
import { Player, Modal, Empty } from "@/components/ui/shared";
import {
  MyinstantsService,
  type ExternalSound,
  type Feed,
  type SoundPage,
} from "./myinstants-service";

const service = new MyinstantsService(MYINSTANTS);
export function MyinstantsExplorer() {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const playbackError = useAudio((s) => s.error);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [feed, setFeed] = useState<Exclude<Feed, "search">>("trending");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SoundPage>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<ExternalSound>();
  const [permission, setPermission] = useState("");
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 600);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    let alive = true;
    // Also space requests after navigation; identical requests are deduplicated.
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      setResult(undefined);
      void service
        .list(debounced ? "search" : feed, debounced, page)
        .then((value) => {
          if (alive) setResult(value);
        })
        .catch((e) => {
          if (alive) setError((e as Error).message);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 1000);
    return () => {
      alive = false;
      clearTimeout(timer);
      audio.stop();
    };
  }, [feed, debounced, page, retry]);
  const changing = query.trim() !== debounced;
  async function add() {
    if (!selected || !consent || saving) return;
    setSaving(true);
    setError("");
    audio.stop();
    try {
      const blob = await service.download(selected, permission);
      const file = await readAudioFile(
        new File([blob], `${selected.id}.mp3`, { type: "audio/mpeg" }),
      );
      const saved = await commit((d) => {
        if (
          d.sounds.some(
            (s) =>
              s.external?.provider === "myinstants" &&
              s.external.id === selected.id,
          )
        )
          return;
        d.sounds.push({
          ...file,
          id: `myinstants-${selected.id}`,
          name: selected.name,
          category: "Myinstants",
          sourceType: "uploaded",
          purpose: "sound",
          createdAt: Date.now(),
          external: {
            provider: "myinstants",
            id: selected.id,
            sourceUrl: selected.sourceUrl,
            permissionReference: permission.trim(),
            importedAt: Date.now(),
          },
        });
      });
      if (saved) {
        setMessage(
          `«${selected.name}» ya está disponible en Mi biblioteca, también sin conexión.`,
        );
        setSelected(undefined);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="stack">
      <div className="bank-explainer">
        <div>
          <h2>Encuentra tu próximo gran ridículo</h2>
          <p>
            Explora Myinstants y guarda únicamente los audios que tengas permiso
            de usar. Durante el concurso se reproduce tu copia local.
          </p>
        </div>
        <a
          className="text-btn"
          href="https://www.myinstants.com/en/index/mx/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir Myinstants <ExternalLink size={16} />
        </a>
      </div>
      <label className="search">
        <Search size={20} />
        <span className="sr-only">Buscar en Myinstants</span>
        <input
          maxLength={100}
          placeholder="Busca un sonido en Myinstants…"
          value={query}
          onChange={(e) => {
            audio.stop();
            setQuery(e.target.value);
          }}
        />
      </label>
      <div
        className="actions"
        role="group"
        aria-label="Colecciones de Myinstants"
      >
        {(
          [
            ["trending", "Populares de México"],
            ["recent", "Recientes"],
            ["best", "Mejores de México"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            className={`btn ${feed === key && !query ? "" : "secondary"}`}
            aria-pressed={feed === key && !query}
            onClick={() => {
              audio.stop();
              setQuery("");
              setDebounced("");
              setFeed(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {(loading || changing || (!result && !error)) && (
        <p role="status">Buscando ruidos…</p>
      )}
      {error && (
        <div className="notice" role="status">
          <p>{error}</p>
          <button
            className="text-btn"
            disabled={loading || saving}
            onClick={() => setRetry((n) => n + 1)}
          >
            Volver a intentar
          </button>
        </div>
      )}
      {playbackError && (
        <p role="status" className="notice">
          {playbackError} Puedes abrir el sonido en Myinstants.
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {!loading && !changing && result && (
        <>
          <div className="sound-list">
            {result.sounds.map((sound) => {
              const saved = data.sounds.some(
                (s) =>
                  s.external?.provider === "myinstants" &&
                  s.external.id === sound.id,
              );
              return (
                <article key={sound.id} className="sound-row bank-sound-row">
                  <Player
                    compact
                    sound={{
                      id: `preview-myinstants-${sound.id}`,
                      name: sound.name,
                      sourcePath: sound.mp3,
                      sourceType: "uploaded",
                      duration: 0,
                      createdAt: 0,
                    }}
                  />
                  <a
                    className="text-btn"
                    href={sound.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Ver origen de ${sound.name}`}
                  >
                    Origen <ExternalLink size={16} />
                  </a>
                  <button
                    className={`btn ${saved ? "secondary" : ""}`}
                    disabled={saved || saving}
                    onClick={() => {
                      audio.stop();
                  useAudio.setState({ error: "" });
                      setSelected(sound);
                      setPermission("");
                      setConsent(false);
                      setError("");
                    }}
                  >
                    {saved ? <Check size={17} /> : <Download size={17} />}{" "}
                    {saved ? "Agregado" : "Agregar a mi biblioteca"}
                  </button>
                </article>
              );
            })}
          </div>
          {!result.sounds.length && (
            <Empty title="Por aquí no sonó nada">
              <p>Prueba otro nombre o una colección diferente.</p>
            </Empty>
          )}
          <nav className="actions" aria-label="Páginas de Myinstants">
            <button
              className="btn secondary"
              disabled={page === 1}
              onClick={() => {
                audio.stop();
                setResult(undefined);
                setPage((p) => p - 1);
              }}
            >
              Anterior
            </button>
            <span aria-live="polite">Página {result.page}</span>
            <button
              className="btn secondary"
              disabled={!result.hasNext}
              onClick={() => {
                audio.stop();
                setResult(undefined);
                setPage((p) => p + 1);
              }}
            >
              Siguiente
            </button>
            <button className="text-btn" onClick={() => audio.stop()}>
              <Square size={16} /> Detener audio
            </button>
          </nav>
        </>
      )}
      <p className="myinstants-attribution">
        <a
          href="https://www.myinstants.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Powered by Myinstants
        </a>
        . Integración independiente; no es una aplicación oficial ni está
        patrocinada por Myinstants.{" "}
        <a
          href="https://www.myinstants.com/en/api_terms_of_service.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          Condiciones de uso
        </a>
        .
      </p>
      {selected && (
        <Modal
          title="Guardar este sonido"
          onClose={() => {
            if (!saving) setSelected(undefined);
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <h3>{selected.name}</h3>
            <p>
              Se descargará un solo MP3 a este navegador. No se publicará en el
              banco compartido.
            </p>
            <a
              href={selected.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-btn"
            >
              Consultar origen <ExternalLink size={16} />
            </a>
            <label>
              Permiso o licencia de este audio
              <input
                required
                maxLength={300}
                value={permission}
                disabled={saving}
                onChange={(e) => setPermission(e.target.value)}
                placeholder="Por ejemplo: soy su autor o permiso del titular"
              />
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={consent}
                disabled={saving}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              Tengo autorización para descargar y reutilizar este audio en mis
              concursos.
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button
              className="btn"
              disabled={saving || !consent || !permission.trim()}
            >
              {saving ? "Guardando el MP3…" : "Descargar y guardar"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
