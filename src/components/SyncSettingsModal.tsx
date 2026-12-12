import React, { useState } from 'react';
import {
  clearFirebaseConfig,
  getFirebaseConfig,
  getInstructorPasscode,
  saveFirebaseConfig,
  saveInstructorPasscode,
} from '../classroom/syncConfig';

interface SyncSettingsModalProps {
  onClose: () => void;
  onReconnect: () => void;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({ onClose, onReconnect }) => {
  const existingCfg = getFirebaseConfig();
  const [configText, setConfigText] = useState(existingCfg ? JSON.stringify(existingCfg, null, 2) : '');
  const [passcode, setPasscode] = useState(getInstructorPasscode());
  const [statusMsg, setStatusMsg] = useState('');

  const handleSave = () => {
    saveInstructorPasscode(passcode);
    const trimmed = configText.trim();
    if (!trimmed) {
      clearFirebaseConfig();
      setStatusMsg('Saved! Using zero-config Local Multi-Tab Sync.');
      onReconnect();
      return;
    }
    try {
      const normalized = trimmed
        .replace(/const\s+\w+\s*=\s*/, '')
        .replace(/;$/, '')
        .replace(/([{,]\s*)([A-Za-z0-9_]+)\s*:/g, '$1"$2":')
        .replace(/'/g, '"');
      const parsed = JSON.parse(normalized);
      if (!parsed.apiKey || !parsed.databaseURL || !parsed.projectId) {
        setStatusMsg('Config must include apiKey, databaseURL, and projectId.');
        return;
      }
      saveFirebaseConfig(parsed);
      setStatusMsg('Firebase config saved! Reconnecting room…');
      onReconnect();
    } catch {
      setStatusMsg('Could not parse Firebase config JSON.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Classroom Sync Settings">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-blue">Instructor Settings</span>
            <h3>Classroom Sync &amp; Passcode</h3>
            <p className="muted-text">
              Local Multi-Tab Sync works automatically on one machine. Paste a free Firebase Realtime Database config below to sync across phones and laptops.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕ Close
          </button>
        </div>

        <div className="settings-field">
          <label htmlFor="sync-passcode-input" className="kv-label">
            Instructor Passcode
          </label>
          <input
            id="sync-passcode-input"
            name="instructorPasscode"
            type="text"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="text-input"
          />
        </div>

        <div className="settings-field">
          <label htmlFor="firebase-config-textarea" className="kv-label">
            Firebase Config JSON (Optional)
          </label>
          <textarea
            id="firebase-config-textarea"
            name="firebaseConfig"
            rows={5}
            value={configText}
            onChange={(e) => setConfigText(e.target.value)}
            placeholder={'{\n  "apiKey": "...",\n  "databaseURL": "https://your-project-default-rtdb.firebaseio.com",\n  "projectId": "..."\n}'}
            className="textarea-input"
          />
        </div>

        {statusMsg && <div className="teaching-callout neutral">{statusMsg}</div>}

        <div className="toolbar-actions">
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Save &amp; Apply
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setConfigText('');
              clearFirebaseConfig();
              setStatusMsg('Switched to Local Multi-Tab Sync.');
              onReconnect();
            }}
          >
            Use Local Multi-Tab Sync
          </button>
        </div>
      </div>
    </div>
  );
};
