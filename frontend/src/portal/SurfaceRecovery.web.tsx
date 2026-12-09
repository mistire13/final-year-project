import React from 'react';
import {Button,Card,Icon} from './ui.web';
import { useLanguage } from '../context/LanguageContext';
import './portal.css';
import './surface-recovery.css';

export type RecoveryKind='not-found'|'forbidden'|'session-expired'|'subscription-ended'|'payment-unavailable'|'unavailable';
export function recoveryWorkspace(path:string){
  if(/^\/(platform|super-admin)(\/|$)/.test(path))return '/super-admin';
  if(/^\/(staff)(\/|$)/.test(path))return '/staff/workspace';
  if(/^\/(caregiver|front-desk)(\/|$)/.test(path))return '/caregiver';
  if(/^\/(admin|login|signin)(\/|$)/.test(path))return '/admin/dashboard';
  return '/';
}
export default function SurfaceRecovery({kind,title,code,message,onRetry,workspaceHref,actionText,actionHref,embedded=false}:{kind:RecoveryKind;title?:string;code?:string;message?:string;onRetry?:()=>void;workspaceHref?:string;actionText?:string;actionHref?:string;embedded?:boolean}){
  const { dict, locale } = useLanguage();
  const isAm = locale === 'am';
  const r = dict.recovery;
  const content:Record<RecoveryKind,{code:string;title:string;message:string}>={
    'not-found':{code:r.notFoundCode,title:r.notFoundTitle,message:r.notFoundMsg},
    forbidden:{code:r.forbiddenCode,title:r.forbiddenTitle,message:r.forbiddenMsg},
    'session-expired':{code:r.sessionExpiredCode,title:r.sessionExpiredTitle,message:r.sessionExpiredMsg},
    'subscription-ended':{code:r.subEndedCode,title:r.subEndedTitle,message:r.subEndedMsg},
    'payment-unavailable':{code:r.payUnavailCode,title:r.payUnavailTitle,message:r.payUnavailMsg},
    unavailable:{code:r.unavailCode,title:r.unavailTitle,message:r.unavailMsg},
  };
  const copy=content[kind],currentPath=typeof window!=='undefined'?window.location.pathname:'/',workspace=workspaceHref||recoveryWorkspace(currentPath);
  const retryable=['payment-unavailable','unavailable'].includes(kind);
  const contactCategory = kind === 'payment-unavailable' ? 'failed_payment' : kind === 'subscription-ended' ? 'subscription_billing' : 'general';
  const showContactAdmin = ['subscription-ended', 'payment-unavailable', 'forbidden'].includes(kind);
  const chooseSignIn=kind==='session-expired'&&workspace==='/';
  const signIn=kind==='session-expired'&&!chooseSignIn?(workspace==='/super-admin'?'/super-admin':'/admin/login'):null;
  const Region=embedded?'section':'main';
  return <div className={embedded?'surface-recovery-embedded':'ankelba-portal surface-recovery-root'}>
    <Region className="surface-recovery" aria-labelledby={`recovery-${kind}`}>
      {!embedded&&<a className="surface-recovery-brand" href="/">{dict.common.appName}<span>{r.daycareManagement}</span></a>}
      <Card className="surface-recovery-card"><div className="surface-recovery-symbol" aria-hidden="true"><Icon name={kind==='forbidden'?'shield':retryable?'refresh':'leaf'} size={30}/></div>
        <p className="surface-recovery-code">{code||copy.code}</p><h1 id={`recovery-${kind}`}>{title||copy.title}</h1><p role={retryable?'status':undefined}>{message||copy.message}</p>
        <div className="surface-recovery-actions">
          {actionText&&actionHref&&<a className="p-button" href={actionHref} download>{actionText}</a>}
          {retryable&&<Button onClick={onRetry||(()=>window.location.reload())}>{r.tryAgain}</Button>}
          {signIn&&<a className="p-button" href={signIn}>{r.signInAgain}</a>}
          {chooseSignIn&&<><a className="p-button" href="/admin/login">{r.staffSignIn}</a><a className="p-button secondary" href="/super-admin">{r.platformSignIn}</a></>}
          {kind==='subscription-ended'&&<a className="p-button" href="/admin/subscription">{r.reviewSubscription}</a>}
          {showContactAdmin&&<a className="p-button secondary" href={`/contact?category=${contactCategory}`}>{isAm ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Admin"}</a>}
          <a className="p-button secondary" href={workspace}>{workspace==='/'?r.returnHome:r.openWorkspace}</a>
        </div>
        {kind==='payment-unavailable'&&<p className="surface-recovery-note">{r.retryNote}</p>}
      </Card>
    </Region>
  </div>;
}
