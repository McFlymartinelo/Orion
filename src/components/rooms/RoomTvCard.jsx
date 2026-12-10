import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MonitorPlay,
  Power,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { AMBILIGHT_COLORS, hexToRgb } from '../../data/tvAmbilight';
import { activityLabel, tvPowerLabel } from '../../utils/tvFormat';
import Switch44 from './Switch44';
import VolumeSlider from './VolumeSlider';
import TvPairingModal from '../TvPairingModal';
import TvRemotePanel from '../TvRemotePanel';

/** Touche rapide de la carte TV (44 px, icône + libellé court). */
function QuickKey({ label, onClick, disabled = false, accent = false, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-11 items-center justify-center gap-1 rounded-field border text-[11px] font-semibold transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
        accent
          ? 'border-accent/70 bg-accent/15 text-text hover:bg-accent/25'
          : 'border-border bg-surface-2 text-text hover:border-accent-hover/60'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Carte TV de la fiche Séjour : état, alimentation, volume, Ambilight et accès
 * à la télécommande. TV non appairée → uniquement le bouton d'appairage.
 */
export default function RoomTvCard({ device }) {
  const tv = useOrionStore((s) => s.tv);
  const devices = useOrionStore((s) => s.devices);
  const syncTvStatus = useOrionStore((s) => s.syncTvStatus);
  const toggleTvPower = useOrionStore((s) => s.toggleTvPower);
  const sendTvKey = useOrionStore((s) => s.sendTvKey);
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
        <div className="mt-2 flex flex-1 flex-col gap-2">
          <div className="flex items-center gap-1.5">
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
            <VolumeSlider
              value={percent}
              onChange={setTvVolumePercent}
              disabled={!on || !volume}
              label="Volume de la TV"
            />
            <span className="w-10 shrink-0 text-right text-[11px] font-semibold tabular-nums text-text">
              {volume ? `${percent}\u00A0%` : '—'}
            </span>
          </div>

          <div className="grid flex-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                <QuickKey
                  label="Chaîne précédente"
                  disabled={!on}
                  onClick={() => sendTvKey('ChannelStepDown')}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Chaîne −
                </QuickKey>
                <QuickKey
                  label="Lecture / pause"
                  accent
                  disabled={!on}
                  onClick={() => sendTvKey('PlayPause')}
                >
                  <MonitorPlay size={16} aria-hidden="true" />
                  Lecture
                </QuickKey>
                <QuickKey
                  label="Chaîne suivante"
                  disabled={!on}
                  onClick={() => sendTvKey('ChannelStepUp')}
                >
                  Chaîne +
                  <ChevronRight size={16} aria-hidden="true" />
                </QuickKey>
              </div>

              <button
                type="button"
                onClick={() => setRemoteOpen(true)}
                className="mt-auto flex min-h-11 w-full items-center justify-center gap-2 rounded-field border border-border bg-surface-2 text-[12px] font-semibold text-text transition-colors hover:border-accent-hover/60 active:scale-[0.99]"
              >
                <Tv size={15} aria-hidden="true" />
                Télécommande
              </button>
            </div>

            <div className="flex flex-col rounded-field bg-surface-2/60 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-text">Ambilight</span>
                <Switch44
                  on={ambilightOn}
                  disabled={!on}
                  label={ambilightOn ? 'Éteindre l’Ambilight' : 'Allumer l’Ambilight'}
                  onClick={() => setTvAmbilight({ power: ambilightOn ? 'Off' : 'On' })}
                />
              </div>
              <div className="mt-auto">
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
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {AMBILIGHT_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      disabled={!on}
                      aria-label={`Ambilight ${color.name}`}
                      title={color.name}
                      onClick={() =>
                        setTvAmbilight({
                          power: 'On',
                          mode: 'manual',
                          color: hexToRgb(color.hex),
                        })
                      }
                      className="h-9 w-9 shrink-0 rounded-full border border-white/20 transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      style={{ backgroundColor: color.hex }}
                    />
                  ))}
                </div>
              </div>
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
