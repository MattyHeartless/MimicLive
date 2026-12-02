"use client";
import { useState, type FormEvent } from "react";
import {
  Plus,
  Play,
  Users,
  AudioLines,
  Shuffle,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  Trophy,
  Check,
} from "lucide-react";
import { useApp } from "@/stores/use-app";
import {
  makeContest,
  validateSetup,
  startContest,
  shuffle,
  ranking,
} from "./rules";
import {
  Modal,
  Confirm,
  PersonChoice,
  Player,
  Avatar,
  Empty,
} from "@/components/ui/shared";
import { audio } from "@/lib/audio/controller";
import type { Contest } from "@/types/domain";
export function Contests({
  history = false,
  onOpen,
}: {
  history?: boolean;
  onOpen: (id: string) => void;
}) {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const [edit, setEdit] = useState<Contest | "new">();
  const [details, setDetails] = useState<Contest>();
  const [remove, setRemove] = useState<Contest>();
  const contests = data.contests
    .filter((c) =>
      history ? c.status === "completed" : c.status !== "completed",
    )
    .sort((a, b) => b.createdAt - a.createdAt);
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {history ? "QUEDÓ PARA LA HISTORIA" : "QUE EMPIECE EL SHOW"}
          </p>
          <h1>
            {history ? "Salón de la fama" : "Tus concursos"}
            <span className="orange-text">.</span>
          </h1>
          <p>
            {history
              ? "Las victorias se guardan. El ridículo también."
              : "Reúne a la pandilla. Aquí se viene a hacer ruido."}
          </p>
        </div>
        {!history && (
          <button className="btn" onClick={() => setEdit("new")}>
            <Plus size={20} /> Crear concurso
          </button>
        )}
      </div>
      {!history && (
        <div className="host-note">
          <span className="host-note-icon">
            <MicIllustration />
          </span>
          <div>
            <strong>Tú llevas el show. El público decide.</strong>
            <p>
              Prepara los sonidos, presenta a tu gente y que gane la mejor
              imitación.
            </p>
          </div>
          <span className="hand-star" aria-hidden="true">
            ✳
          </span>
        </div>
      )}
      <div className="contest-grid">
        {contests.map((c) => {
          const winner = data.participants.find((p) => p.id === c.winnerId);
          return (
            <article
              className={`contest-card ${c.status === "in_progress" ? "live-card" : ""}`}
              key={c.id}
            >
              <div className="card-top">
                <span
                  className={`tag ${c.status === "in_progress" ? "live-tag" : ""}`}
                >
                  {c.status === "draft"
                    ? "POR ESTRENAR"
                    : c.status === "in_progress"
                      ? "EN ESCENA"
                      : "FINALIZADO"}
                </span>
                <span className="card-doodle" aria-hidden="true">
                  {history ? "★" : "✺"}
                </span>
              </div>
              <h2>{c.name}</h2>
              <div className="contest-facts">
                <span>
                  <Users size={17} /> {c.participantIds.length} participantes
                </span>
                <span>
                  <AudioLines size={17} /> {c.rounds.length} rondas
                </span>
              </div>
              <div className="avatar-line">
                {c.participantIds.slice(0, 5).map((pid) => {
                  const p = data.participants.find((p) => p.id === pid);
                  return p && <Avatar key={p.id} participant={p} />;
                })}
                {c.participantIds.length > 5 && (
                  <span>+{c.participantIds.length - 5}</span>
                )}
              </div>
              {winner && (
                <p className="winner-line">
                  <Trophy size={17} /> {winner.name} se llevó la corona
                </p>
              )}
              <div className="card-bottom">
                {c.status === "draft" ? (
                  <>
                    <button className="btn" onClick={() => setEdit(c)}>
                      <Play size={18} fill="currentColor" /> Preparar show
                    </button>
                    <button
                      className="icon-btn"
                      aria-label={`Eliminar concurso ${c.name}`}
                      onClick={() => setRemove(c)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </>
                ) : c.status === "in_progress" ? (
                  <button className="btn" onClick={() => onOpen(c.id)}>
                    <Play size={18} fill="currentColor" /> Reanudar concurso
                  </button>
                ) : (
                  <button
                    className="btn secondary"
                    onClick={() => setDetails(c)}
                  >
                    Ver resultados
                  </button>
                )}
              </div>
            </article>
          );
        })}
        <button className="new-contest" onClick={() => setEdit("new")}>
          <span>
            <Plus size={32} />
          </span>
          <strong>
            {history ? "La próxima leyenda" : "Un nuevo escándalo"}
          </strong>
          <small>Crear otro concurso</small>
        </button>
      </div>
      {!contests.length && history && (
        <Empty title="La primera corona te espera">
          <p>Los concursos terminados aparecerán aquí.</p>
        </Empty>
      )}
      {edit && (
        <ContestSetup
          contest={edit === "new" ? undefined : edit}
          onClose={() => {
            audio.stop();
            setEdit(undefined);
          }}
          onStart={onOpen}
        />
      )}
      {details && (
        <Modal title={details.name} onClose={() => setDetails(undefined)}>
          <ContestSummary contest={details} />
          <button
            className="btn"
            onClick={() => {
              setDetails(undefined);
              setEdit(
                makeContest(
                  `${details.name} · revancha`,
                  details.participantIds,
                  shuffle(
                    data.sounds.filter(
                      (s) => !s.purpose || s.purpose === "sound",
                    ),
                  )
                    .slice(0, details.rounds.length)
                    .map((s) => s.id),
                ),
              );
            }}
          >
            Jugar otra vez
          </button>
        </Modal>
      )}
      {remove && (
        <Confirm
          title="¿Eliminar este borrador?"
          onClose={() => setRemove(undefined)}
          onConfirm={async () => {
            if (
              await commit((d) => {
                if (
                  d.contests.find((c) => c.id === remove.id)?.status !== "draft"
                )
                  throw new Error(
                    "Solo se pueden eliminar concursos que no han comenzado.",
                  );
                d.contests = d.contests.filter((c) => c.id !== remove.id);
              })
            )
              setRemove(undefined);
          }}
          label="Eliminar borrador"
        >
          <p>Se eliminará la configuración de «{remove.name}».</p>
        </Confirm>
      )}
    </>
  );
}
function MicIllustration() {
  return <AudioLines size={38} strokeWidth={2.5} />;
}
export function ContestSummary({ contest: c }: { contest: Contest }) {
  const data = useApp((s) => s.data)!;
  return (
    <div className="stack summary">
      <h3>Marcador final</h3>
      {ranking(c).map((r, i) => {
        const p = data.participants.find((p) => p.id === r.participantId)!;
        return (
          <div className="score-row" key={p.id}>
            <span>{c.winnerId === p.id ? "★" : i + 1}</span>
            <Avatar participant={p} />
            <strong>{p.name}</strong>
            <b>
              {r.points} {r.points === 1 ? "punto" : "puntos"}
            </b>
          </div>
        );
      })}
      <h3>Así sonaron las rondas</h3>
      {c.rounds.map((r) => (
        <div className="history-round" key={r.id}>
          <span>
            Ronda {r.roundNumber} ·{" "}
            {data.sounds.find((s) => s.id === r.soundId)?.name}
          </span>
          <strong>
            {data.participants.find((p) => p.id === r.winnerId)?.name ||
              "Pendiente"}
          </strong>
          <small>
            {r.participantIds
              .map((pid) => data.participants.find((p) => p.id === pid)?.name)
              .join(" · ")}
          </small>
          {r.tieBreakResult && (
            <small>Desempate: {r.tieBreakResult.suggestedGame}</small>
          )}
        </div>
      ))}
      {c.tieBreakResults
        .filter((t) => t.context === "contest")
        .map((t) => (
          <p className="notice" key={t.id}>
            Desempate por la corona: {t.suggestedGame}. Ganó{" "}
            {data.participants.find((p) => p.id === t.winnerId)?.name}. Los
            puntos se conservaron.
          </p>
        ))}
      <small>
        {c.completedAt
          ? `Finalizado el ${new Date(c.completedAt).toLocaleDateString("es-MX")}`
          : "Concurso en preparación"}
      </small>
    </div>
  );
}
export function ContestSetup({
  contest,
  onClose,
  onStart,
}: {
  contest?: Contest;
  onClose: () => void;
  onStart: (id: string) => void;
}) {
  const data = useApp((s) => s.data)!;
  const commit = useApp((s) => s.commit);
  const busy = useApp((s) => s.busy);
  const library = data.sounds.filter(
    (s) => !s.purpose || s.purpose === "sound",
  );
  const [name, setName] = useState(contest?.name || "La gran imitadera");
  const [people, setPeople] = useState(
    contest?.participantIds || data.participants.map((p) => p.id),
  );
  const [soundIds, setSoundIds] = useState(
    contest?.rounds.map((r) => r.soundId) ||
      library.slice(0, 5).map((s) => s.id),
  );
  const [subsets, setSubsets] = useState<string[][] | undefined>(
    contest?.rounds.map((r) => r.participantOrder),
  );
  const [repeats, setRepeats] = useState(contest?.allowRepeat || false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string>();
  function build() {
    const c = makeContest(name, people, soundIds, repeats);
    if (contest) {
      c.id = contest.id;
      c.createdAt = contest.createdAt;
    }
    c.rounds.forEach((r, i) => {
      const subset = subsets?.[i]?.filter((p) => people.includes(p));
      r.participantIds = subset !== undefined ? subset : [...people];
      r.participantOrder = [...r.participantIds];
    });
    validateSetup(c, data);
    return c;
  }
  function next() {
    try {
      if (!name.trim()) throw new Error("Escribe un nombre para el concurso.");
      if (people.length < 2)
        throw new Error("Selecciona al menos dos participantes.");
      if (step === 1) build();
      setStep((s) => s + 1);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function persist(start: boolean, e?: FormEvent) {
    e?.preventDefault();
    try {
      const c = build();
      if (
        await commit((d) => {
          const existing = d.contests.find((x) => x.id === c.id);
          if (existing && existing.status !== "draft")
            throw new Error(
              "Este concurso ya comenzó y su configuración está protegida.",
            );
          d.contests = [...d.contests.filter((x) => x.id !== c.id), c];
          if (start) startContest(c, d);
        })
      ) {
        onClose();
        if (start) onStart(c.id);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal title="Prepara el show" onClose={onClose}>
      <div className="setup-steps" aria-label="Pasos de configuración">
        {["La pandilla", "Los sonidos", "Todo listo"].map((s, i) => (
          <span key={s} className={step === i ? "current" : ""}>
            {i < step ? <Check size={16} /> : i + 1} {s}
          </span>
        ))}
      </div>
      <div className="stack">
        {step === 0 ? (
          <>
            <label>
              Nombre del concurso
              <input
                autoFocus
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="heading-row">
              <h3>¿Quién se apunta?</h3>
              <span>{people.length} seleccionados</span>
            </div>
            {data.participants.length < 2 && (
              <p className="notice">
                Agrega al menos dos personas en Participantes antes de preparar
                el show.
              </p>
            )}
            <div className="choice-grid">
              {data.participants.map((p) => (
                <PersonChoice
                  key={p.id}
                  participant={p}
                  selected={people.includes(p.id)}
                  onClick={() => {
                    setPeople((old) =>
                      old.includes(p.id)
                        ? old.filter((x) => x !== p.id)
                        : [...old, p.id],
                    );
                    setSubsets(undefined);
                  }}
                />
              ))}
            </div>
            <div className="heading-row">
              <h3>Orden de salida</h3>
              <button
                className="text-btn"
                onClick={() => {
                  setPeople(shuffle(people));
                  setSubsets(undefined);
                }}
              >
                <Shuffle size={17} /> Mezclar
              </button>
            </div>
            {people.map((pid, i) => (
              <div className="order-row" key={pid}>
                <span>{i + 1}</span>
                <strong>
                  {data.participants.find((p) => p.id === pid)?.name}
                </strong>
                <button
                  disabled={i === 0}
                  className="icon-btn"
                  aria-label={`Subir a ${data.participants.find((p) => p.id === pid)?.name}`}
                  onClick={() => {
                    const next = [...people];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    setPeople(next);
                    setSubsets(undefined);
                  }}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  disabled={i === people.length - 1}
                  className="icon-btn"
                  aria-label={`Bajar a ${data.participants.find((p) => p.id === pid)?.name}`}
                  onClick={() => {
                    const next = [...people];
                    [next[i + 1], next[i]] = [next[i], next[i + 1]];
                    setPeople(next);
                    setSubsets(undefined);
                  }}
                >
                  <ArrowDown size={17} />
                </button>
              </div>
            ))}
          </>
        ) : step === 1 ? (
          <>
            <div className="setup-round-controls">
              <label>
                Rondas
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={soundIds.length || ""}
                  onChange={(e) => {
                    const count = Math.max(
                      1,
                      Math.min(100, Number(e.target.value) || 1),
                    );
                    setSoundIds((old) =>
                      Array.from(
                        { length: count },
                        (_, i) => old[i] ?? library[i]?.id ?? "",
                      ),
                    );
                  }}
                />
              </label>
              <button
                className="btn secondary"
                onClick={() => {
                  const mixed = shuffle(library);
                  setSoundIds(
                    soundIds.map((_, i) =>
                      repeats
                        ? mixed[i % mixed.length]?.id || ""
                        : mixed[i]?.id || "",
                    ),
                  );
                }}
              >
                <Shuffle size={18} /> Elegir al azar
              </button>
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={repeats}
                onChange={(e) => setRepeats(e.target.checked)}
              />{" "}
              Autorizar sonidos repetidos
            </label>
            {soundIds.map((sid, i) => (
              <div className="round-config" key={i}>
                <div className="round-config-main">
                  <span className="round-disc">{i + 1}</span>
                  <label>
                    <span className="sr-only">Sonido de la ronda {i + 1}</span>
                    <select
                      value={sid}
                      onChange={(e) =>
                        setSoundIds((old) =>
                          old.map((x, j) => (j === i ? e.target.value : x)),
                        )
                      }
                    >
                      <option value="">Selecciona un sonido</option>
                      {library.map((s) => (
                        <option value={s.id} key={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="icon-btn"
                    disabled={!sid}
                    aria-label={`Escuchar ronda ${i + 1}`}
                    onClick={() => {
                      setPreview(sid);
                      const s = library.find((s) => s.id === sid);
                      if (s) audio.toggle(s);
                    }}
                  >
                    <Play size={18} />
                  </button>
                  <button
                    className="icon-btn"
                    disabled={i === 0}
                    aria-label={`Subir ronda ${i + 1}`}
                    onClick={() => {
                      const next = [...soundIds];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      setSoundIds(next);
                      const groups = soundIds.map(
                        (_, j) => subsets?.[j] || [...people],
                      );
                      [groups[i - 1], groups[i]] = [groups[i], groups[i - 1]];
                      setSubsets(groups);
                    }}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    className="icon-btn"
                    disabled={i === soundIds.length - 1}
                    aria-label={`Bajar ronda ${i + 1}`}
                    onClick={() => {
                      const next = [...soundIds];
                      [next[i + 1], next[i]] = [next[i], next[i + 1]];
                      setSoundIds(next);
                      const groups = soundIds.map(
                        (_, j) => subsets?.[j] || [...people],
                      );
                      [groups[i + 1], groups[i]] = [groups[i], groups[i + 1]];
                      setSubsets(groups);
                    }}
                  >
                    <ArrowDown size={18} />
                  </button>
                </div>
                <details>
                  <summary>Participantes de esta ronda</summary>
                  <p className="small">
                    El orden sigue la salida inicial. Selecciona al menos una
                    persona.
                  </p>
                  {people.map((pid) => (
                    <label className="checkbox-label" key={pid}>
                      <input
                        type="checkbox"
                        checked={(subsets?.[i] || people).includes(pid)}
                        onChange={(e) => {
                          const next = soundIds.map((_, j) => [
                            ...(subsets?.[j] || people),
                          ]);
                          next[i] = e.target.checked
                            ? people.filter(
                                (p) => p === pid || next[i].includes(p),
                              )
                            : next[i].filter((p) => p !== pid);
                          setSubsets(next);
                        }}
                      />
                      {data.participants.find((p) => p.id === pid)?.name}
                    </label>
                  ))}
                </details>
              </div>
            ))}
            {preview && (
              <Player sound={library.find((s) => s.id === preview)} compact />
            )}
          </>
        ) : (
          <>
            <div className="review-banner">
              <span aria-hidden="true">✳</span>
              <h3>{name}</h3>
              <p>
                {people.length} participantes · {soundIds.length} rondas
              </p>
            </div>
            <p>
              El público elige a quien gana cada ronda. Cada victoria vale un
              punto. Los empates se resuelven con un minijuego presencial.
            </p>
            {soundIds.map((sid, i) => (
              <div className="review-row" key={i}>
                <span>Ronda {i + 1}</span>
                <strong>{library.find((s) => s.id === sid)?.name}</strong>
                <small>{(subsets?.[i] || people).length} participantes</small>
              </div>
            ))}
            <p className="notice">
              Al comenzar se fijan los participantes, los sonidos y las rondas.
              Puedes pausar y reanudar el show cuando quieras.
            </p>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {step > 0 && (
            <button
              className="btn secondary"
              onClick={() => {
                setStep(step - 1);
                setError("");
              }}
            >
              Volver
            </button>
          )}
          {step < 2 ? (
            <button className="btn" onClick={next}>
              Continuar
            </button>
          ) : (
            <>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => void persist(false)}
              >
                <Pencil size={17} /> Guardar borrador
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={() => void persist(true)}
              >
                <Play size={18} fill="currentColor" /> ¡Empezar el show!
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
