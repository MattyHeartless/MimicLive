"use client";
import { useEffect, useState } from "react";
import {
  Download,
  Upload,
  HardDrive,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { useApp } from "@/stores/use-app";
import { exportBackup, importBackup } from "@/lib/backup/backup";
import { audio } from "@/lib/audio/controller";
import { Confirm, Modal } from "./shared";
import type { Snapshot } from "@/types/domain";
export function Settings({ onClose }: { onClose: () => void }) {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const replace = useApp((s) => s.replace);
  const [pending, setPending] = useState<Snapshot>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [usage, setUsage] = useState("");
  useEffect(() => {
    void navigator.storage
      ?.estimate()
      .then((e) =>
        setUsage(
          `${((e.usage || 0) / 1048576).toFixed(1)} MB guardados en este navegador`,
        ),
      );
  }, []);
  return (
    <>
      {pending ? (
        <Confirm
          title="¿Reemplazar los datos actuales?"
          onClose={() => setPending(undefined)}
          onConfirm={async () => {
            audio.stop();
            if (await replace(pending)) {
              setPending(undefined);
              setMessage(
                "Respaldo importado. Todos los datos quedaron guardados.",
              );
            }
          }}
          label="Importar y reemplazar"
        >
          <p>
            El respaldo incluye {pending.participants.length} participantes,{" "}
            {pending.sounds.length} audios y {pending.contests.length}{" "}
            concursos. Reemplazará lo que hay en este navegador. Exporta primero
            tus datos si quieres conservarlos.
          </p>
        </Confirm>
      ) : (
        <Modal title="Ajustes del show" onClose={onClose}>
          <div className="stack">
            <h3>
              <Volume2 size={20} /> Audio a tu gusto
            </h3>
            {(["master", "sound", "welcome", "sfx"] as const).map((key, i) => (
              <label className="setting-range" key={key}>
                <span>
                  {
                    [
                      "Volumen general",
                      "Sonidos de imitación",
                      "Audios de bienvenida",
                      "Efectos y celebraciones",
                    ][i]
                  }
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={data.preferences[key]}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    void commit((d) => {
                      d.preferences[key] = value;
                    });
                  }}
                />
                <output>{Math.round(data.preferences[key] * 100)}%</output>
              </label>
            ))}
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={data.preferences.muteEffects}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void commit((d) => {
                    d.preferences.muteEffects = checked;
                  });
                }}
              />{" "}
              Silenciar efectos y celebraciones
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={data.preferences.motion}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void commit((d) => {
                    d.preferences.motion = checked;
                  });
                }}
              />{" "}
              Activar animaciones (se respeta el movimiento reducido del equipo)
            </label>
            <hr />
            <h3>
              <HardDrive size={20} /> Tus datos, en tu equipo
            </h3>
            <p>
              Participantes, concursos y audios se guardan aquí. Haz un respaldo
              para moverlos a otro equipo o recuperarlos si se borran los datos
              del navegador.
            </p>
            <small>{usage}</small>
            <div className="actions">
              <button
                className="btn secondary"
                disabled={working}
                onClick={async () => {
                  setWorking(true);
                  setError("");
                  try {
                    await exportBackup(data);
                    setMessage(
                      "Respaldo preparado. Revisa las descargas de tu navegador.",
                    );
                  } catch {
                    setError(
                      "No se pudo exportar el respaldo. Inténtalo de nuevo.",
                    );
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                <Download size={18} /> Exportar respaldo
              </button>
              <label
                className={`btn secondary file-label ${working ? "disabled" : ""}`}
              >
                <Upload size={18} /> Importar respaldo
                <input
                  disabled={working}
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setWorking(true);
                    setError("");
                    try {
                      setPending(await importBackup(file));
                    } catch (e) {
                      setError(
                        e instanceof Error
                          ? e.message
                          : "No se pudo leer este respaldo.",
                      );
                    } finally {
                      setWorking(false);
                    }
                  }}
                />
              </label>
            </div>
            <button
              className="text-btn"
              onClick={async () => {
                const granted = await navigator.storage?.persist?.();
                setMessage(
                  granted
                    ? "El navegador concedió almacenamiento persistente."
                    : "El navegador no concedió almacenamiento persistente. Conserva un respaldo de tus datos.",
                );
              }}
            >
              <ShieldCheck size={18} /> Solicitar que el navegador conserve los
              datos
            </button>
            <p className="small">
              El modo sin conexión se prepara al abrir la versión compilada.
              Espera a que aparezca «Listo sin conexión» antes de desconectarte.
            </p>
            {working && <p role="status">Preparando archivos…</p>}
            {message && (
              <p role="status" className="notice">
                {message}
              </p>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
