import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Circle,
  Home,
  Keyboard,
  ListVideo,
  MonitorPlay,
  Power,
  RefreshCw,
  Send,
  Sun,
  Tv,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import { activityLabel, tvPowerLabel } from '../utils/tvFormat';
import Switch44 from './rooms/Switch44';
import TvPairingModal from './TvPairingModal';

const AMBILIGHT_COLORS = [
  { name: 'Ambre', hex: '#f5b453' },
  { name: 'Bleu', hex: '#7dd3fc' },
  { name: 'Violet', hex: '#a78bfa' },
  { name: 'Vert', hex: '#22c55e' },
  { name: 'Rouge', hex: '#ef4444' },
  { name: 'Rose', hex: '#ec4899' },
  { name: 'Blanc', hex: '#f8fafc' },
];

const SOURCES = [
  { id: 'tv', name: 'TV' },
  { id: 'hdmi-1', name: 'HDMI 1' },
  { id: 'hdmi-2', name: 'HDMI 2' },
  { id: 'hdmi-3', name: 'HDMI 3' },
  { id: 'hdmi-4', name: 'HDMI 4' },
];

const DOUBLE_PRESS_MS = 150;
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 250;

function hexToRgb(hex) {
  const value = parseInt(hex.replace('#', ''), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

/**
 * Bouton de touche : cible ≥ 44 px, retour visuel au toucher, variante accent
 * pour OK.
 */
function RemoteKey({
  label,
  onPress,
  children,
  size = 'h-12',
  accent = false,
  disabled = false,
  className = '',
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={() => onPress?.()}
      className={`flex ${size} min-w-11 shrink-0 items-center justify-center rounded-field border transition duration-100 active:scale-95 active:border-accent active:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-35 ${
        accent
          ? 'border-accent bg-accent text-white shadow-[0_0_16px_rgba(124,92,255,0.35)]'
          : 'border-border bg-surface-2 text-text'
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** Bouton maintenu (Volume ±) : répète la touche toutes les 250 ms. */
function HoldKey({ label, onStart, onStop, disabled = false, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onPointerDown={(event) => {
        event.preventDefault();
        onStart?.();
      }}
      onPointerUp={onStop}
      onPointerLeave={onStop}
      onPointerCancel={onStop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStart?.();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onStop?.();
      }}
      className="flex h-11 w-11 min-w-11 touch-none shrink-0 select-none items-center justify-center rounded-field border border-border bg-surface-2 text-text transition duration-100 active:scale-95 active:border-accent active:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function OfflinePanel({ error, onRetry }) {
  return (
    <div className="space-y-3 rounded-card border border-[#f5b45355] bg-[#f5b45310] p-4">
      <div className="flex items-center gap-2 text-[#f5d19b]">
        <WifiOff size={18} aria-hidden="true" />
        <h3 className="text-[13px] font-semibold">TV injoignable</h3>
      </div>
      <p className="text-[11px] leading-5 text-muted">
        {error || 'La TV ne répond pas sur le réseau. Elle est peut-être en veille profonde.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex min-h-11 items-center gap-2 rounded-field border border-border bg-surface-2 px-3 text-[12px] font-medium text-text transition-colors hover:border-accent-hover/60 active:scale-[0.99]"
      >
        <RefreshCw size={14} aria-hidden="true" />
        Réessayer
      </button>
    </div>
  );
}

/**
 * Panneau de télécommande Philips jointSPACE. Réutilisé tel quel dans
 * `DeviceOverlay` (plan) et dans `TvRemotePanel` (carte de la fiche Séjour).
 */
export default function TvControlWidget({ deviceId }) {
  const device = useOrionStore((s) => (deviceId ? s.devices[deviceId] : null));
  const tv = useOrionStore((s) => s.tv);
  const syncTvStatus = useOrionStore((s) => s.syncTvStatus);
  const toggleTvPower = useOrionStore((s) => s.toggleTvPower);
  const sendTvKey = useOrionStore((s) => s.sendTvKey);
  const sendTvText = useOrionStore((s) => s.sendTvText);
  const setTvVolumePercent = useOrionStore((s) => s.setTvVolumePercent);
  const setTvMuted = useOrionStore((s) => s.setTvMuted);
  const setTvSource = useOrionStore((s) => s.setTvSource);
  const setTvAmbilight = useOrionStore((s) => s.setTvAmbilight);

  const [text, setText] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [pairingOpen, setPairingOpen] = useState(false);

  // Une seule synchro au montage : un échec ne doit pas relancer la requête en
  // boucle (le slice applique en plus son anti-rebond de 5 s).
  const attemptedRef = useRef(false);
  useEffect(() => {
    if (attemptedRef.current) return;
    attemptedRef.current = true;
    if (!tv.lastSeen) syncTvStatus();
  }, [tv.lastSeen, syncTvStatus]);

  // Anti-double-envoi : 150 ms par touche.
  const lastSentRef = useRef(new Map());
  const press = useCallback(
    (key) => {
      const now = Date.now();
      const last = lastSentRef.current.get(key) ?? 0;
      if (now - last < DOUBLE_PRESS_MS) return;
      lastSentRef.current.set(key, now);
      sendTvKey(key);
    },
    [sendTvKey]
  );

  // Maintien Volume ± : première touche immédiate, puis 250 ms.
  const repeatDelay = useRef(null);
  const repeatInterval = useRef(null);
  const stopRepeat = useCallback(() => {
    clearTimeout(repeatDelay.current);
    clearInterval(repeatInterval.current);
    repeatDelay.current = null;
    repeatInterval.current = null;
  }, []);
  useEffect(() => stopRepeat, [stopRepeat]);
  const startRepeat = useCallback(
    (key) => {
      stopRepeat();
      press(key);
      repeatDelay.current = setTimeout(() => {
        repeatInterval.current = setInterval(() => press(key), REPEAT_INTERVAL_MS);
      }, REPEAT_DELAY_MS);
    },
    [press, stopRepeat]
  );

  if (!device) return null;

  const paired = Boolean(tv.paired);
  const connected = Boolean(tv.available);
  const isOn = tv.powerState === 'on';
  const volume = tv.volume;
  const percent = volume?.percent ?? 0;
  const ambilightOn = tv.ambilight?.power === 'On';
  const canAmbilight = Boolean(tv.capabilities?.ambilight);
  const canSources = Boolean(tv.capabilities?.sources);
  const sourceLabel = activityLabel(tv.activity);
  const statusText = tvPowerLabel(tv);
  const statusDetail = isOn && sourceLabel ? ` · ${sourceLabel}` : '';

  return (
    <div className="orion-fade-in flex min-h-0 flex-col gap-2.5">
      {/* État + alimentation */}
      <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-3 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-field ${
              isOn ? 'bg-accent/20 text-accent-hover' : 'bg-surface-2 text-muted-2'
            }`}
          >
            <Tv size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-text">
              {device.name || 'TV Philips'}
            </p>
            <p className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-muted">
              <span
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  isOn
                    ? 'bg-on shadow-[0_0_8px_#f5b453]'
                    : connected
                      ? 'bg-[#4a4570]'
                      : 'bg-[#f5b453]/70'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                {statusText}
                {statusDetail}
                {tv.syncing ? ' · synchro…' : ''}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => syncTvStatus({ force: true })}
            aria-label="Rafraîchir l’état de la TV"
            className="flex h-11 w-11 items-center justify-center rounded-field border border-border bg-surface-2 text-muted transition-colors hover:text-text active:scale-95"
          >
            <RefreshCw size={16} className={tv.syncing ? 'animate-spin' : ''} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toggleTvPower()}
            disabled={!paired}
            aria-label={
              isOn ? 'Mettre la TV en veille' : tv.powerState === 'standby' ? 'Allumer la TV' : 'Allumer la TV'
            }
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
              isOn
                ? 'border-accent bg-accent text-white shadow-[0_0_16px_rgba(124,92,255,0.4)]'
                : 'border-border bg-surface-2 text-muted hover:text-text'
            }`}
          >
            <Power size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!paired ? (
        <div className="rounded-card border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-[#f5d19b]">
            <WifiOff size={18} aria-hidden="true" />
            <h3 className="text-[13px] font-semibold">TV non appairée</h3>
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-muted">
            Un appairage unique est nécessaire pour piloter la TV depuis Orion.
          </p>
          <button
            type="button"
            onClick={() => setPairingOpen(true)}
            className="mt-3 flex min-h-11 w-full items-center justify-center rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
          >
            Appairer la TV
          </button>
        </div>
      ) : !connected ? (
        <OfflinePanel error={tv.error} onRetry={() => syncTvStatus({ force: true })} />
      ) : (
        <div className="grid min-h-0 gap-2 lg:grid-cols-[204px_minmax(0,1fr)]">
          {/* Colonne gauche : D-pad + touches de navigation */}
          <div className="flex flex-col items-center gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              <span aria-hidden="true" />
              <RemoteKey label="Haut" size="h-16 w-16" onPress={() => press('CursorUp')}>
                <ArrowUp size={22} aria-hidden="true" />
              </RemoteKey>
              <span aria-hidden="true" />

              <RemoteKey label="Gauche" size="h-16 w-16" onPress={() => press('CursorLeft')}>
                <ArrowLeft size={22} aria-hidden="true" />
              </RemoteKey>
              <RemoteKey
                label="OK"
                size="h-16 w-16"
                accent
                onPress={() => press('Confirm')}
              >
                <Circle size={16} fill="currentColor" aria-hidden="true" />
              </RemoteKey>
              <RemoteKey label="Droite" size="h-16 w-16" onPress={() => press('CursorRight')}>
                <ArrowRight size={22} aria-hidden="true" />
              </RemoteKey>

              <span aria-hidden="true" />
              <RemoteKey label="Bas" size="h-16 w-16" onPress={() => press('CursorDown')}>
                <ArrowDown size={22} aria-hidden="true" />
              </RemoteKey>
              <span aria-hidden="true" />
            </div>

            <div className="grid w-full grid-cols-4 gap-1">
              <RemoteKey label="Retour" onPress={() => press('Back')}>
                <ArrowLeft size={18} aria-hidden="true" />
              </RemoteKey>
              <RemoteKey label="Accueil" onPress={() => press('Home')}>
                <Home size={18} aria-hidden="true" />
              </RemoteKey>
              <RemoteKey label="Sources" onPress={() => press('Source')}>
                <ListVideo size={18} aria-hidden="true" />
              </RemoteKey>
              <RemoteKey label="Lecture / pause" onPress={() => press('PlayPause')}>
                <MonitorPlay size={18} aria-hidden="true" />
              </RemoteKey>
            </div>
          </div>

          {/* Colonne droite : volume, chaînes, sources, Ambilight, clavier */}
          <div className="flex min-h-0 flex-col gap-2">
            <div className="rounded-card border border-border bg-surface p-2">
              <div className="mb-0.5 flex items-center justify-between">
                <h3 className="text-[12px] font-semibold text-text">Volume</h3>
                <span className="text-[12px] font-semibold tabular-nums text-muted">
                  {volume ? `${percent}\u00A0%` : '—'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTvMuted()}
                  disabled={!isOn || !volume}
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
                  disabled={!isOn || !volume}
                  onChange={(event) => setTvVolumePercent(Number(event.target.value))}
                  aria-label="Volume de la TV"
                  className="h-11 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ accentColor: '#7c5cff' }}
                />
                <HoldKey
                  label="Baisser le volume"
                  disabled={!isOn || !volume}
                  onStart={() => startRepeat('VolumeDown')}
                  onStop={stopRepeat}
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </HoldKey>
                <HoldKey
                  label="Monter le volume"
                  disabled={!isOn || !volume}
                  onStart={() => startRepeat('VolumeUp')}
                  onStop={stopRepeat}
                >
                  <ChevronUp size={18} aria-hidden="true" />
                </HoldKey>
              </div>
            </div>

            <div className="rounded-card border border-border bg-surface p-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12px] font-semibold text-text">Chaînes</h3>
                <div className="flex gap-1.5">
                  <RemoteKey
                    label="Chaîne précédente"
                    size="h-11 w-11"
                    disabled={!isOn}
                    onPress={() => press('ChannelStepDown')}
                  >
                    <ChevronDown size={18} aria-hidden="true" />
                  </RemoteKey>
                  <RemoteKey
                    label="Chaîne suivante"
                    size="h-11 w-11"
                    disabled={!isOn}
                    onPress={() => press('ChannelStepUp')}
                  >
                    <ChevronUp size={18} aria-hidden="true" />
                  </RemoteKey>
                  <button
                    type="button"
                    onClick={() => setKeyboardOpen((value) => !value)}
                    aria-expanded={keyboardOpen}
                    aria-label="Afficher le clavier"
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-field border border-border bg-surface-2 px-2 text-[11px] font-medium text-text transition-colors hover:border-accent-hover/60 active:scale-95"
                  >
                    <Keyboard size={15} aria-hidden="true" />
                    Clavier
                  </button>
                </div>
              </div>
              {keyboardOpen && (
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!text.trim() || !isOn) return;
                    sendTvText(text.trim());
                    setText('');
                  }}
                >
                  <input
                    type="text"
                    value={text}
                    disabled={!isOn}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Texte au champ actif…"
                    aria-label="Texte à envoyer à la TV"
                    className="min-h-11 min-w-0 flex-1 rounded-field border border-border bg-surface-2 px-3 text-[12px] text-text outline-none placeholder:text-muted-2 focus:border-accent disabled:opacity-40"
                  />
                  <button
                    type="submit"
                    disabled={!isOn || !text.trim()}
                    aria-label="Envoyer le texte"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-accent bg-accent text-white transition-colors hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send size={16} aria-hidden="true" />
                  </button>
                </form>
              )}
            </div>

            {canSources && (
              <div className="rounded-card border border-border bg-surface p-2">
                <h3 className="mb-1 text-[12px] font-semibold text-text">Sources</h3>
                <div className="grid grid-cols-5 gap-1">
                  {SOURCES.map((source) => (
                    <button
                      key={source.id}
                      type="button"
                      disabled={!isOn}
                      onClick={() => setTvSource(source.id)}
                      className="min-h-11 rounded-field border border-border bg-surface-2 px-1 text-[10px] font-medium text-text transition-colors hover:border-accent-hover/60 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {source.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canAmbilight && (
              <div className="rounded-card border border-border bg-surface p-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sun size={15} className="text-on" aria-hidden="true" />
                    <h3 className="text-[12px] font-semibold text-text">Ambilight</h3>
                  </div>
                  <Switch44
                    on={ambilightOn}
                    disabled={!isOn}
                    label={ambilightOn ? 'Éteindre l’Ambilight' : 'Allumer l’Ambilight'}
                    onClick={() => setTvAmbilight({ power: ambilightOn ? 'Off' : 'On' })}
                  />
                </div>

                <div className="mt-1 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={!isOn}
                    onClick={() => setTvAmbilight({ power: 'On', mode: 'internal' })}
                    aria-pressed={tv.ambilight?.mode === 'internal'}
                    className={`min-h-11 rounded-field border text-[11px] font-medium transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                      tv.ambilight?.mode === 'internal'
                        ? 'border-accent bg-accent/20 text-text'
                        : 'border-border bg-surface-2 text-muted hover:text-text'
                    }`}
                  >
                    Suivre la vidéo
                  </button>
                  <button
                    type="button"
                    disabled={!isOn}
                    onClick={() => setTvAmbilight({ power: 'On', mode: 'manual' })}
                    aria-pressed={tv.ambilight?.mode === 'manual'}
                    className={`min-h-11 rounded-field border text-[11px] font-medium transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                      tv.ambilight?.mode === 'manual'
                        ? 'border-accent bg-accent/20 text-text'
                        : 'border-border bg-surface-2 text-muted hover:text-text'
                    }`}
                  >
                    Couleur fixe
                  </button>
                </div>

                <div className="mt-1.5 flex flex-wrap gap-1">
                  {AMBILIGHT_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      disabled={!isOn}
                      aria-label={`Ambilight ${color.name}`}
                      title={color.name}
                      onClick={() =>
                        setTvAmbilight({
                          power: 'On',
                          mode: 'manual',
                          color: hexToRgb(color.hex),
                        })
                      }
                      className="h-10 w-10 shrink-0 rounded-full border border-border transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      style={{ backgroundColor: color.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {tv.error && connected && (
        <p className="px-1 text-[11px] text-[#f5d19b]">{tv.error}</p>
      )}

      <TvPairingModal open={pairingOpen} onClose={() => setPairingOpen(false)} />
    </div>
  );
}
