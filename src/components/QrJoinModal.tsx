import QRCode from 'qrcode';
import React, { useEffect, useState } from 'react';

interface QrJoinModalProps {
  roomCode: string;
  onClose: () => void;
}

export const QrJoinModal: React.FC<QrJoinModalProps> = ({ roomCode, onClose }) => {
  const joinUrl = `${window.location.origin}${window.location.pathname}#/join/${encodeURIComponent(roomCode)}`;
  const [svgMarkup, setSvgMarkup] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toString(joinUrl, {
      type: 'svg',
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });
    return () => {
      active = false;
    };
  }, [joinUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Join Classroom QR Code">
      <div className="modal-card qr-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-teal">Student Join Link &amp; QR</span>
            <h3>Join Live Cardiac Cycle Class</h3>
            <p className="muted-text">
              Students scan this QR code on their phone or enter the 6-character room code.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕ Close
          </button>
        </div>

        <div className="qr-room-center">
          <span className="room-pill room-pill-lg">{roomCode}</span>
        </div>

        <div className="qr-box">
          {svgMarkup ? <div dangerouslySetInnerHTML={{ __html: svgMarkup }} /> : <p className="muted-text">Generating QR…</p>}
        </div>

        <div className="inline-input-row qr-copy-row">
          <input
            id="qr-join-url"
            name="qrJoinUrl"
            type="text"
            readOnly
            value={joinUrl}
            className="text-input qr-url-input"
            aria-label="Classroom join URL"
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={handleCopy}>
            {copied ? 'Copied ✓' : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
};
