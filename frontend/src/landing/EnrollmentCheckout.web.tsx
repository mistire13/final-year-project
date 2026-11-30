import React, { useEffect, useRef, useState } from 'react';
import { apiError, portalApi } from '../portal/api';
import { Cycle, PackageOffer } from '../portal/subscriptions';
import { Icon, PasswordInput } from '../portal/ui.web';
import { useLanguage } from '../context/LanguageContext';
import SubscriptionPayment, { clearApplicationPayment, PaymentSession } from './SubscriptionPayment.web';

export type EnrollmentSelection = { offer: PackageOffer; cycle: Cycle };
export type EnrollmentStage = 'payment' | 'application' | 'submitted';
const initialForm = { daycareName:'', citySubcity:'', contactEmail:'', contactPhone:'', licenseNumber:'', adminName:'', adminEmail:'', adminPassword:'' };

export default function EnrollmentCheckout({ selection, resume, onSession, onStage, onBusyChange }: {
  selection?: EnrollmentSelection;
  resume?: {id:string;token:string} | null;
  onSession?: (value: PaymentSession | null) => void;
  onStage?: (stage: EnrollmentStage) => void;
  onBusyChange?: (busy:boolean) => void;
}) {
  const { dict } = useLanguage();
  const co = dict.checkout;
  const [payment,setPayment] = useState<PaymentSession|null>(null);
  const [form,setForm] = useState(() => {
    let daycareName='';
    try { daycareName=window.sessionStorage.getItem('ankelba_daycare_name') || ''; } catch {}
    return {...initialForm,daycareName};
  });
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [submitted,setSubmitted]=useState(false);
  const submitting=useRef(false), errorNotice=useRef<HTMLDivElement>(null);
  useEffect(()=>{onStage?.(submitted?'submitted':payment?'application':'payment');},[submitted,payment,onStage]);
  useEffect(()=>{if(error){errorNotice.current?.focus();errorNotice.current?.scrollIntoView({block:'nearest'});}},[error]);
  useEffect(()=>{
    if(!busy)return;
    const beforeUnload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    const preventRouteChange=(event:Event)=>{event.preventDefault();};
    const preventNavigation=(event:MouseEvent)=>{
      if(event.target instanceof Element && event.target.closest('a[href]'))event.preventDefault();
    };
    window.addEventListener('beforeunload',beforeUnload);
    window.addEventListener('ankelba:before-route-change',preventRouteChange);
    document.addEventListener('click',preventNavigation,true);
    return ()=>{window.removeEventListener('beforeunload',beforeUnload);window.removeEventListener('ankelba:before-route-change',preventRouteChange);document.removeEventListener('click',preventNavigation,true);};
  },[busy]);

  const submit=async(event:React.FormEvent)=>{
    event.preventDefault();
    if(submitting.current || !payment)return;
    submitting.current=true;setBusy(true);setError('');
    try {
      await portalApi.registerDaycare({
        ...form,address:form.citySubcity,licenseNumber:form.licenseNumber || 'N/A',
        requestedPlan:payment.terms?.code,billingCycle:payment.terms?.billing_cycle,termsVersion:payment.terms?.version,
        payment_intent_id:payment.id,payment_token:payment.token,
      });
      setSubmitted(true);clearApplicationPayment();setForm(initialForm);
      try {window.sessionStorage.removeItem('ankelba_daycare_name');}catch{}
    } catch(e:any) {
      setError(!e.response?co.unconfirmedError:apiError(e));
    } finally {submitting.current=false;setBusy(false);}
  };

  if(submitted)return <section className="pricing-application-success" aria-live="polite">
    <span className="pricing-success-mark"><Icon name="check" size={30}/></span>
    <h2>{co.submittedTitle}</h2>
    <p>{co.submittedDesc}</p>
    <a className="btn-pill btn-pill-primary" href="/application-status">{co.trackApplicationBtn} <Icon name="arrow" size={17}/></a>
  </section>;

  if(!payment)return <SubscriptionPayment selection={selection} resume={resume} onSession={onSession} onBusyChange={onBusyChange} onPaid={value=>{
    setPayment(value);setForm(previous=>({...previous,adminEmail:value.email || previous.adminEmail}));
  }}/>;

  const fields: {key:keyof typeof initialForm;label:string;type?:string;placeholder:string;required?:boolean}[]=[
    {key:'daycareName',label:co.fields.daycareNameLabel,placeholder:co.fields.daycareNamePh,required:true},
    {key:'citySubcity',label:co.fields.cityLabel,placeholder:co.fields.cityPh,required:true},
    {key:'contactEmail',label:co.fields.contactEmailLabel,type:'email',placeholder:co.fields.contactEmailPh,required:true},
    {key:'contactPhone',label:co.fields.contactPhoneLabel,type:'tel',placeholder:'+251 91 123 4567',required:true},
    {key:'licenseNumber',label:co.fields.licenseLabel,placeholder:co.fields.licensePh},
    {key:'adminName',label:co.fields.adminNameLabel,placeholder:co.fields.adminNamePh,required:true},
    {key:'adminEmail',label:co.fields.adminEmailLabel,type:'email',placeholder:co.fields.adminEmailPh,required:true},
    {key:'adminPassword',label:co.fields.adminPasswordLabel,type:'password',placeholder:co.fields.adminPasswordPh,required:true},
  ];
  return <section className="pricing-application">
    <div className="pricing-checkout-heading"><h2>{co.detailsHeading}</h2>
      <p>{co.detailsSubPrefix} <strong>{payment.terms?.name || payment.terms?.code}</strong> — {co.detailsSubSuffix}</p></div>
    {error&&<div ref={errorNotice} tabIndex={-1} role="alert" className="pricing-form-error">{error}</div>}
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy} className="pricing-application-fields"><legend className="comparison-sr-only">{co.detailsHeading}</legend>
        {fields.map(field=>{const Input = field.type === 'password' ? PasswordInput : 'input'; return <div className="form-group" key={field.key}>
          <label htmlFor={field.key}>{field.label}{field.required?' *':''}</label>
          <Input id={field.key} type={field.type||'text'} required={field.required} placeholder={field.placeholder}
            value={form[field.key]} minLength={field.key==='adminPassword'?12:undefined} maxLength={field.key==='adminPassword'?72:field.key==='citySubcity'?500:field.key==='licenseNumber'?100:['daycareName','adminName'].includes(field.key)?200:255}
            autoComplete={field.key==='adminPassword'?'new-password':field.key==='daycareName'?'organization':undefined}
            readOnly={field.key==='adminEmail'&&!!payment.email}
            onChange={event=>setForm(previous=>({...previous,[field.key]:event.target.value}))}/>
        </div>;})}
      </fieldset>
      {busy&&<p role="status">{co.submittingBanner}</p>}
      <div className="pricing-submit-row"><p>{co.alreadyApplied} <a href="/application-status">{co.checkStatusLink}</a></p>
        <button type="submit" className="btn-pill btn-pill-primary" disabled={busy}>{busy?co.submittingBtn:co.submitBtn}<Icon name="arrow" size={17}/></button></div>
    </form>
  </section>;
}
