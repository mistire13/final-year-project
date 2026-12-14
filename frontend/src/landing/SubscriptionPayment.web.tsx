import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiError, portalApi } from '../portal/api';
import ReceiptReference from '../portal/ReceiptReference.web';
import { Cycle, PackageOffer, priceLabel } from '../portal/subscriptions';
import { useLanguage } from '../context/LanguageContext';
import { translateStatus } from '../i18n';
import VeritasReceiptDetails, { PaymentVerificationInfo } from '../portal/VeritasReceiptDetails.web';
import LottieVerified from './LottieVerified.web';
import { canCancelPaymentSession } from './paymentSession';
import ContactAdminModal, { ContactAdminContext } from './ContactAdminModal.web';

export type PaymentSession = {
  id: string;
  token: string;
  status: string;
  terms: any;
  email?: string;
  recipient?: any;
  recipient_name?: string;
  recipient_institution?: string;
  expires_at?: string;
  provider?: string;
  payment_reference?: string;
  server_time?: string;
  verification?: PaymentVerificationInfo;
  failed_attempts?: number;
  max_auto_attempts?: number;
  message?: string;
};

const storageKey = 'ankelba_application_payment';

export function clearApplicationPayment() {
  try {
    window.sessionStorage.removeItem(storageKey);
    window.sessionStorage.removeItem('ankelba_payment_resume');
  } catch { }
}

export default function SubscriptionPayment({ onPaid, onManualReviewReady, resume, selection, prefilledEmail, onBackToForm, onSession, onBusyChange }: {
  onPaid: (value: PaymentSession) => void;
  onManualReviewReady?: (value: PaymentSession) => void;
  resume?: { id: string; token: string } | null;
  selection?: { offer: PackageOffer; cycle: Cycle };
  prefilledEmail?: string;
  onBackToForm?: () => void;
  onSession?: (value: PaymentSession | null) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { dict, locale } = useLanguage();
  const co = dict.checkout;
  const [email, setEmail] = useState(prefilledEmail || '');
  const [session, setSession] = useState<PaymentSession | null>(null);
  const [reference, setReference] = useState('');
  const [suffix, setSuffix] = useState('');
  const [bank, setBank] = useState('cbe');
  const [accounts, setAccounts] = useState<{ provider: string; institution: string; account_holder: string; account_number: string }[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState('');
  const [accountsAttempt, setAccountsAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [restartAcknowledged, setRestartAcknowledged] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoreMissing, setRestoreMissing] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [copiedField, setCopiedField] = useState<'amount' | 'account' | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelAck, setCancelAck] = useState(false);
  const [contactContext, setContactContext] = useState<ContactAdminContext | null>(null);
  const requestInFlight = useRef(false);
  const errorNotice = useRef<HTMLParagraphElement>(null);
  const recoverySession = useRef<{ id: string; token: string } | null>(null);
  useEffect(() => {
    let active = true;
    setAccountsLoading(true);
    setAccountsError('');
    portalApi.publicPaymentSettings().then((value: any) => {
      if (!active) return;
      const all = Array.isArray(value?.accounts) ? value.accounts.filter((item: any) => ['telebirr', 'cbe', 'abyssinia'].includes(item.provider)) : [];
      setAccounts(all);
      setBank(prev => all.some((item: any) => item.provider === prev) ? prev : all[0]?.provider || 'cbe');
    }).catch(reason => {
      if (active) setAccountsError(apiError(reason));
    }).finally(() => {
      if (active) setAccountsLoading(false);
    });
    return () => { active = false; };
  }, [accountsAttempt]);


  useEffect(() => {
    if (!error) return;
    errorNotice.current?.focus({ preventScroll: true });
    errorNotice.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  useEffect(() => {
    let recovery = resume;
    setRestoreMissing(false);
    try {
      if (!recovery) {
        const savedRecovery = window.sessionStorage.getItem('ankelba_payment_resume');
        if (savedRecovery) recovery = JSON.parse(savedRecovery);
      }
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved && !recovery) {
        const parsed = JSON.parse(saved);
        setSession(parsed);
        if (parsed?.id && parsed?.token && (!parsed.status || parsed.status === 'pending')) {
          portalApi.paymentIntentStatus(parsed.id, parsed.token).then(value => {
            const fresh = { ...parsed, ...value, token: parsed.token };
            setSession(fresh);
            try { window.sessionStorage.setItem(storageKey, JSON.stringify(fresh)); } catch { }
          }).catch(reason => { if (reason?.response?.status === 404) setRestoreMissing(true); });
        }
      }
    } catch {
      clearApplicationPayment();
    }
    if (recovery) {
      const { id, token } = recovery;
      recoverySession.current = recovery;
      setBusy(true);
      setError('');
      portalApi.paymentIntentStatus(id, token).then(value => {
        const restored = { ...value, token };
        setSession(restored);
        try {
          window.sessionStorage.setItem(storageKey, JSON.stringify(restored));
          window.sessionStorage.removeItem('ankelba_payment_resume');
        } catch { }
      }).catch(e => { setError(apiError(e)); if (e?.response?.status === 404) setRestoreMissing(true); }).finally(() => setBusy(false));
    }
  }, [resume, restoreAttempt]);

  useEffect(() => {
    if (session) onSession?.(session);
  }, [session, onSession]);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    if (!session || !session.expires_at || session.status === 'verified' || session.status === 'consumed') {
      setTimeLeft(null);
      return;
    }
    const computeSeconds = () => {
      const expiresMs = new Date(session.expires_at!).getTime();
      const nowMs = Date.now();
      return Math.max(0, Math.ceil((expiresMs - nowMs) / 1000));
    };
    setTimeLeft(computeSeconds());
    if (typeof setInterval !== 'undefined') {
      const interval = setInterval(() => {
        const remaining = computeSeconds();
        setTimeLeft(remaining);
        if (remaining <= 0 && typeof clearInterval !== 'undefined') clearInterval(interval);
      }, 1000);
      if (typeof interval === 'object' && typeof (interval as any)?.unref === 'function') {
        (interval as any).unref();
      }
      return () => { if (typeof clearInterval !== 'undefined') clearInterval(interval); };
    }
  }, [session?.expires_at, session?.status]);

  useEffect(() => {
    if (session?.status === 'verified' || session?.status === 'approved') {
      setShowCelebration(true);
    }
  }, [session?.status]);

  useEffect(() => {
    if (!(showCelebration && (session?.status === 'verified' || session?.status === 'approved')) || typeof document === 'undefined') {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && session) {
        onPaid(session);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showCelebration, session, onPaid]);

  const save = (value: PaymentSession) => {
    setSession(value);
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(value)); } catch { }
  };

  const copyToClipboard = (text: string, field: 'amount' | 'account') => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
      }
    } catch { }
  };

  const resolvedProvider = accounts.some(item => item.provider === bank)
    ? bank
    : accounts[0]?.provider || '';

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selection || busy || requestInFlight.current) return;
    const cleanEmail = (prefilledEmail || email).trim();
    if (!cleanEmail) {
      setError(co.directorEmailLabel);
      return;
    }
    requestInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      let chosenProvider = resolvedProvider;
      if (!chosenProvider) {
        const settings = await portalApi.publicPaymentSettings();
        const refreshed = Array.isArray(settings?.accounts)
          ? settings.accounts.filter((item: any) => ['telebirr', 'cbe', 'abyssinia'].includes(item.provider))
          : [];
        setAccounts(refreshed);
        setAccountsError('');
        chosenProvider = refreshed.some((item: any) => item.provider === bank)
          ? bank
          : refreshed[0]?.provider || '';
        if (chosenProvider) setBank(chosenProvider);
      }
      if (!chosenProvider) {
        setError(co.noReceivingAccounts);
        return;
      }
      save({
        ...await portalApi.createPaymentIntent({
          package_code: selection.offer.code,
          billing_cycle: selection.cycle,
          email: cleanEmail,
          provider: chosenProvider,
        }),
        email: cleanEmail,
      });
    } catch (e) {
      setError(apiError(e));
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  };

  const refresh = async (verify: boolean) => {
    if (!session || busy || requestInFlight.current) return;
    requestInFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const prov = session.terms?.recipient_provider;
      const result = verify
        ? await portalApi.verifyPaymentIntent(session.id, { token: session.token, provider: prov, reference, ...(prov === 'abyssinia' && suffix ? { suffix } : {}) })
        : await portalApi.paymentIntentStatus(session.id, session.token);
      const updated = { ...session, ...result, token: session.token };
      save(updated);
      const maxAttempts = Number(updated.max_auto_attempts || 3);
      const failedCount = Number(updated.failed_attempts || 0);
      setNotice(result.message || (updated.status === 'verified' ? co.paymentVerifiedMsg : co.paymentPendingMsg));
      if (updated.status === 'verified' || updated.status === 'approved') {
        setShowCelebration(true);
      } else if (verify && updated.status === 'verification_pending' && failedCount >= maxAttempts && onManualReviewReady) {
        onManualReviewReady(updated);
      }
    } catch (e) {
      setError(apiError(e)); if ((e as any)?.response?.status === 404) setRestoreMissing(true);
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  };

  const restart = async () => {
    if (!session || !restartAcknowledged || busy || requestInFlight.current) return;
    requestInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const current = { ...session, ...await portalApi.paymentIntentStatus(session.id, session.token), token: session.token };
      const currentExpired = !!current.expires_at && new Date(current.expires_at).getTime() <= Date.now();
      if (['verified', 'consumed', 'approved'].includes(current.status)) {
        save(current);
        setError(co.alreadyConfirmedErr);
        return;
      }
      if (!['rejected', 'resolved', 'cancelled'].includes(current.status) && !currentExpired) {
        save(current);
        setError(co.stillActiveErr);
        return;
      }
      clearApplicationPayment();
      recoverySession.current = null;
      setSession(null);
      setReference('');
      setRestartAcknowledged(false);
      setCancelOpen(false);
      setCancelAck(false);
      setShowCelebration(false);
      onSession?.(null);
    } catch (e) {
      setError(apiError(e)); if ((e as any)?.response?.status === 404) setRestoreMissing(true);
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  };

  const cancelSession = async () => {
    if (!session || !cancelAck || busy || requestInFlight.current) return;
    requestInFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await portalApi.cancelPaymentIntent(session.id, session.token);
      clearApplicationPayment();
      recoverySession.current = null;
      setSession(null);
      setReference('');
      setSuffix('');
      setCancelOpen(false);
      setCancelAck(false);
      setRestartAcknowledged(false);
      setShowCelebration(false);
      setNotice(co.sessionCancelledMsg);
      onSession?.(null);
    } catch (e) {
      setError(apiError(e));
      if ((e as any)?.response?.status === 404) setRestoreMissing(true);
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  };

  const verified = session?.status === 'verified' || session?.status === 'approved';
  const expired = !!session?.expires_at && new Date(session.expires_at).getTime() <= Date.now();
  const mayRestart = !!session && !verified && session.status !== 'consumed' && (expired || ['rejected', 'resolved', 'cancelled'].includes(session.status));
  const mayCancel = canCancelPaymentSession(session) && !expired && !mayRestart;
  const recipient = session?.recipient;
  const recipientAccount = typeof recipient === 'string' ? recipient : recipient?.account || recipient?.account_number || '';
  const recipientName = session?.recipient_name || session?.terms?.recipient_name || '';
  const boundBank = session?.terms?.recipient_provider;
  const isTelebirr = boundBank === 'telebirr';
  const supportedBank = ['cbe', 'abyssinia', 'telebirr'].includes(boundBank);
  const bankLabel = session?.recipient_institution || session?.terms?.recipient_institution || (isTelebirr ? 'Telebirr' : co.receivingAccount);
  const formattedPrice = priceLabel(session?.terms?.price, session?.terms?.billing_cycle || selection?.cycle || 'monthly', locale);

  const timerMinutes = Math.floor((timeLeft ?? 0) / 60);
  const timerSeconds = (timeLeft ?? 0) % 60;
  const timerFormatted = `${String(timerMinutes).padStart(2, '0')}:${String(timerSeconds).padStart(2, '0')}`;
  const isExpiringSoon = timeLeft !== null && timeLeft <= 90;

  if (restoreMissing) return <div className="journey">
    <div className="j-panel" role="alert"><h2>{co.sessionUnavailableTitle}</h2>
      <p>{co.sessionUnavailableBody}</p>
      <div className="j-actions">
        <button type="button" className="saas-btn saas-btn-primary" disabled={busy} onClick={() => {
          clearApplicationPayment(); recoverySession.current = null; setSession(null); setRestoreMissing(false); setError(''); onSession?.(null);
        }}>{co.returnToPricing}</button>
        <button type="button" className="saas-btn saas-btn-ghost" onClick={() =>
          setContactContext({
            category: 'failed_payment',
            senderEmail: prefilledEmail || email.trim() || undefined,
            paymentIntentId: resume?.id || recoverySession.current?.id || session?.id,
            paymentReference: session?.payment_reference || reference.trim() || undefined,
            sourcePage: '/pricing/session-missing',
          })
        }>{locale === 'am' ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}</button>
      </div>
    </div>
    <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />
  </div>;

  const celebrationModal = showCelebration && verified ? (
    <div className="payment-celebration-backdrop" role="dialog" aria-modal="true" aria-labelledby="celebration-modal-title">
      <div className="payment-celebration-dialog">
        <div className="celebration-header">
          <div className="celebration-icon-wrapper">
            <div className="celebration-pulse-ring" />
            <LottieVerified size={68} />
          </div>
          <h2 id="celebration-modal-title">{co.paymentReceivedTitle}</h2>
          <p className="celebration-amount">{formattedPrice}</p>
          {session?.payment_reference && (
            <div className="celebration-ref-badge">
              <span>{co.referenceLabel}</span> <code>{session.payment_reference}</code>
            </div>
          )}
        </div>
        <div className="celebration-body">
          <p className="celebration-text">
            {co.paymentConfirmedBody}
          </p>
          <VeritasReceiptDetails verification={session?.verification} status={session?.status} compact />
        </div>
        <div className="celebration-footer">
          <button
            type="button"
            className="saas-btn saas-btn-primary celebration-cta"
            onClick={() => onPaid(session!)}
            autoFocus
          >
            {co.continueToApp}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="journey">
      {celebrationModal && (typeof document !== 'undefined' ? createPortal(celebrationModal, document.body) : celebrationModal)}

      {!session ? (
        <>
          {!selection ? (
            <div role="status">
              <p>
                {busy
                  ? co.restoringSession
                  : recoverySession.current
                    ? co.restoreFailed
                    : co.choosePackageFirst}
              </p>
              {!busy && recoverySession.current && (
                <button
                  type="button"
                  className="saas-btn saas-btn-primary"
                  onClick={() => setRestoreAttempt(value => value + 1)}
                >
                  {co.retryRecovery}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="pricing-checkout-heading">
                <h2>{accounts.length > 1 ? co.chooseMethodAndEmail : co.confirmEmailBegin}</h2>
                <p>
                  {selection.offer.name} · {priceLabel(selection.offer[selection.cycle === 'annual' ? 'annual_price' : selection.cycle === 'six_month' ? 'six_month_price' : 'monthly_price'], selection.cycle, locale)}.
                </p>
              </div>
              <form className="j-form" onSubmit={start}>
                {accounts.length > 0 && (
                  <label>{co.paymentMethodLabel}<select required value={resolvedProvider} disabled={busy || accountsLoading} onChange={event => { setBank(event.target.value); if (error) setError(''); }}>
                    {accounts.map(item => <option key={item.provider} value={item.provider}>{item.institution}</option>)}
                  </select></label>
                )}
                {accountsLoading ? <p role="status">{co.loadingOptions}</p> : accountsError ? <div role="alert" className="j-error"><p style={{ margin: '0 0 8px' }}>{accountsError}</p><button type="button" className="saas-btn saas-btn-ghost" onClick={() => setAccountsAttempt(value => value + 1)}>{co.retryOptions}</button></div> : !accounts.length ? <p role="alert" className="j-error">{co.noReceivingAccounts}</p> : null}
                {!prefilledEmail ? (
                  <>
                    <label>
                      {co.directorEmailLabel}
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => { setEmail(e.target.value); if (error) setError(''); }}
                        autoComplete="email"
                      />
                    </label>
                    <p className="j-muted">
                      {co.sameEmailHint}
                    </p>
                  </>
                ) : (
                  <p className="j-muted" style={{ margin: '0 0 8px' }}>
                    {locale === 'am' ? `የክፍያ ደረሰኝ መለያ ከ${prefilledEmail} ጋር ይያያዛል።` : `Payment confirmation will be linked to ${prefilledEmail}.`}
                  </p>
                )}
                {notice && <p role="status">{notice}</p>}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {onBackToForm && (
                    <button type="button" className="saas-btn saas-btn-ghost" disabled={busy} onClick={onBackToForm}>
                      ← {locale === 'am' ? 'መረጃ አስተካክል' : 'Edit Application Details'}
                    </button>
                  )}
                  <button type="submit" className="saas-btn saas-btn-primary" disabled={busy || accountsLoading}>
                    {busy ? co.preparingPayment : co.continueToPayment}
                  </button>
                </div>
              </form>
            </>
          )}
        </>
      ) : (
        <>
          {/* Minimalist Invoice Card */}
          <div className="payment-invoice-card">
            <div className="payment-invoice-header">
              <div className="payment-invoice-title">
                <h3>{co.paymentFor} {session.terms?.name || session.terms?.code || ''}</h3>
                <p className="j-muted" style={{ margin: '4px 0 0' }}>
                  {(session.terms?.billing_cycle || selection?.cycle || 'monthly') === 'annual' ? dict.pricing.annual : (session.terms?.billing_cycle || selection?.cycle) === 'six_month' ? dict.pricing.sixMonth : dict.pricing.monthly} · {session.terms?.max_children ?? '—'} {dict.desk.childrenWord}
                </p>
              </div>
              {timeLeft !== null && !verified && (
                <div
                  className={`payment-countdown ${isExpiringSoon ? 'countdown-warning' : ''}`}
                  role="timer"
                  aria-live="polite"
                  title="Session remaining time"
                >
                  <span>⏳</span>
                  <span>{timerFormatted}</span>
                </div>
              )}
            </div>

            <div className="payment-invoice-body">
              {/* Amount Row */}
              <div className="payment-invoice-row">
                <div className="invoice-meta">
                  <span className="invoice-label">{co.amountToPay}</span>
                  <strong className="invoice-value invoice-amount">{formattedPrice}</strong>
                </div>
                <button
                  type="button"
                  className="payment-copy-btn"
                  onClick={() => copyToClipboard(String(session.terms?.price || ''), 'amount')}
                  title={co.copyBtn}
                >
                  {copiedField === 'amount' ? co.copiedBtn : co.copyBtn}
                </button>
              </div>

              {/* Bank or Telebirr account row */}
              {recipientAccount && (
                <div className="payment-invoice-row">
                  <div className="invoice-meta">
                    <span className="invoice-label">{isTelebirr ? co.telebirrPhone : co.receivingAccount}</span>
                    <strong className="invoice-value invoice-phone">{recipientAccount}</strong>
                  </div>
                  <button
                    type="button"
                    className="payment-copy-btn"
                    onClick={() => copyToClipboard(recipientAccount, 'account')}
                    title={co.copyBtn}
                  >
                    {copiedField === 'account' ? co.copiedBtn : co.copyBtn}
                  </button>
                </div>
              )}

              {/* Account Name Row */}
              <div className="payment-invoice-row">
                <div className="invoice-meta">
                  <span className="invoice-label">{bankLabel} · {co.accountHolder}</span>
                  <span className="invoice-value invoice-name">
                    {recipientName}
                    <span className="verified-pill">{isTelebirr ? 'Telebirr' : co.bankAccountBadge}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p role="status">
            {co.paymentStatusLabel} <strong>{translateStatus(session.status || 'pending', dict)}</strong>
          </p>
          <VeritasReceiptDetails verification={session.verification} status={session.status} />

          {/* Soft Expiry Notice if timer reached zero */}
          {expired && !verified && session.status !== 'consumed' && (
            <div className="payment-soft-expiry" role="status">
              <p><strong>{co.sessionExpiredTitle}</strong></p>
              <p className="j-muted">
                {co.sessionExpiredBody}
              </p>
            </div>
          )}

          {verified ? (
            <button
              type="button"
              className="saas-btn saas-btn-primary"
              onClick={() => onPaid(session)}
            >
              {co.continueToApp}
            </button>
          ) : session.status === 'verification_pending' && session.payment_reference && !mayRestart && supportedBank ? (
            <>
              {(() => {
                const failedAttempts = Number(session.failed_attempts || 0);
                const maxAutoAttempts = Number(session.max_auto_attempts || 3);
                const exhausted = failedAttempts >= maxAutoAttempts;
                const remaining = Math.max(0, maxAutoAttempts - failedAttempts);
                return (
                  <div className="j-panel" role="status" style={{ marginBottom: 14 }}>
                    <p style={{ margin: '0 0 8px', fontWeight: 700 }}>
                      {exhausted
                        ? (locale === 'am'
                            ? `ሁሉም ${maxAutoAttempts} ራስ-ሰር ሙከራዎች አልተረጋገጡም — ለእጅ ግምገማ ዝግጁ ነው`
                            : `All ${maxAutoAttempts} automatic verification attempts finished — ready for manual review`)
                        : (locale === 'am'
                            ? `ራስ-ሰር የባንክ ማረጋገጫ አልተሳካም (ሙከራ ${failedAttempts} ከ ${maxAutoAttempts})`
                            : `Verification could not confirm this receipt (Attempt ${failedAttempts} of ${maxAutoAttempts})`)}
                    </p>
                    <p style={{ margin: exhausted ? '0 0 12px' : 0, fontSize: 14 }}>
                      {exhausted
                        ? (locale === 'am'
                            ? 'ማመልከቻዎ፣ የንግድ እና የTIN መረጃዎ እንዲሁም የክፍያ መረጃዎ ለዋና አስተዳዳሪ ግምገማ ሊላኩ ይችላሉ።'
                            : 'Submit your completed application, business details, and TIN for Super Admin manual review.')
                        : (locale === 'am'
                            ? `ወደ እጅ ግምገማ ከመላኩ በፊት ${remaining} ሙከራ(ዎች) ቀርተዋል። የደረሰኝ ሊንኩን ወይም ቁጥሩን አረጋግጠው ከታች እንደገና ይሞክሩ።`
                            : `${remaining} automatic attempt${remaining === 1 ? '' : 's'} left before switching to manual Super Admin review. Check your receipt link or reference below and retry.`)}
                    </p>
                    <div className="j-actions">
                      {exhausted && (
                        <button
                          type="button"
                          className="saas-btn saas-btn-primary"
                          onClick={() => (onManualReviewReady || onPaid)(session)}
                        >
                          {locale === 'am' ? 'ማመልከቻውን ለእጅ ግምገማ ላክ →' : 'Submit for Manual Review →'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="saas-btn saas-btn-ghost"
                        onClick={() =>
                          setContactContext({
                            category: exhausted ? 'manual_verification' : 'failed_payment',
                            senderEmail: session.email || prefilledEmail || undefined,
                            paymentIntentId: session.id,
                            paymentReference: session.payment_reference || reference.trim() || undefined,
                            sourcePage: '/pricing/payment-verification',
                            metadata: {
                              failed_attempts: failedAttempts,
                              max_auto_attempts: maxAutoAttempts,
                              provider: boundBank,
                              amount: session.terms?.price,
                            },
                          })
                        }
                      >
                        {locale === 'am' ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
                      </button>
                    </div>
                  </div>
                );
              })()}
              {Number(session.failed_attempts || 0) < Number(session.max_auto_attempts || 3) && (
                <form className="j-form" aria-busy={busy} onSubmit={e => { e.preventDefault(); void refresh(true); }}>
                  {boundBank !== 'cbe' && <ReceiptReference id={session.id} token={session.token} onReference={setReference} />}
                  <label>
                    {boundBank === 'cbe' ? co.cbeRefLabel : isTelebirr ? co.telebirrRefLabel : co.txRefLabel}
                    <input
                      required
                      type="text"
                      value={reference}
                      onChange={e => setReference(e.target.value)}
                      autoComplete="off"
                      placeholder={isTelebirr ? co.telebirrPlaceholder : boundBank === 'cbe' ? co.cbePlaceholder : co.boaPlaceholder}
                      maxLength={boundBank === 'cbe' ? 2048 : 150}
                    />
                  </label>
                  {boundBank === 'cbe' && <p className="j-muted">{co.cbeHint}</p>}
                  {boundBank === 'abyssinia' && (
                    <>
                      <label>{co.suffixLabel}
                        <input inputMode="numeric" autoComplete="off" value={suffix} required pattern="[0-9]{5}" maxLength={5} onChange={event => setSuffix(event.target.value)} />
                      </label>
                      <p className="j-muted">{co.suffixHint}</p>
                    </>
                  )}
                  {(busy || notice || session.message) && <p role="status" aria-live="polite">{busy ? co.checkingDetails : notice || session.message}</p>}
                  <button className="saas-btn saas-btn-primary" disabled={busy}>
                    {busy ? co.checkingPaymentBtn : co.verifyPaymentBtn}
                  </button>
                </form>
              )}
            </>
          ) : mayRestart ? (
            <div className="j-panel">
              <p>
                {co.noLongerAvailable}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={restartAcknowledged}
                  onChange={e => setRestartAcknowledged(e.target.checked)}
                />{' '}
                {co.restartAck}
              </label>
              <div className="j-actions">
                <button
                  type="button"
                  className="saas-btn saas-btn-ghost"
                  disabled={busy || !restartAcknowledged}
                  onClick={() => void restart()}
                >
                  {co.startNewSession}
                </button>
                <button
                  type="button"
                  className="saas-btn saas-btn-ghost"
                  onClick={() =>
                    setContactContext({
                      category: 'refund_request',
                      senderEmail: session.email || prefilledEmail || undefined,
                      paymentIntentId: session.id,
                      paymentReference: session.payment_reference || reference.trim() || undefined,
                      sourcePage: '/pricing/payment-expired',
                      metadata: { status: session.status, provider: boundBank, amount: session.terms?.price },
                    })
                  }
                >
                  {locale === 'am' ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
                </button>
              </div>
            </div>
          ) : !supportedBank ? (
            <div className="j-panel" role="status"><p>{co.previousMethodNotice}</p><div className="j-actions"><button type="button" className="saas-btn saas-btn-ghost" disabled={busy} onClick={() => void refresh(false)}>{co.refreshStatus}</button><button type="button" className="saas-btn saas-btn-ghost" onClick={() => setContactContext({ category: 'failed_payment', senderEmail: session.email || prefilledEmail || undefined, paymentIntentId: session.id, paymentReference: session.payment_reference || undefined, sourcePage: '/pricing/payment-legacy' })}>{locale === 'am' ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}</button></div></div>
          ) : session.status === 'consumed' ? (
            <p>{co.alreadyConsumed}</p>
          ) : (
            <>
              <form className="j-form" aria-busy={busy} onSubmit={e => { e.preventDefault(); void refresh(true); }}>
                {boundBank !== 'cbe' && <ReceiptReference id={session.id} token={session.token} onReference={setReference} />}
                <label>
                  {boundBank === 'cbe' ? co.cbeRefLabel : isTelebirr ? co.telebirrRefLabel : co.txRefLabel}
                  <input
                    required
                    type="text"
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    autoComplete="off"
                    placeholder={isTelebirr ? co.telebirrPlaceholder : boundBank === 'cbe' ? co.cbePlaceholder : co.boaPlaceholder}
                    maxLength={boundBank === 'cbe' ? 2048 : 150}
                  />
                </label>
                {boundBank === 'cbe' && <p className="j-muted">{co.cbeHint}</p>}
                {boundBank === 'abyssinia' && (
                  <>
                    <label>{co.suffixLabel}
                      <input inputMode="numeric" autoComplete="off" value={suffix} required pattern="[0-9]{5}" maxLength={5} onChange={event => setSuffix(event.target.value)} />
                    </label>
                    <p className="j-muted">{co.suffixHint}</p>
                  </>
                )}
                {(busy || notice || session.message) && <p role="status" aria-live="polite">{busy ? co.checkingDetails : notice || session.message}</p>}
                <button className="saas-btn saas-btn-primary" disabled={busy}>
                  {busy ? co.checkingPaymentBtn : co.verifyPaymentBtn}
                </button>
              </form>
              <div className="payment-secondary-actions">
                <button
                  type="button"
                  className="saas-btn saas-btn-ghost"
                  disabled={busy}
                  onClick={() => void refresh(false)}
                >
                  {co.refreshStatus}
                </button>
                {mayCancel && !cancelOpen && (
                  <button
                    type="button"
                    className="saas-btn saas-btn-ghost"
                    disabled={busy}
                    onClick={() => { setCancelOpen(true); setCancelAck(false); }}
                  >
                    {co.cancelSessionBtn}
                  </button>
                )}
              </div>
              {mayCancel && cancelOpen && (
                <div className="j-panel" role="region" aria-label={co.cancelSessionTitle} style={{ marginTop: 12 }}>
                  <p style={{ marginTop: 0 }}><strong>{co.cancelSessionTitle}</strong></p>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 12 }}>
                    <input
                      type="checkbox"
                      checked={cancelAck}
                      disabled={busy}
                      onChange={e => setCancelAck(e.target.checked)}
                      style={{ marginTop: 3 }}
                    />
                    <span>{co.cancelSessionAck}</span>
                  </label>
                  <div className="j-actions">
                    <button
                      type="button"
                      className="saas-btn saas-btn-primary"
                      disabled={busy || !cancelAck}
                      onClick={() => void cancelSession()}
                    >
                      {co.cancelSessionConfirm}
                    </button>
                    <button
                      type="button"
                      className="saas-btn saas-btn-ghost"
                      disabled={busy}
                      onClick={() => { setCancelOpen(false); setCancelAck(false); }}
                    >
                      {co.cancelSessionKeep}
                    </button>
                  </div>
                </div>
              )}
              <p className="j-muted">{co.keepSessionNote}</p>
            </>
          )}
        </>
      )}
      {error && (
        <div ref={errorNotice} tabIndex={-1} role="alert" className="j-error">
          <p style={{ margin: '0 0 8px' }}>{error}</p>
          <button
            type="button"
            className="saas-btn saas-btn-ghost"
            onClick={() =>
              setContactContext({
                category: 'failed_payment',
                senderEmail: session?.email || prefilledEmail || email.trim() || undefined,
                paymentIntentId: session?.id,
                paymentReference: session?.payment_reference || reference.trim() || undefined,
                sourcePage: '/pricing/payment-error',
                metadata: { error },
              })
            }
          >
            {locale === 'am' ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
          </button>
        </div>
      )}
      <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />
    </div>
  );
}
