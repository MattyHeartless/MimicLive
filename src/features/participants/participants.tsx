"use client";
import { useState, type FormEvent } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Mic2,
  Upload,
  Square,
  RotateCcw,
  Check,
} from "lucide-react";
import { useApp } from "@/stores/use-app";
import { COLORS } from "@/config/app";
import { id, participantUsed, soundUsed } from "@/features/contests/rules";
import { readAudioFile, audio } from "@/lib/audio/controller";
import {
  Avatar,
  Confirm,
  Empty,
  Modal,
  Player,
  formatTime,
} from "@/components/ui/shared";
import { useWelcomeRecorder } from "./use-welcome-recorder";
import type { Participant, Sound } from "@/types/domain";
export function Participants() {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<Participant | "new">();
  const [remove, setRemove] = useState<Participant>();
  const people = data.participants.filter((p) =>
    p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">EL TALENTO ES CUESTIONABLE</p>
          <h1>
            La pandilla<span className="orange-text">.</span>
          </h1>
          <p>Nombres de escenario. Sonidos de otro planeta.</p>
        </div>
        <button className="btn" onClick={() => setEdit("new")}>
          <Plus /> Agregar participante
        </button>
      </div>
      <label className="search">
        <Search size={20} />
        <span className="sr-only">Buscar participantes</span>
        <input
          placeholder="¿A quién buscamos?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="participants-grid">
        {people.map((p) => (
          <article
            className="participant-card"
            key={p.id}
            style={{ borderTopColor: p.color }}
          >
            <Avatar participant={p} large />
            <h2>{p.name}</h2>
            <p>
              {p.welcomeAudioId
                ? "Con entrada triunfal"
                : "Listo para hacer ruido"}
            </p>
            {p.welcomeAudioId && (
              <Player
                sound={data.sounds.find((s) => s.id === p.welcomeAudioId)}
                compact
                welcome
              />
            )}
            <div className="actions">
              <button className="text-btn" onClick={() => setEdit(p)}>
                <Pencil size={16} /> Editar
              </button>
              <button
                className="icon-btn"
                aria-label={`Eliminar a ${p.name}`}
                onClick={() => setRemove(p)}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!people.length && (
        <Empty title="Aquí falta alguien">
          <p>Agrega participantes o prueba con otro nombre.</p>
        </Empty>
      )}
      {edit && (
        <ParticipantForm
          participant={edit === "new" ? undefined : edit}
          onClose={() => {
            audio.stop();
            setEdit(undefined);
          }}
        />
      )}
      {remove && (
        <Confirm
          title={`¿Eliminar a ${remove.name}?`}
          onClose={() => setRemove(undefined)}
          onConfirm={async () => {
            if (
              await commit((d) => {
                if (participantUsed(d, remove.id))
                  throw new Error(
                    "Esta persona aparece en un concurso. Conservamos sus datos para mantener el historial.",
                  );
                d.participants = d.participants.filter(
                  (p) => p.id !== remove.id,
                );
                if (
                  remove.welcomeAudioId &&
                  !soundUsed(d, remove.welcomeAudioId)
                )
                  d.sounds = d.sounds.filter(
                    (s) => s.id !== remove.welcomeAudioId,
                  );
              })
            )
              setRemove(undefined);
          }}
          label="Eliminar participante"
        >
          <p>Se eliminará su registro si no aparece en ningún concurso.</p>
        </Confirm>
      )}
    </>
  );
}
function ParticipantForm({
  participant,
  onClose,
}: {
  participant?: Participant;
  onClose: () => void;
}) {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const busy = useApp((s) => s.busy);
  const [name, setName] = useState(participant?.name || "");
  const [color, setColor] = useState(participant?.color || COLORS[0]);
  const [welcome, setWelcome] = useState<Sound | undefined>(
    data.sounds.find((s) => s.id === participant?.welcomeAudioId),
  );
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const recording = useWelcomeRecorder();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (reading || recording.busy || recording.draft || busy) return;
    if (!name.trim()) {
      setError("Escribe un nombre o nickname.");
      return;
    }
    const person: Participant = {
      ...participant,
      id: participant?.id || id(),
      name: name.trim(),
      color,
      createdAt: participant?.createdAt || Date.now(),
      welcomeAudioId: welcome?.id,
    };
    if (
      await commit((d) => {
        if (welcome && !d.sounds.some((s) => s.id === welcome.id))
          d.sounds.push(welcome);
        if (participant)
          d.participants = d.participants.map((p) =>
            p.id === participant.id ? person : p,
          );
        else d.participants.push(person);
        if (
          participant?.welcomeAudioId &&
          participant.welcomeAudioId !== welcome?.id &&
          !soundUsed(d, participant.welcomeAudioId)
        )
          d.sounds = d.sounds.filter(
            (s) => s.id !== participant.welcomeAudioId,
          );
      })
    )
      onClose();
  }
  return (
    <Modal
      title={participant ? "Editar participante" : "Una estrella más"}
      onClose={onClose}
    >
      <form onSubmit={submit} className="stack">
        <div className="preview-avatar">
          <Avatar
            participant={{ id: "", name: name || "?", color, createdAt: 0 }}
            large
          />
        </div>
        <label>
          Nombre o nickname
          <input
            autoFocus
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Por ejemplo: DJ Croac"
          />
        </label>
        <fieldset>
          <legend>Su color de escenario</legend>
          <div className="color-options">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                style={{ background: c }}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className={color === c ? "chosen" : ""}
                onClick={() => setColor(c)}
              >
                {color === c ? "✓" : ""}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="upload-zone">
          <Mic2 />
          <strong>Su entrada triunfal</strong>
          <p>Elige un audio o graba la bienvenida aquí mismo.</p>
          <div className="welcome-audio-actions">
            <label className="btn secondary file-label">
              <Upload size={17} /> {reading ? "Leyendo audio…" : "Elegir audio"}
              <input
                disabled={reading || recording.busy || busy}
                type="file"
                accept=".mp3,.wav,.ogg,.m4a"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  audio.stop();
                  setReading(true);
                  setError("");
                  try {
                    const details = await readAudioFile(file);
                    recording.cancel();
                    setWelcome({
                      ...details,
                      id: id(),
                      name: file.name.replace(/\.[^.]+$/, ""),
                      sourceType: "uploaded",
                      purpose: "welcome",
                      createdAt: Date.now(),
                    });
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setReading(false);
                  }
                }}
              />
            </label>
            {!recording.busy && (
              <button
                type="button"
                className="btn secondary"
                disabled={reading || busy}
                onClick={() => {
                  setError("");
                  void recording.start();
                }}
              >
                <Mic2 size={17} /> Grabar con micrófono
              </button>
            )}
          </div>
          <p>Archivos de hasta 50 MB · grabaciones de hasta 1 minuto</p>
          {recording.busy && (
            <div
              className="welcome-recording"
              role="group"
              aria-label="Grabación de bienvenida"
            >
              <p role="status">
                {recording.phase === "requesting"
                  ? "Permite usar el micrófono en el aviso del navegador."
                  : recording.phase === "finishing"
                    ? "Preparando tu grabación…"
                    : "Grabando tu bienvenida…"}
              </p>
              {recording.phase === "recording" && (
                <>
                  <output
                    className="recording-timer"
                    aria-label="Tiempo de grabación"
                  >
                    <span aria-hidden="true" />
                    {formatTime(recording.elapsed)} / 1:00
                  </output>
                  <button
                    type="button"
                    className="btn"
                    onClick={recording.stop}
                  >
                    <Square size={17} fill="currentColor" /> Detener grabación
                  </button>
                </>
              )}
              <button
                type="button"
                className="text-btn"
                onClick={recording.cancel}
              >
                Cancelar grabación
              </button>
            </div>
          )}
        </div>
        {recording.draft && (
          <div className="welcome-recording-preview stack">
            <strong>Escucha cómo quedó</strong>
            <Player sound={recording.draft} welcome />
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setWelcome({
                    ...recording.draft!,
                    name: `Bienvenida de ${name.trim() || "participante"}`,
                  });
                  recording.cancel();
                }}
              >
                <Check size={17} /> Usar esta grabación
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => void recording.start()}
              >
                <RotateCcw size={17} /> Volver a grabar
              </button>
              <button
                type="button"
                className="text-btn"
                onClick={recording.cancel}
              >
                Descartar grabación
              </button>
            </div>
            <p className="small">
              La bienvenida anterior se conserva hasta que uses esta grabación y
              guardes al participante.
            </p>
          </div>
        )}
        {welcome && !recording.busy && !recording.draft && (
          <>
            <Player sound={welcome} compact welcome />
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                audio.stop();
                setWelcome(undefined);
              }}
            >
              Quitar audio de bienvenida
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {recording.error && (
          <p className="error" role="alert">
            {recording.error}
          </p>
        )}
        <button
          className="btn"
          disabled={reading || busy || recording.busy || !!recording.draft}
        >
          Guardar participante
        </button>
      </form>
    </Modal>
  );
}
