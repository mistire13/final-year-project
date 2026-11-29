import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { getApiBaseUrl } from '../utils/host';
import { Button, Card, PasswordInput } from './ui.web';
import { emailError, useEmailAccount } from '../hooks/useEmailAccount';
import { portalClient } from './api';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { getActiveLocale } from '../i18n';
import './portal.css';
// Public recovery never reads a parent, staff or operator session token.
const publicClient = axios.create({ baseURL: getApiBaseUrl(), timeout: 15000, withCredentials: false });
publicClient.interceptors.request.use((config) => {
  if (config.headers) config.headers['Accept-Language'] = getActiveLocale();
  return config;
});
export default function EmailAccess({ purpose }: { purpose: 'reset' | 'verify' }) {
  const { dict } = useLanguage();
  const [email, setEmail] = useState('');
  const [requestId, setRequestId] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(c => c - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  const perform = async (action: () => Promise<void>) => { setBusy(true); setError(''); setMessage(''); try { await action(); } catch (e) { setError(emailError(e)); } finally { setBusy(false); } };
  const send = () => perform(async () => {
    const { data } = await publicClient.post('/email/request-code', { email: email.trim(), purpose });
    setRequestId(data.request_id); setCode(''); setCooldown(data.resend_after); setMessage(data.message);
  });
  const verify = () => perform(async () => {
    if (purpose === 'reset' && password !== confirm) throw Error(dict.emailAccess.passwordsMustMatch);
    const { data } = await publicClient.post('/email/confirm-code', { request_id: requestId, email: email.trim().toLowerCase(), code, ...(purpose === 'reset' ? { new_password: password } : {}) });
    setPassword(''); setConfirm(''); setCode(''); setDone(true); setMessage(data.message);
  });
  return <main className="ankelba-portal email-access">
    <Card title={purpose === 'reset' ? dict.emailAccess.resetTitle : dict.emailAccess.verifyTitle} action={<LanguageSwitcher variant="web-pill" />}>
      {!done && <form onSubmit={event => { event.preventDefault(); void (requestId ? verify() : send()); }}>
        <label>{dict.emailAccess.emailLabel}<input type="email" autoComplete="email" required value={email} readOnly={!!requestId} onChange={e => setEmail(e.target.value)} /></label>
        {requestId && <>
          <label>{dict.emailAccess.codeLabel}<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value)} /></label>
          <p>{dict.emailAccess.codeExpires}</p>
          {purpose === 'reset' && <>
            <label>{dict.emailAccess.newPassword}<PasswordInput autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)} /></label>
            <label>{dict.emailAccess.confirmPassword}<PasswordInput autoComplete="new-password" minLength={12} maxLength={72} required value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
          </>}
        </>}
        <Button type="submit" disabled={busy || (!requestId && !!cooldown)}>{busy ? dict.emailAccess.pleaseWait : !requestId ? cooldown ? `${cooldown}s` : dict.emailAccess.sendCode : purpose === 'reset' ? dict.emailAccess.resetTitle : dict.emailAccess.confirmCode}</Button>
        {requestId && <div className="email-actions">
          <Button disabled={busy || !!cooldown} variant="secondary" onClick={send}>{cooldown ? `${cooldown}s` : dict.emailAccess.resendCode}</Button>
          <Button disabled={busy} variant="secondary" onClick={() => { setRequestId(''); setCode(''); setMessage(''); }}>{dict.emailAccess.changeEmail}</Button>
        </div>}
      </form>}
      {error && <div className="p-error" role="alert">{error}</div>}
      {message && <p role="status">{message}</p>}
      <footer className="email-actions"><a href="/admin/login">{dict.landing.navPortal}</a><a href="/app">{dict.portal.topbar.parentApp}</a><a href="/platform/login">{dict.emailAccess.superAdminLink}</a></footer>
    </Card>
  </main>;
}
export function EmailSettings() {
  const { dict } = useLanguage();
  const email = useEmailAccount(portalClient);
  return <Card title={dict.emailAccess.emailNotifications}>
    {email.account && <>
      <p>{email.account.email} · {email.account.verified ? dict.emailAccess.verified : dict.emailAccess.notVerified}</p>
      {!email.account.verified && <>
        <Button disabled={email.busy || !!email.cooldown} onClick={email.send}>{email.cooldown ? `${email.cooldown}s` : email.requestId ? dict.emailAccess.resendCode : dict.emailAccess.verifyTitle}</Button>
        {email.requestId && <form className="email-verification-form" onSubmit={e => { e.preventDefault(); void email.verify(); }}>
          <label>{dict.emailAccess.codeLabel}<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={email.code} onChange={e => email.setCode(e.target.value)} /></label>
          <Button type="submit" disabled={email.busy}>{dict.emailAccess.confirmCode}</Button>
        </form>}
      </>}
      <div className="email-actions"><Button variant="secondary" disabled={email.busy} onClick={email.toggle}>{email.account.email_updates ? dict.emailAccess.turnOffEmails : dict.emailAccess.turnOnEmails}</Button></div>
    </>}
    {email.error && <><div className="p-error" role="alert">{email.error}</div>{!email.account && <Button disabled={email.busy} onClick={email.reload}>{dict.common.retry}</Button>}</>}
    {email.message && <p role="status">{email.message}</p>}
  </Card>;
}
