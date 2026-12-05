import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Pause, Speaker, Volume2, X } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';

/**
 * Carte Alexa de la pièce : état, volume temporisé, pause et annonce vocale.
 */
export default function RoomAlexaCard({ device }) {
  const updateDevice = useOrionStore((s) => s.updateDevice);
  const speakAlexa = useOrionStore((s) => s.speakAlexa);
  const stopAlexa = useOrionStore((s) => s.stopAlexa);

  const [volume, setVolume] = useState(device?.volume ?? 30);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [message, setMessage] = useState('');
  const volumeTimer = useRef(null);

  useEffect(() => {
    setVolume(device?.volume ?? 30);
  }, [device?.id, device?.volume]);

  useEffect(() => {
    const timer = volumeTimer;
    return () => clearTimeout(timer.current);
  }, [device?.id]);

  useEffect(() => {
    if (!announceOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setAnnounceOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [announceOpen]);

  if (!device) return null;

  const known = !device.pending && !device.offline;
  const status = !known
    ? device.pending
      ? 'Synchronisation…'
      : 'Hors ligne'
    : device.on
      ? 'Connectée'
      : 'En veille';

  const handleVolume = (value) => {
    setVolume(value);
    clearTimeout(volumeTimer.current);
    volumeTimer.current = setTimeout(() => updateDevice(device.id, { volume: value }), 200);
  };

  const sendAnnouncement = (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    speakAlexa(device.id, text);
    setMessage('');
    setAnnounceOpen(false);
  };

  return (
    <article
      className="flex min-h-[190px] min-w-0 flex-col rounded-card border border-border bg-surface p-3"
      aria-label={`Enceinte ${device.name}`}
    >
      <div className="flex items-start gap-2">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f472b622] text-[#f472b6]"
          aria-hidden="true"
        >
          <Speaker size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className="truncate text-[13px] font-semibold text-text"
            title={device.serial ? `${device.name} · ${device.serial}` : device.name}
          >
            {device.name}
          </h3>
          <p className={`text-[11px] leading-4 ${known && device.on ? 'text-[#f7a8d0]' : 'text-muted-2'}`}>
            {status}
          </p>
        </div>
        <span
          className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
            known && device.on ? 'bg-[#f472b6] shadow-[0_0_8px_#f472b6]' : 'bg-[#3a3560]'
          }`}
          aria-hidden="true"
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Volume2 size={15} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={volume}
          onChange={(event) => handleVolume(Number(event.target.value))}
          aria-label={`Volume de ${device.name}`}
          className="h-11 min-w-0 flex-1 cursor-pointer"
          style={{ accentColor: '#f472b6' }}
        />
        <span className="w-10 shrink-0 text-right text-[11px] font-semibold tabular-nums text-text">
          {volume}&nbsp;%
        </span>
      </div>

      <div className="mt-auto flex gap-2 pt-2">
        <button
          type="button"
          onClick={() => stopAlexa(device.id)}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-field border border-border bg-surface-2 text-[11px] font-semibold text-text transition-colors hover:border-accent-hover/50 hover:bg-[#2a2450]"
        >
          <Pause size={13} aria-hidden="true" />
          Pause
        </button>
        <button
          type="button"
          onClick={() => setAnnounceOpen(true)}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-field border border-accent/60 bg-accent/15 text-[11px] font-semibold text-text transition-colors hover:bg-accent/25"
        >
          <MessageSquare size={13} aria-hidden="true" />
          Annonce…
        </button>
      </div>

      {announceOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-4 sm:items-center"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setAnnounceOpen(false);
          }}
        >
          <form
            onSubmit={sendAnnouncement}
            role="dialog"
            aria-modal="true"
            aria-label={`Annonce sur ${device.name}`}
            className="w-full max-w-sm rounded-panel border border-border bg-surface p-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-text">Annonce vocale</h3>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">
                  Message lu par {device.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                aria-label="Fermer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-muted hover:text-text"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <label htmlFor={`announce-${device.id}`} className="mt-4 block text-[11px] font-medium text-muted">
              Message
            </label>
            <input
              id={`announce-${device.id}`}
              autoFocus
              maxLength={200}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Le repas est prêt…"
              className="mt-1.5 min-h-11 w-full rounded-field border border-border bg-surface-2 px-3 text-[13px] text-text outline-none placeholder:text-muted-2 focus:border-accent-hover"
            />

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                className="min-h-11 flex-1 rounded-field border border-border bg-surface-2 text-[12px] font-semibold text-muted hover:text-text"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!message.trim()}
                className="min-h-11 flex-1 rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                Annoncer
              </button>
            </div>
          </form>
        </div>
      )}
    </article>
  );
}
