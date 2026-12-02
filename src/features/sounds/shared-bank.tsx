"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Download, Check, Settings2, Search } from "lucide-react";
import { useApp } from "@/stores/use-app";
import { audio } from "@/lib/audio/controller";
import { Player, Empty } from "@/components/ui/shared";
import { listBank, downloadBank, type SharedSound } from "./bank-client";

export function SharedBank() {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const [sounds, setSounds] = useState<SharedSound[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [downloading, setDownloading] = useState<string>();
  useEffect(() => {
    let alive = true;
    void listBank()
      .then((sounds) => {
        if (alive) setSounds(sounds);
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
  async function add(sound: SharedSound) {
    setDownloading(sound.id);
    setError("");
    try {
      const copy = await downloadBank(sound);
      await commit((d) => {
        if (!d.sounds.some((s) => s.id === copy.id)) d.sounds.push(copy);
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDownloading(undefined);
    }
  }
  const categories = [
    ...new Set(sounds.map((s) => s.category).filter(Boolean)),
  ];
  const visible = sounds.filter(
    (s) =>
      s.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (!category || s.category === category),
  );
  return (
    <div className="stack">
      <div className="bank-explainer">
        <div>
          <h2>Sonidos para toda la pandilla</h2>
          <p>
            Agrega los que quieras a tu biblioteca. Después podrás elegirlos al
            preparar un concurso y escucharlos sin conexión.
          </p>
        </div>
        <div className="actions">
          <button
            className="btn secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw size={18} /> Actualizar banco
          </button>
          <a className="text-btn" href="/banco/">
            <Settings2 size={18} /> Administrar banco
          </a>
        </div>
      </div>
      <div className="filters">
        <label className="search">
          <Search size={20} />
          <span className="sr-only">Buscar en el banco compartido</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca un sonido del banco…"
          />
        </label>
        <label className="filter-select">
          <span className="sr-only">Categoría del banco</span>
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
      {loading && <p role="status">Buscando los sonidos compartidos…</p>}
      {error && (
        <p className="notice" role="status">
          {error}
        </p>
      )}
      <div className="sound-list">
        {visible.map((sound) => {
          const saved = data.sounds.some((s) => s.id === sound.id);
          return (
            <article className="sound-row bank-sound-row" key={sound.id}>
              <Player sound={sound} compact />
              <span className="tag">{sound.category || "Sin categoría"}</span>
              <button
                className={`btn ${saved ? "secondary" : ""}`}
                disabled={saved || !!downloading}
                onClick={() => void add(sound)}
              >
                {saved ? <Check size={17} /> : <Download size={17} />}
                {saved
                  ? "Agregado"
                  : downloading === sound.id
                    ? "Descargando…"
                    : "Agregar para jugar"}
              </button>
            </article>
          );
        })}
      </div>
      {!loading && !error && !visible.length && (
        <Empty title="El banco está esperando sus ruidos">
          <p>
            Prueba otra búsqueda o abre Administrar banco para compartir
            sonidos.
          </p>
        </Empty>
      )}
    </div>
  );
}
