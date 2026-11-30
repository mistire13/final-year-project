import React, { useState } from 'react';
import { portalApi, apiError } from './api';
import { PasswordInput } from './ui.web';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useLanguage } from '../context/LanguageContext';
import './journey.css';

export default function ApplicationStatus() {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setBusy(true);
    try {
      setResult(await portalApi.applicationStatus(email, password));
      setPassword('');
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const statusText = (status: string) => {
    if (isAm) {
      if (status === 'pending') return 'በግምገማ ላይ';
      if (status === 'active' || status === 'approved') return 'ጸድቋል';
      if (status === 'rejected') return 'ውድቅ ተደርጓል';
      return status;
    }
    return status === 'pending' ? 'Under review' : status;
  };

  return (
    <main className="journey j-status">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <a href="/">{isAm ? '← የአንቀልባ ዋና ገጽ' : '← Ankelba home'}</a>
        <LanguageSwitcher variant="web-pill" />
      </div>
      <span className="j-tag">{isAm ? 'የዴይኬር ማመልከቻዎ' : 'YOUR DAYCARE APPLICATION'}</span>
      <h1>{isAm ? 'የማመልከቻዎን ሁኔታ ይፈትሹ' : 'Check your application'}</h1>
      <p>
        {isAm
          ? 'ሲመዘገቡ ያስገቡትን የአስተዳዳሪ ኢሜይል እና የይለፍ ቃል ይጠቀሙ። ይህ የዴይኬር ስራ ቦታውን ሳይከፍት የማመልከቻውን ሁኔታ ያሳያል።'
          : 'Use the administrator email and password you entered when applying. This checks your application without opening a daycare session.'}
      </p>
      {error && <p role="alert" className="j-error">{error}</p>}
      {!result ? (
        <form onSubmit={check} className="j-form">
          <label>
            {isAm ? 'የአስተዳዳሪ ኢሜይል' : 'Administrator email'}
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            {dict.auth.passwordLabel}
            <PasswordInput autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button disabled={busy} className="saas-btn saas-btn-primary">
            {busy ? (isAm ? 'በመፈተሽ ላይ…' : 'Checking…') : (isAm ? 'ሁኔታውን ፈትሽ' : 'Check status')}
          </button>
        </form>
      ) : (
        <section aria-live="polite">
          <h2>{result.name}</h2>
          <strong className="j-tag">{statusText(result.status)}</strong>
          <p>
            {result.status === 'pending'
              ? (isAm ? 'ማመልከቻዎ በአስተዳደራዊ ግምገማ ላይ ነው።' : 'Your registration is under administrative review.')
              : (result.status === 'active' || result.status === 'approved')
                ? (isAm ? 'ማመልከቻዎ ጸድቋል። ዴይኬርዎን ለማዋቀር ይግቡ።' : 'Your application is approved. Sign in to set up your center.')
                : result.status === 'rejected'
                  ? result.review_reason
                  : (isAm ? 'ዴይኬርዎ በአሁኑ ጊዜ ታግዷል። የአንቀልባ ድጋፍን ያነጋግሩ።' : 'Your center is currently suspended. Contact Ankelba support.')}
          </p>
          <div className="j-actions">
            <a className="saas-btn saas-btn-primary" href="/admin/login">{isAm ? 'የዴይኬር መግቢያ' : 'Daycare login'}</a>
            <button onClick={() => setResult(null)}>{isAm ? 'ሌላ ማመልከቻ ፈትሽ' : 'Check another application'}</button>
          </div>
        </section>
      )}
    </main>
  );
}
