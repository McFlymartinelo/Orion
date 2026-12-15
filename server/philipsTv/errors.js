// Erreurs spécifiques au client Philips TV jointSPACE.

/** TV injoignable, non appairée ou réponse HTTP en échec. */
export class PhilipsTvUnavailableError extends Error {
  constructor(message, meta = {}) {
    super(message);
    this.status = meta.status ?? null;
  }
}

/** Erreur de la séquence d'appairage (PIN, refus TV…). */
export class PhilipsTvPairingError extends Error {
  constructor(message, errorId = null) {
    super(message);
    this.errorId = errorId;
  }
}
