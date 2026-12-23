import { useEffect, useRef } from 'react';

/**
 * Feuille qui monte du bas de l'écran, à portée de pouce.
 * @param {{nom: string, onFermer: Function, children: React.ReactNode}} props
 */
export default function Feuille({ nom, onFermer, children }) {
  const cadre = useRef(null);
  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });

  useEffect(() => {
    const avant = document.activeElement;
    cadre.current?.focus();
    const surTouche = (e) => {
      if (e.key === 'Escape') fermer.current();
      if (e.key !== 'Tab') return;
      // Le clavier reste dans la feuille.
      const liste = [...cadre.current.querySelectorAll('button, input, select')].filter(
        (el) => !el.disabled
      );
      const bord = e.shiftKey ? liste[0] : liste.at(-1);
      if (document.activeElement !== bord && document.activeElement !== cadre.current) return;
      e.preventDefault();
      (e.shiftKey ? liste.at(-1) : liste[0])?.focus();
    };
    document.addEventListener('keydown', surTouche);
    return () => {
      document.removeEventListener('keydown', surTouche);
      avant?.focus?.();
    };
  }, []);

  return (
    <div
      className="r-voile r-voile-bas"
      onClick={(e) => e.target === e.currentTarget && onFermer()}
    >
      <div
        ref={cadre}
        role="dialog"
        aria-modal="true"
        aria-label={nom}
        tabIndex={-1}
        className="r-feuille"
      >
        {children}
      </div>
    </div>
  );
}
