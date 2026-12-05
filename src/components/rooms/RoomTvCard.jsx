import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Power, Tv, Volume2, VolumeX } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { activityLabel, tvPowerLabel } from '../../utils/tvFormat';
import Switch44 from './Switch44';
import TvPairingModal from '../TvPairingModal';
import TvRemotePanel from '../TvRemotePanel';

/**
 * Carte TV de la fiche Séjour : état, alimentation, volume, Ambilight et accès
 * à la télécommande. TV non appairée → uniquement le bouton d'appairage.
 */
export default function RoomTvCard({ device }) {
  const tv = useOrionStore((s) => s.tv);
  const devices = useOrionStore((s) => s.devices);
  const syncTvStatus = useOrionStore((s) => s.syncTvStatus);
  const toggleTvPower = useOrionStore((s) => s.toggleTvPower);
  const setTvVolumePercent = useOrionStore((s) => s.setTvVolumePercent);
  const setTvMuted = useOrionStore((s) => s.setTvMuted);
  const setTvAmbilight = useOrionStore((s) => s.setTvAmbilight);

  const [remoteOpen, setRemoteOpen] = useState(false);
  const [pairingOpen, setPairingOpen] = useState(false);

  const attemptedRef = useRef(false);
  useEffect(() => {
    if (attemptedRef.current) return;
    attemptedRef.current = true;
    if (!tv.lastAttempt) syncTvStatus();
  }, [tv.lastAttempt, syncTvStatus]);

  if (!device) return null;

  const paired = Boolean(tv.paired);
  const on = tv.powerState === 'on';
  const available = Boolean(tv.available);
  const volume = tv.volume;
  const percent = volume?.percent ?? 0;
  const ambilightOn = tv.ambilight?.power === 'On';
  const source = activityLabel(tv.activity);
  const status = tvPowerLabel(tv);

  // Ne lie pas la prise à la TV : la prise « Ensemble TV » alimente aussi la
  // cave à vin. On se contente d'avertir si elle est coupée.
  const tvPlug =
    devices['tplink-tv'] ??
    Object.values(devices).find(
      (item) => item.type === 'tplink' && /ensemble tv|cave à vin/i.test(item.name)
    );
  const plugCut = Boolean(tvPlug && tvPlug.on === false);

  return (
    <article
      className={`flex min-h-[190px] min-w-0 flex-col rounded-card border border-border bg-surface p-3 ${
        paired ? 'sm:col-span-2 lg:col-span-2' : ''
      }`}
      aria-label="TV Philips"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-field bg-surface-2 text-accent-hover">
            <Tv size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[13px] font-semibold text-text" title={device.name}>
              {device.name}
            </h3>
            <p className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-muted">
              <span
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  on
                    ? 'bg-on shadow-[0_0_8px_#f5b453]'
                    : available
                      ? 'bg-[#4a4570]'
                      : 'bg-[#f5b453]/70'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                {status}
                {on && source ? ` · ${source}` : ''}
                {tv.syncing ? ' · synchro…' : ''}
              </span>
            </p>
          </div>
        </div>

        {paired && (
          <button
            type="button"
            onClick={() => toggleTvPower()}
            aria-label={on ? 'Mettre la TV en veille' : 'Allumer la TV'}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
              on
                ? 'border-accent bg-accent text-white shadow-[0_0_16px_rgba(124,92,255,0.4)]'
                : 'border-border bg-surface-2 text-muted hover:text-text'
            }`}
          >
            <Power size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      {!paired ? (
        <div className="mt-3 flex flex-1 flex-col justify-center gap-2 rounded-field bg-surface-2/60 p-3">
          <p className="text-[11px] leading-5 text-muted">
            Appairez la TV une seule fois pour piloter l’alimentation, le volume et
            l’Ambilight depuis Orion.
          </p>
          <button
            type="button"
            onClick={() => setPairingOpen(true)}
            className="flex min-h-11 w-full items-center justify-center rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
          >
            Appairer la TV
          </button>
        </div>
      ) : (
        <div className="mt-2 grid flex-1 gap-2 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTvMuted()}
                disabled={!on || !volume}
                aria-label={volume?.muted ? 'Rétablir le son' : 'Couper le son'}
                className={`flex h-11 w-11 min-w-11 shrink-0 items-center justify-center rounded-field border transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                  volume?.muted
                    ? 'border-[#f5b45388] bg-[#f5b45318] text-[#f5d19b]'
                    : 'border-border bg-surface-2 text-text'
                }`}
              >
                {volume?.muted ? (
                  <VolumeX size={18} aria-hidden="true" />
                ) : (
                  <Volume2 size={18} aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={percent}
                disabled={!on || !volume}
                onChange={(event) => setTvVolumePercent(Number(event.target.value))}
                aria-label="Volume de la TV"
                className="h-11 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                style={{ accentColor: '#7c5cff' }}
              />
              <span className="w-9 shrink-0 text-right text-[11px] font-semibold tabular-nums text-text">
                {volume ? `${percent}\u00A0%` : '—'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRemoteOpen(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-field border border-border bg-surface-2 text-[12px] font-semibold text-text transition-colors hover:border-accent-hover/60 active:scale-[0.99]"
            >
              <Tv size={15} aria-hidden="true" />
              Télécommande
            </button>
          </div>

          <div className="rounded-field bg-surface-2/60 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-text">Ambilight</span>
              <Switch44
                on={ambilightOn}
                disabled={!on}
                label={ambilightOn ? 'Éteindre l’Ambilight' : 'Allumer l’Ambilight'}
                onClick={() => setTvAmbilight({ power: ambilightOn ? 'Off' : 'On' })}
              />
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!on}
                onClick={() => setTvAmbilight({ power: 'On', mode: 'internal' })}
                aria-pressed={tv.ambilight?.mode === 'internal'}
                className={`min-h-11 rounded-field border text-[11px] font-medium transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                  tv.ambilight?.mode === 'internal'
                    ? 'border-accent bg-accent/20 text-text'
                    : 'border-border bg-surface text-muted hover:text-text'
                }`}
              >
                Suivre la vidéo
              </button>
              <button
                type="button"
                disabled={!on}
                onClick={() => setTvAmbilight({ power: 'On', mode: 'manual' })}
                aria-pressed={tv.ambilight?.mode === 'manual'}
                className={`min-h-11 rounded-field border text-[11px] font-medium transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                  tv.ambilight?.mode === 'manual'
                    ? 'border-accent bg-accent/20 text-text'
                    : 'border-border bg-surface text-muted hover:text-text'
                }`}
              >
                Couleur fixe
              </button>
            </div>
          </div>
        </div>
      )}

      {plugCut && (
        <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-4 text-[#f5d19b]">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
          Prise du meuble TV coupée : la TV ne peut pas s’allumer
        </p>
      )}

      <TvPairingModal open={pairingOpen} onClose={() => setPairingOpen(false)} />
      <TvRemotePanel open={remoteOpen} onClose={() => setRemoteOpen(false)} />
    </article>
  );
}
