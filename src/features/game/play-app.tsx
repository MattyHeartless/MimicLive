"use client";
import { useEffect, useState } from "react";
import {
  AudioLines,
  Flag,
  Users,
  History,
  Settings2,
  X,
  VolumeX,
} from "lucide-react";
import { APP } from "@/config/app";
import { useApp } from "@/stores/use-app";
import { audio, useAudio } from "@/lib/audio/controller";
import { Participants } from "@/features/participants/participants";
import { Sounds } from "@/features/sounds/sounds";
import { Contests } from "@/features/contests/contests";
import { Game } from "./game";
import { Settings } from "@/components/ui/settings";
import { OfflineStatus } from "@/components/ui/offline";
export function PlayApp() {
  const { data, ready, error, hydrate, commit, clearError } = useApp();
  const audioError = useAudio((s) => s.error);
  const [tab, setTab] = useState("contests");
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  useEffect(() => {
    if (data) audio.configure(data.preferences);
  }, [data]);
  const active = data?.contests.find(
    (c) => c.id === data.activeContestId && c.status !== "draft",
  );
  async function open(contestId: string) {
    audio.stop();
    await commit((d) => {
      d.activeContestId = contestId;
    });
  }
  async function menu() {
    audio.stop();
    await commit((d) => {
      d.activeContestId = undefined;
    });
    setTab("contests");
  }
  if (!ready || !data)
    return (
      <main className="loading-screen" id="main">
        <span className="brand">{APP.name}</span>
        <p role="status">{error || "Preparando el escenario…"}</p>
        {error && (
          <button className="btn" onClick={() => void hydrate()}>
            Volver a intentar
          </button>
        )}
      </main>
    );
  return (
    <>
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      {active ? (
        <Game contestId={active.id} onMenu={() => void menu()} />
      ) : (
        <div className="app-shell">
          <header className="app-header">
            <a className="brand" href="/">
              {APP.name}
            </a>
            <span className="host-label">TU CENTRAL DEL RUIDO</span>
            <div className="header-right">
              <OfflineStatus />
              <button
                className="icon-btn"
                aria-label="Abrir ajustes y respaldos"
                onClick={() => setSettings(true)}
              >
                <Settings2 size={21} />
              </button>
            </div>
          </header>
          <div className="app-body">
            <nav className="app-nav" aria-label="Secciones del concurso">
              {[
                { id: "contests", name: "Concursos", icon: Flag },
                { id: "participants", name: "Participantes", icon: Users },
                { id: "sounds", name: "Sonidos", icon: AudioLines },
                { id: "history", name: "Historial", icon: History },
              ].map((t) => (
                <button
                  key={t.id}
                  className={tab === t.id ? "active" : ""}
                  aria-current={tab === t.id ? "page" : undefined}
                  onClick={() => {
                    audio.stop();
                    setTab(t.id);
                  }}
                >
                  <t.icon size={21} />
                  <span>{t.name}</span>
                </button>
              ))}
              <div className="nav-note">
                <span aria-hidden="true">✳</span>
                <p>
                  Hacer el ridículo
                  <br />
                  <strong>también es un talento.</strong>
                </p>
              </div>
            </nav>
            <main id="main" className="app-main">
              {tab === "contests" && (
                <Contests onOpen={(id) => void open(id)} />
              )}
              {tab === "participants" && <Participants />}
              {tab === "sounds" && <Sounds />}
              {tab === "history" && (
                <Contests history onOpen={(id) => void open(id)} />
              )}
            </main>
          </div>
          <footer className="app-footer">
            <span>{APP.name} · CONCURSO PRESENCIAL</span>
            <span>Hecho para escucharse. Y reírse.</span>
          </footer>
        </div>
      )}
      {settings && <Settings onClose={() => setSettings(false)} />}
      {(error || audioError) && (
        <div className="toast error" role="alert">
          <VolumeX size={20} />
          <p>{error || audioError}</p>
          <button
            className="icon-btn"
            aria-label="Cerrar aviso"
            onClick={() => {
              clearError();
              useAudio.setState({ error: "" });
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
