"use client";
import { useEffect, useState } from "react";
import { WifiOff, Check } from "lucide-react";
export function OfflineStatus() {
  const [status, setStatus] = useState(
    process.env.NODE_ENV !== "production"
      ? "Offline en la versión compilada"
      : "Preparando modo local",
  );
  useEffect(() => {
    let alive = true;
    if (!("serviceWorker" in navigator)) {
      queueMicrotask(() => {
        if (alive) setStatus("Modo sin conexión no disponible");
      });
      return () => {
        alive = false;
      };
    }
    if (process.env.NODE_ENV !== "production") return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      if (alive && e.data === "READY") setStatus("Listo sin conexión");
    };
    void navigator.serviceWorker
      .register("/sw.js")
      .then(async (registration) => {
        const ready = await navigator.serviceWorker.ready;
        if (ready.active) ready.active.postMessage("STATUS", [channel.port2]);
        if (registration.waiting && alive)
          setStatus("Nueva versión lista: recarga");
      })
      .catch(() => {
        if (alive) setStatus("No se pudo preparar el modo offline");
      });
    return () => {
      alive = false;
      channel.port1.close();
    };
  }, []);
  return (
    <span className="offline-status" role="status">
      {status === "Listo sin conexión" ? (
        <Check size={14} />
      ) : (
        <WifiOff size={14} />
      )}
      {status}
    </span>
  );
}
