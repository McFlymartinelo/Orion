import { useEffect, useRef, useState } from 'react';
import { CloudDownload, CloudUpload, Download, Upload } from 'lucide-react';
import {
  applyConfigSnapshot,
  collectLocalConfig,
  downloadBackup,
  importBackupText,
} from '../../utils/configBackup';
import { fetchStoredConfig, saveStoredConfig } from '../../services/configApi';

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Section « Sauvegarde » des réglages : export/import JSON local et copie
 * serveur (volume ORION_DATA_DIR) pour retrouver ses réglages entre appareils.
 */
export default function ConfigBackupSettings() {
  const fileRef = useRef(null);
  const [feedback, setFeedback] = useState(null);
  const [serverInfo, setServerInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchStoredConfig()
      .then((data) => {
        if (!cancelled) setServerInfo(data);
      })
      .catch(() => {
        if (!cancelled) setServerInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleExport = () => {
    try {
      downloadBackup(collectLocalConfig());
      setFeedback('Sauvegarde exportée.');
    } catch (err) {
      setFeedback(`Export impossible : ${err.message}`);
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      importBackupText(text);
      setFeedback('Sauvegarde importée — rechargement…');
      window.location.reload();
    } catch (err) {
      setFeedback(`Import refusé : ${err.message}`);
    }
  };

  const handleSaveServer = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await saveStoredConfig(collectLocalConfig());
      setServerInfo(saved);
      setFeedback('Configuration enregistrée sur le serveur.');
    } catch (err) {
      setFeedback(`Serveur injoignable : ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreServer = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const stored = await fetchStoredConfig();
      if (!stored?.available || !stored.config) {
        setFeedback('Aucune sauvegarde sur le serveur.');
        return;
      }
      applyConfigSnapshot(stored.config);
      setFeedback('Sauvegarde restaurée — rechargement…');
      window.location.reload();
    } catch (err) {
      setFeedback(`Restauration impossible : ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const buttonClass =
    'flex min-h-11 w-full items-center justify-center gap-2 rounded-field border border-border px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-accent-hover/60 hover:text-text disabled:cursor-wait disabled:opacity-60';

  return (
    <div className="mt-1 border-t border-border/60 pt-1">
      <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-muted-2">Sauvegarde</p>
      <div className="grid grid-cols-2 gap-1.5 px-1.5">
        <button type="button" onClick={handleExport} className={buttonClass}>
          <Download size={13} aria-hidden="true" />
          Exporter
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={buttonClass}
        >
          <Upload size={13} aria-hidden="true" />
          Importer
        </button>
        <button type="button" onClick={handleSaveServer} disabled={busy} className={buttonClass}>
          <CloudUpload size={13} aria-hidden="true" />
          Vers serveur
        </button>
        <button
          type="button"
          onClick={handleRestoreServer}
          disabled={busy || !serverInfo?.available}
          className={buttonClass}
        >
          <CloudDownload size={13} aria-hidden="true" />
          Restaurer
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportFile}
        aria-label="Fichier de sauvegarde Orion"
      />
      <p className="px-2.5 pb-1 pt-1.5 text-[10px] leading-snug text-muted-2">
        {serverInfo?.available && serverInfo.updatedAt
          ? `Sauvegarde serveur : ${DATE_FORMAT.format(new Date(serverInfo.updatedAt))}`
          : 'Aucune sauvegarde serveur.'}
        {feedback ? ` · ${feedback}` : ''}
      </p>
    </div>
  );
}
