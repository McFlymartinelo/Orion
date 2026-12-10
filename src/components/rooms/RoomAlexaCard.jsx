import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, MessageSquare, Minus, Pause, Plus, Speaker, Volume2, X } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import VolumeSlider from './VolumeSlider';

const VOLUME_PRESETS = [25, 50, 75, 100];

/**
 * Carte Alexa de la pièce : état, Ne pas déranger, volume temporisé, raccourcis
 * de volume, pause et annonce vocale.
 */
export default function RoomAlexaCard({ device }) {
  const updateDevice = useOrionStore((s) => s.updateDevice);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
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
      : 'Ne pas déranger';

  const handleVolume = (value) => {
    const next = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    setVolume(next);
    clearTimeout(volumeTimer.current);
    volumeTimer.current = setTimeout(() => updateDevice(device.id, { volume: next }), 200);
  };

  const adjustVolume = (delta) => handleVolume(volume + delta);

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
      {/* Le conteneur permet d'adapter la carte à sa largeur réelle : sur la
          tablette murale (~150 px de contenu) l'avatar et le libellé du bouton
          disparaissent au profit du nom et de l'état. */}
      <div className="orion-alexa-body flex min-h-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <span
            className="orion-alexa-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f472b622] text-[#f472b6]"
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
            <p
              className={`flex min-w-0 items-center gap-1.5 text-[11px] leading-4 ${
                !known ? 'text-muted-2' : device.on ? 'text-[#f7a8d0]' : 'text-[#f5d19b]'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  !known
                    ? 'bg-[#4a4570]'
                    : device.on
                      ? 'bg-[#f472b6] shadow-[0_0_8px_#f472b6]'
                      : 'bg-[#f5b453]'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{status}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleDevice(device.id)}
            disabled={!known}
            aria-label={
              device.on ? 'Activer le mode Ne pas déranger' : 'Désactiver le mode Ne pas déranger'
            }
            title={device.on ? 'Ne pas déranger' : 'Réactiver l’enceinte'}
            className={`orion-alexa-toggle flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 text-[10px] font-semibold uppercase tracking-wide transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
              !known
                ? 'border-border bg-surface-2 text-muted-2'
                : device.on
                  ? 'border-[#f472b666] bg-[#f472b614] text-[#f7a8d0] hover:bg-[#f472b626]'
                  : 'border-[#f5b45355] bg-[#f5b45314] text-[#f5d19b] hover:bg-[#f5b45326]'
            }`}
          >
            {device.on ? <Bell size={12} aria-hidden="true" /> : <BellOff size={12} aria-hidden="true" />}
            <span className="orion-alexa-toggle-label">{device.on ? 'Active' : 'Muet'}</span>
          </button>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-muted">
              <Volume2 size={12} aria-hidden="true" /> Volume
            </span>
            <span className="font-semibold tabular-nums text-text">{volume}&nbsp;%</span>
          </div>

          <div className="mt-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustVolume(-5)}
              disabled={!known || volume <= 0}
              aria-label="Baisser le volume"
              className="flex h-11 w-11 min-w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <VolumeSlider
              value={volume}
              onChange={handleVolume}
              disabled={!known}
              label={`Volume de ${device.name}`}
              color="#f472b6"
            />
            <button
              type="button"
              onClick={() => adjustVolume(5)}
              disabled={!known || volume >= 100}
              aria-label="Monter le volume"
              className="flex h-11 w-11 min-w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {VOLUME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleVolume(preset)}
                disabled={!known}
                aria-label={`Régler le volume à ${preset} %`}
                aria-pressed={volume === preset}
                className={`orion-alexa-preset min-h-11 rounded-field border text-[11px] font-semibold tabular-nums transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                  volume === preset
                    ? 'border-[#f472b6] bg-[#f472b624] text-text'
                    : 'border-border bg-surface-2 text-muted hover:text-text'
                }`}
              >
                {preset}&nbsp;%
              </button>
            ))}
          </div>
        </div>

        <div className="mt-auto flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => stopAlexa(device.id)}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-field border border-border bg-surface-2 text-[11px] font-semibold text-text transition-colors hover:border-accent-hover/50 hover:bg-[#2a2450]"
          >
            <Pause size={13} className="shrink-0" aria-hidden="true" />
            <span className="truncate">Pause</span>
          </button>
          <button
            type="button"
            onClick={() => setAnnounceOpen(true)}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-field border border-accent/60 bg-accent/15 text-[11px] font-semibold text-text transition-colors hover:bg-accent/25"
          >
            <MessageSquare size={13} className="shrink-0" aria-hidden="true" />
            <span className="truncate">Annonce</span>
          </button>
        </div>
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
