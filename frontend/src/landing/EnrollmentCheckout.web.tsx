import React, { useEffect, useRef, useState } from 'react';
import { apiError, portalApi } from '../portal/api';
import { Cycle, PackageOffer } from '../portal/subscriptions';
import { Icon, PasswordInput } from '../portal/ui.web';
import { useLanguage } from '../context/LanguageContext';
import SubscriptionPayment, { clearApplicationPayment, PaymentSession } from './SubscriptionPayment.web';
import ContactAdminModal, { ContactAdminContext } from './ContactAdminModal.web';

export type EnrollmentSelection = { offer: PackageOffer; cycle: Cycle };
export type EnrollmentStage = 'payment' | 'application' | 'submitted';
const draftStorageKey = 'ankelba_application_draft';
const initialForm = {
  daycareName: '',
  businessName: '',
  tinNumber: '',
  citySubcity: '',
  contactEmail: '',
  contactPhone: '',
  plannedCapacity: '',
  operatingHours: '',
  centerDescription: '',
  adminName: '',
  adminEmail: '',
  adminPhone: '',
  adminPassword: '',
};

export default function EnrollmentCheckout({ selection, resume, onSession, onStage, onBusyChange }: {
  selection?: EnrollmentSelection;
  resume?: {id:string;token:string} | null;
  onSession?: (value: PaymentSession | null) => void;
  onStage?: (stage: EnrollmentStage) => void;
  onBusyChange?: (busy:boolean) => void;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === 'am';
  const co = dict.checkout;
  const [step, setStep] = useState<EnrollmentStage>(resume ? 'payment' : 'application');
  const [payment, setPayment] = useState<PaymentSession | null>(null);
  const [form, setForm] = useState<typeof initialForm>(() => {
    let daycareName = '';
    try { daycareName = window.sessionStorage.getItem('ankelba_daycare_name') || ''; } catch {}
    try {
      const savedDraft = JSON.parse(window.sessionStorage.getItem(draftStorageKey) || 'null');
      if (savedDraft && typeof savedDraft === 'object') {
        return { ...initialForm, daycareName, ...savedDraft, adminPassword: '' };
      }
    } catch {}
    return { ...initialForm, daycareName };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    autoApproved: boolean;
    email: string;
    daycareName?: string;
    adminName?: string;
    adminPhone?: string;
    paymentIntentId?: string;
    paymentReference?: string;
    applicationId?: number | null;
  } | null>(null);
  const [contactContext, setContactContext] = useState<ContactAdminContext | null>(null);
  const submitting = useRef(false);
  const errorNotice = useRef<HTMLDivElement>(null);

  const currentStage: EnrollmentStage = submitted ? 'submitted' : step;
  useEffect(() => { onStage?.(currentStage); }, [currentStage, onStage]);
  useEffect(() => { if (error) { errorNotice.current?.focus(); errorNotice.current?.scrollIntoView({ block: 'nearest' }); } }, [error]);
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  useEffect(() => {
    if (!busy) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const preventRouteChange = (event: Event) => { event.preventDefault(); };
    const preventNavigation = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href]')) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('ankelba:before-route-change', preventRouteChange);
    document.addEventListener('click', preventNavigation, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('ankelba:before-route-change', preventRouteChange);
      document.removeEventListener('click', preventNavigation, true);
    };
  }, [busy]);

  const validateForm = (): string | null => {
    if (!form.daycareName.trim() || !form.businessName.trim() || !form.citySubcity.trim() || !form.contactEmail.trim() || !form.contactPhone.trim()) {
      return isAm ? 'እባክዎ ሁሉንም አስፈላጊ የዴይኬር እና የንግድ መረጃዎች ይሙሉ።' : 'Please complete all required daycare and business profile fields.';
    }
    const cleanTin = form.tinNumber.trim();
    if (!/^[A-Za-z0-9-]{5,30}$/.test(cleanTin) || /^(n\/a|na|none|-+)$/i.test(cleanTin)) {
      return isAm ? 'እባክዎ ትክክለኛ የግብር ከፋይ መለያ ቁጥር (TIN) ያስገቡ (ቢያንስ 5 ፊደል/ቁጥር)።' : 'Please enter a valid TIN number (5 to 30 letters or digits).';
    }
    const maxAllowed = selection?.offer?.max_children || 150;
    const cap = Number(form.plannedCapacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > maxAllowed) {
      return isAm
        ? `የታቀደው የልጆች አቅም ከ1 እስከ ${maxAllowed} መሆን አለበት።`
        : `Planned capacity must be between 1 and ${maxAllowed} children for this package.`;
    }
    if (!form.adminName.trim() || !form.adminEmail.trim() || !form.adminPhone.trim()) {
      return isAm ? 'እባክዎ የዋና አስተዳዳሪውን ስም፣ ኢሜይል እና ስልክ ይሙሉ።' : 'Please enter the administrator full name, email, and phone.';
    }
    if (!form.adminPassword || form.adminPassword.length < 8 || new TextEncoder().encode(form.adminPassword).length > 72) {
      return isAm ? 'የይለፍ ቃሉ ቢያንስ 8 ፊደል (እና ከ72 ባይት ያልበለጠ) መሆን አለበት።' : 'Administrator password must be between 8 and 72 UTF-8 bytes.';
    }
    return null;
  };

  const persistDraft = () => {
    try {
      const { adminPassword: _, ...safeDraft } = form;
      window.sessionStorage.setItem(draftStorageKey, JSON.stringify(safeDraft));
    } catch {}
  };

  const handleContinueToPayment = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const err = validateForm();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    persistDraft();
    setStep('payment');
  };

  const finalizeRegistration = async (sessionToSubmit: PaymentSession) => {
    if (submitting.current) return;
    const err = validateForm();
    if (err) {
      setPayment(sessionToSubmit);
      setError(err);
      setStep('application');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await portalApi.registerDaycare({
        daycareName: form.daycareName.trim(),
        businessName: form.businessName.trim(),
        tinNumber: form.tinNumber.trim(),
        citySubcity: form.citySubcity.trim(),
        address: form.citySubcity.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        licenseNumber: form.tinNumber.trim(),
        plannedCapacity: Number(form.plannedCapacity),
        operatingHours: form.operatingHours.trim() || undefined,
        centerDescription: form.centerDescription.trim() || undefined,
        adminName: form.adminName.trim(),
        adminEmail: form.adminEmail.trim(),
        adminPhone: form.adminPhone.trim(),
        adminPassword: form.adminPassword,
        requestedPlan: sessionToSubmit.terms?.code,
        billingCycle: sessionToSubmit.terms?.billing_cycle,
        termsVersion: sessionToSubmit.terms?.version,
        payment_intent_id: sessionToSubmit.id,
        payment_token: sessionToSubmit.token,
      });
      const registeredEmail = form.adminEmail.trim();
      const autoApproved = Boolean(result?.auto_approved);
      const snapshot = {
        autoApproved,
        email: registeredEmail,
        daycareName: form.daycareName.trim(),
        adminName: form.adminName.trim(),
        adminPhone: form.adminPhone.trim(),
        paymentIntentId: sessionToSubmit.id,
        paymentReference: sessionToSubmit.payment_reference,
        applicationId: result?.application?.id ?? null,
      };
      clearApplicationPayment();
      try {
        window.sessionStorage.removeItem('ankelba_daycare_name');
        window.sessionStorage.removeItem(draftStorageKey);
      } catch {}
      setForm(initialForm);
      setSubmitted(snapshot);
      if (autoApproved) {
        window.setTimeout(() => {
          window.location.assign(`/admin/login?registered=1&email=${encodeURIComponent(registeredEmail)}`);
        }, 1200);
      }
    } catch (e: any) {
      setPayment(sessionToSubmit);
      setError(!e.response ? co.unconfirmedError : apiError(e));
      setStep('application');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <section className="pricing-application-success" aria-live="polite">
        <span className="pricing-success-mark"><Icon name="check" size={30} /></span>
        <h2>
          {submitted.autoApproved
            ? (isAm ? 'ዴይኬርዎ ተመዝግቦ ወዲያውኑ ነቅቷል!' : 'Daycare Registered & Activated!')
            : (isAm ? 'ማመልከቻዎ ለእጅ ግምገማ ተልኳል' : 'Your application is submitted for manual review')}
        </h2>
        <p>
          {submitted.autoApproved
            ? (isAm
                ? 'የተረጋገጠው ክፍያዎ የዴይኬሩን የስራ ቦታና የአስተዳዳሪ አካውንት ወዲያውኑ ከፍቷል። ወደ መግቢያ ገጽ እየተዛወሩ ነው…'
                : 'Your verified payment activated your daycare workspace and administrator account automatically. Redirecting you to sign in and complete your setup…')
            : (isAm
                ? 'ከ3 ራስ-ሰር የማረጋገጫ ሙከራዎች በኋላ ክፍያው ስላልተረጋገጠ ማመልከቻዎ፣ የንግድ እና TIN መረጃዎ እንዲሁም የክፍያ መረጃዎ ለዋና አስተዳዳሪ ግምገማ ተልከዋል።'
                : 'After 3 automated verification attempts could not confirm the transfer, your application, registered business & TIN details, and payment information were queued for Super Admin manual review.')}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {submitted.autoApproved ? (
            <a className="btn-pill btn-pill-primary" href={`/admin/login?registered=1&email=${encodeURIComponent(submitted.email)}`}>
              {isAm ? 'ወደ ዴይኬር አስተዳዳሪ መግቢያ ሂድ' : 'Sign in to Daycare Portal'} <Icon name="arrow" size={17} />
            </a>
          ) : (
            <>
              <a className="btn-pill btn-pill-primary" href="/application-status">
                {co.checkStatusLink.replace(/\.$/, '') || co.trackApplicationBtn} <Icon name="arrow" size={17} />
              </a>
              <button
                type="button"
                className="btn-pill btn-pill-secondary"
                onClick={() =>
                  setContactContext({
                    category: 'manual_verification',
                    senderName: submitted.adminName,
                    senderEmail: submitted.email,
                    senderPhone: submitted.adminPhone,
                    daycareName: submitted.daycareName,
                    applicationId: submitted.applicationId,
                    paymentIntentId: submitted.paymentIntentId,
                    paymentReference: submitted.paymentReference,
                    sourcePage: '/pricing/manual-review',
                  })
                }
              >
                <Icon name="message" size={16} />{' '}
                {isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
              </button>
            </>
          )}
        </div>
        <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />
      </section>
    );
  }

  if (step === 'payment') {
    if (payment) {
      return (
        <section className="pricing-application-success" aria-live="polite">
          <h2>{busy ? co.submittingBtn : co.detailsHeading}</h2>
          {error && <div ref={errorNotice} tabIndex={-1} role="alert" className="pricing-form-error">{error}</div>}
          <p>{co.submittingBanner}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn-pill btn-pill-primary" disabled={busy} onClick={() => void finalizeRegistration(payment)}>
              {busy ? co.submittingBtn : co.submitBtn} <Icon name="arrow" size={17} />
            </button>
            {error && (
              <button
                type="button"
                className="btn-pill btn-pill-secondary"
                onClick={() =>
                  setContactContext({
                    category: 'failed_payment',
                    senderName: form.adminName.trim() || undefined,
                    senderEmail: form.adminEmail.trim() || payment.email || undefined,
                    senderPhone: form.adminPhone.trim() || undefined,
                    daycareName: form.daycareName.trim() || undefined,
                    paymentIntentId: payment.id,
                    paymentReference: payment.payment_reference,
                    sourcePage: '/pricing/checkout-error',
                    metadata: { error },
                  })
                }
              >
                <Icon name="message" size={16} />{' '}
                {isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
              </button>
            )}
          </div>
          <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />
        </section>
      );
    }

    return (
      <SubscriptionPayment
        selection={selection}
        resume={resume}
        prefilledEmail={form.adminEmail.trim() || undefined}
        onBackToForm={() => { setError(''); setStep('application'); }}
        onSession={onSession}
        onBusyChange={onBusyChange}
        onPaid={value => {
          setPayment(value);
          setForm(prev => ({ ...prev, adminEmail: value.email || prev.adminEmail }));
          void finalizeRegistration(value);
        }}
        onManualReviewReady={value => {
          setPayment(value);
          setForm(prev => ({ ...prev, adminEmail: value.email || prev.adminEmail }));
          void finalizeRegistration(value);
        }}
      />
    );
  }

  const maxAllowed = selection?.offer?.max_children || 150;
  const textFields: { key: keyof typeof initialForm; label: string; type?: string; placeholder: string; required?: boolean; wide?: boolean }[] = [
    { key: 'daycareName', label: co.fields.daycareNameLabel, placeholder: co.fields.daycareNamePh, required: true },
    { key: 'businessName', label: co.fields.businessNameLabel, placeholder: co.fields.businessNamePh, required: true },
    { key: 'tinNumber', label: co.fields.tinLabel, placeholder: co.fields.tinPh, required: true },
    { key: 'citySubcity', label: co.fields.cityLabel, placeholder: co.fields.cityPh, required: true },
    { key: 'contactEmail', label: co.fields.contactEmailLabel, type: 'email', placeholder: co.fields.contactEmailPh, required: true },
    { key: 'contactPhone', label: co.fields.contactPhoneLabel, type: 'tel', placeholder: '+251 91 123 4567', required: true },
    { key: 'plannedCapacity', label: `${co.fields.plannedCapacityLabel} (max ${maxAllowed})`, type: 'number', placeholder: co.fields.plannedCapacityPh, required: true },
    { key: 'operatingHours', label: co.fields.operatingHoursLabel, placeholder: co.fields.operatingHoursPh, required: false },
    { key: 'adminName', label: co.fields.adminNameLabel, placeholder: co.fields.adminNamePh, required: true },
    { key: 'adminEmail', label: co.fields.adminEmailLabel, type: 'email', placeholder: co.fields.adminEmailPh, required: true },
    { key: 'adminPhone', label: isAm ? 'የአስተዳዳሪ ስልክ' : 'Director phone', type: 'tel', placeholder: '+251 91 123 4567', required: true },
    { key: 'adminPassword', label: co.fields.adminPasswordLabel, type: 'password', placeholder: co.fields.adminPasswordPh, required: true },
  ];

  return (
    <section className="pricing-application">
      <div className="pricing-checkout-heading">
        <h2>{co.detailsHeading}</h2>
        <p>
          {co.detailsSubPrefix} <strong>{selection?.offer?.name || payment?.terms?.name || 'Ankelba'}</strong> —{' '}
          {isAm
            ? 'የዴይኬር እና የንግድ ስምዎን ከTIN ቁጥር ጋር ከሞሉ በኋላ በመጨረሻ ክፍያ ይፈጽማሉ።'
            : 'Enter your daycare, registered business name, and TIN number first, then finish with payment verification.'}
        </p>
      </div>
      {error && <div ref={errorNotice} tabIndex={-1} role="alert" className="pricing-form-error">{error}</div>}
      <form onSubmit={payment ? (e => { e.preventDefault(); void finalizeRegistration(payment); }) : handleContinueToPayment} aria-busy={busy}>
        <fieldset disabled={busy} className="pricing-application-fields">
          <legend className="comparison-sr-only">{co.detailsHeading}</legend>
          {textFields.map(field => {
            const Input = field.type === 'password' ? PasswordInput : 'input';
            return (
              <div className="form-group" key={field.key}>
                <label htmlFor={field.key}>{field.label}{field.required ? ' *' : ''}</label>
                <Input
                  id={field.key}
                  type={field.type || 'text'}
                  required={field.required}
                  placeholder={field.placeholder}
                  value={form[field.key]}
                  min={field.key === 'plannedCapacity' ? 1 : undefined}
                  max={field.key === 'plannedCapacity' ? maxAllowed : undefined}
                  minLength={field.key === 'adminPassword' ? 8 : field.key === 'tinNumber' ? 5 : undefined}
                  maxLength={field.key === 'adminPassword' ? 72 : field.key === 'citySubcity' ? 500 : field.key === 'tinNumber' ? 30 : field.key === 'operatingHours' ? 120 : ['daycareName', 'businessName', 'adminName'].includes(field.key) ? 200 : 255}
                  autoComplete={field.key === 'adminPassword' ? 'new-password' : field.key === 'daycareName' || field.key === 'businessName' ? 'organization' : undefined}
                  readOnly={field.key === 'adminEmail' && !!payment?.email}
                  onChange={event => setForm(previous => ({ ...previous, [field.key]: event.target.value }))}
                />
              </div>
            );
          })}
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="centerDescription">{co.fields.centerDescLabel}</label>
            <textarea
              id="centerDescription"
              rows={3}
              maxLength={1500}
              placeholder={co.fields.centerDescPh}
              value={form.centerDescription}
              onChange={event => setForm(previous => ({ ...previous, centerDescription: event.target.value }))}
              style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1.5px solid #dcd8cc', fontFamily: 'inherit', fontSize: 15 }}
            />
          </div>
        </fieldset>
        {busy && <p role="status">{co.submittingBanner}</p>}
        <div className="pricing-submit-row">
          <p>{co.alreadyApplied} <a href="/application-status">{co.checkStatusLink}</a></p>
          <button type="submit" className="btn-pill btn-pill-primary" disabled={busy}>
            {busy ? co.submittingBtn : payment ? co.submitBtn : (isAm ? 'ወደ ክፍያ ቀጥል' : co.continueToPayment)} <Icon name="arrow" size={17} />
          </button>
        </div>
      </form>
    </section>
  );
}
