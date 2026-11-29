import React, { useState } from 'react';
import { apiError, portalApi } from './api';
import { useLanguage } from '../context/LanguageContext';

export default function ReceiptReference({ id, token, onReference }: { id: string; token: string; onReference: (value: string) => void }) {
  const { dict } = useLanguage();
  const rr = dict.receiptRef;
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [candidates, setCandidates] = useState<string[]>([]);
  const read = async (file?: File) => {
    if (!file) return;
    setMessage(''); setCandidates([]);
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3 * 1024 * 1024) { setMessage(rr.chooseValidImage); return; }
    setBusy(true);
    try {
      const result = await portalApi.extractReceiptReference(id, token, file);
      const found = Array.isArray(result.candidates) ? result.candidates.filter((value: unknown): value is string => typeof value === 'string') : [];
      setCandidates(found);
      if (found.length === 1) { onReference(found[0]); setMessage(rr.checkExtracted); }
      else if (!found.length) setMessage(rr.noneRecognized);
      else setMessage(rr.chooseExtracted);
    } catch (error) { setMessage(`${apiError(error)} ${rr.enterManuallySuffix}`); }
    finally { setBusy(false); }
  };
  return (
    <div>
      <label>
        {rr.screenshotLabel}
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={busy}
          onChange={event => {
            void read(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </label>
      {busy && <p role="status">{rr.readingScreenshot}</p>}
      {message && <p role="status">{message}</p>}
      {candidates.length > 1 && (
        <label>
          {rr.recognizedLabel}
          <select defaultValue="" onChange={event => onReference(event.target.value)}>
            <option value="">{rr.selectReference}</option>
            {candidates.map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="j-muted">
        {rr.suggestOnlyHint}
      </p>
    </div>
  );
}
