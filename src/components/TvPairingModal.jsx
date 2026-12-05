import { useEffect, useRef, useState } from 'react';
import { Check, KeyRound, Tv, X } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';

const PIN_LENGTH = 4;

function pairingMessage(error) {
  if (!error) return null;
  if (/expir/i.test(error)) return 'La demande a expiré. Relancez l’appairage.';
  if (/aucune demande|perdue/i.test(error)) {
    return 'La demande d’appairage a été perdue (serveur redémarré). Relancez l’appairage.';
  }
  if (/pin|refus|invalide/i.test(error)) {
    return 'Code PIN invalide. Vérifiez les 4 chiffres affichés sur la TV.';
  }
  if (/502|bad gateway/i.test(error)) {
    return 'Le serveur Orion ne répond pas (502). Vérifiez que l’API est démarrée (npm run dev), puis réessayez.';
  }
  if (/injoignable|réseau|network|fetch|failed to fetch/i.test(error)) {
    return 'TV ou serveur injoignable. Vérifiez qu’elle est allumée, sur le même réseau, et que l’API Orion tourne.';
  }
  return error;
}

function StepChip({ number, label, active, done }) {
  return (
    <span
      className={`flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-full border px-2 text-[10px] font-medium ${
        active
          ? 'border-accent bg-accent/15 text-text'
          : done
            ? 'border-accent/40 bg-accent/10 text-muted'
            : 'border-border bg-surface-2 text-muted-2'
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
          done ? 'bg-accent text-white' : active ? 'bg-accent/30 text-text' : 'bg-border text-muted'
        }`}
        aria-hidden="true"
      >
        {done ? <Check size={11} /> : number}
      </span>
      <span className="truncate">{label}</span>
    </span>
  );
}

/**
 * Appairage Philips jointSPACE en 3 étapes : allumer la TV, saisir le PIN
 * affiché, confirmer. Le flux serveur existant (requestTvPairing →
 * submitTvPin) est réutilisé tel quel.
 */
export default function TvPairingModal({ open, onClose }) {
  const pairing = useOrionStore((s) => s.tvPairing);
  const requestTvPairing = useOrionStore((s) => s.requestTvPairing);
  const submitTvPin = useOrionStore((s) => s.submitTvPin);
  const cancelTvPairing = useOrionStore((s) => s.cancelTvPairing);

  const [step, setStep] = useState('intro');
  const [digits, setDigits] = useState(['', '', '', '']);
  const inputs = useRef([]);

  const busy = pairing.phase === 'submitting';
  const pin = digits.join('');

  useEffect(() => {
    if (!open) {
      setStep('intro');
      setDigits(['', '', '', '']);
    }
  }, [open]);

  useEffect(() => {
    if (pairing.phase === 'pin' || pairing.phase === 'submitting') setStep('pin');
    else if (pairing.phase === 'done') setStep('done');
    else if (pairing.phase === 'idle' && pairing.error) setStep('intro');
  }, [pairing.phase, pairing.error]);

  useEffect(() => {
    if (open && step === 'pin') inputs.current[0]?.focus();
  }, [open, step]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        cancelTvPairing();
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, cancelTvPairing]);

  if (!open) return null;

  const close = () => {
    cancelTvPairing();
    onClose?.();
  };

  const setDigit = (index, value) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    setDigits((previous) => {
      const next = [...previous];
      next[index] = clean;
      return next;
    });
    if (clean && index < PIN_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const onDigitKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault();
      setDigits((previous) => {
        const next = [...previous];
        next[index - 1] = '';
        return next;
      });
      inputs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < PIN_LENGTH - 1) {
      event.preventDefault();
      inputs.current[index + 1]?.focus();
    }
  };

  const onPaste = (event) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH);
    if (!text) return;
    event.preventDefault();
    const next = text.split('').concat(Array(PIN_LENGTH).fill('')).slice(0, PIN_LENGTH);
    setDigits(next);
    inputs.current[Math.min(text.length, PIN_LENGTH - 1)]?.focus();
  };

  const message = pairingMessage(pairing.error);
  const stepIndex = step === 'intro' ? 0 : step === 'pin' ? 1 : 2;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-4 sm:items-center"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Appairer la TV Philips"
        className="orion-fade-in w-full max-w-md rounded-panel border border-border bg-surface p-4 shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold leading-6 text-text">Appairer la TV</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-muted">
              Une seule fois, TV allumée et sur le même réseau.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer l’appairage"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-muted transition-colors hover:text-text active:scale-95"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          <StepChip number="1" label="Allumer" active={stepIndex === 0} done={stepIndex > 0} />
          <StepChip number="2" label="Code PIN" active={stepIndex === 1} done={stepIndex > 1} />
          <StepChip number="3" label="Appairée" active={stepIndex === 2} done={false} />
        </div>

        {step === 'intro' && (
          <div className="mt-4">
            <div className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-hover">
                <Tv size={20} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[13px] font-semibold text-text">Allumez la TV</h3>
                <p className="mt-1 text-[11px] leading-5 text-muted">
                  La TV doit être réveillée et connectée au même Wi-Fi/LAN. Un code PIN à 4
                  chiffres s’affichera à l’écran à l’étape suivante.
                </p>
              </div>
            </div>

            {message && (
              <p role="alert" className="mt-3 rounded-field border border-[#f5b45355] bg-[#f5b45314] px-3 py-2 text-[11px] leading-4 text-[#f5d19b]">
                {message}
              </p>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => requestTvPairing()}
              className="mt-4 flex min-h-11 w-full items-center justify-center rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Demande en cours…' : 'Continuer'}
            </button>
          </div>
        )}

        {step === 'pin' && (
          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (pin.length === PIN_LENGTH && !busy) submitTvPin(pin);
            }}
          >
            <div className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-hover">
                <KeyRound size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[13px] font-semibold text-text">Saisissez le code affiché</h3>
                <p className="mt-1 text-[11px] leading-5 text-muted">
                  Le code à 4 chiffres est visible sur l’écran de la TV.
                </p>
              </div>
            </div>

            <div className="mt-4 flex justify-center gap-2" onPaste={onPaste}>
              {digits.map((digit, index) => (
                <input
                  // Les cases sont fixes : l'index est stable.
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                  ref={(element) => {
                    inputs.current[index] = element;
                  }}
                  value={digit}
                  onChange={(event) => setDigit(index, event.target.value)}
                  onKeyDown={(event) => onDigitKeyDown(index, event)}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={1}
                  disabled={busy}
                  aria-label={`Chiffre ${index + 1} du code PIN`}
                  className="h-14 w-14 rounded-field border border-border bg-surface-2 text-center text-[22px] font-semibold tabular-nums text-text outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/40 disabled:opacity-50"
                />
              ))}
            </div>

            {message && (
              <p role="alert" className="mt-3 rounded-field border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11px] leading-4 text-rose-200">
                {message}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={close}
                className="min-h-11 flex-1 rounded-field border border-border bg-surface-2 text-[12px] font-semibold text-muted transition-colors hover:text-text active:scale-[0.99]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy || pin.length < PIN_LENGTH}
                className="min-h-11 flex-1 rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Validation…' : 'Valider le PIN'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-4">
            <div className="flex items-start gap-3 rounded-card border border-accent/40 bg-accent/10 p-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                <Check size={21} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[13px] font-semibold text-text">TV appairée</h3>
                <p className="mt-1 text-[11px] leading-5 text-muted">
                  Orion peut maintenant piloter la TV. L’état se met à jour dans quelques
                  secondes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              className="mt-4 flex min-h-11 w-full items-center justify-center rounded-field border border-accent bg-accent text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
            >
              Terminer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
