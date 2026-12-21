import React, { useEffect, useRef, useState } from 'react';
import { operatorApi, portalApi, apiError } from './api';
import { Badge, Button, Card } from './ui.web';
import { Cycle, PackageOffer, coreFeatures, coreFeaturesAm, dateLabel, offerPrice, plusFeatureLabels, plusFeatureLabelsAm, priceLabel } from './subscriptions';
import ReceiptReference from './ReceiptReference.web';
import VeritasReceiptDetails from './VeritasReceiptDetails.web';
import ContactAdminModal, { ContactAdminContext } from '../landing/ContactAdminModal.web';
import { canCancelPaymentSession } from '../landing/paymentSession';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrencyETB, getActiveLocale, getDictionary, translateStatus } from '../i18n';
import './journey.css';

function History({ rows = [] }: { rows?: any[] }) {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  return <section><h3>{isAm ? 'የአባልነት ታሪክ' : 'Subscription history'}</h3>{!rows.length ? <p>{isAm ? 'ገና ምንም ለውጥ አልተመዘገበም።' : 'No changes recorded yet.'}</p> : <ol className="j-history">{rows.map(e => <li key={e.id}><strong>{translateStatus(String(e.action), dict)}</strong><p>{e.reason}</p>{e.details?.payment_reference && <p>{isAm ? 'የክፍያ መለያ፦' : 'Payment reference:'} {e.details.payment_reference}{e.details.amount != null && ` · ${e.details.amount} ${e.details.currency || ''}`}</p>}<small>{dateLabel(e.created_at, locale)} · {e.actor_name || (isAm ? 'የመድረኩ ቡድን' : 'Platform team')}</small></li>)}</ol>}</section>;
}

export function ScheduledPackageSummary({ change }: { change?: any }) {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  if (!change) return null;
  const terms = change.terms || {};
  const confirmed = ['verified', 'consumed'].includes(change.payment_status) || ['paid', 'blocked'].includes(change.status);
  return <section className="j-panel" aria-label={isAm ? 'ቀጠሮ የተያዘለት የእቅድ ለውጥ' : 'Scheduled package change'}>
    <h4>{isAm ? 'ቀጠሮ የተያዘለት የእቅድ ለውጥ' : 'Scheduled package change'}</h4>
    <p>{isAm ? `አሁን ያለዎት የተከፈለበት እቅድ እስከ ${dateLabel(change.effective_at, locale)} ድረስ ይቀጥላል።` : `Current paid package stays in effect until ${dateLabel(change.effective_at, locale)}.`}</p>
    <p>{terms.name || (isAm ? 'ቀጣይ እቅድ' : 'Next package')}{terms.max_children != null ? ` · ${terms.max_children} ${isAm ? 'ልጆች' : 'children'}` : ''}{terms.price != null ? ` · ${priceLabel(terms.price, terms.billing_cycle, locale)}` : ''}</p>
    <p>{confirmed ? (isAm ? 'ተረጋግጦ ለመጀመር ተቀምጧል' : 'Verified and held for activation') : (isAm ? 'ክፍያ ወይም ማረጋገጫ በመጠባበቅ ላይ' : 'Awaiting payment or verification')}{change.payment_reference ? ` · ${isAm ? 'መለያ' : 'Reference'} ${change.payment_reference}` : ''}</p>
    {change.status === 'blocked' && <p role="alert" className="j-error">{change.blocked_reason || (isAm ? 'ማስጀመሩ ግምገማ ይፈልጋል።' : 'Activation needs review.')} {isAm ? 'እንደገና ከመክፈልዎ በፊት የድጋፍ ቡድኑን ያነጋግሩ።' : 'Contact platform support before paying again.'}</p>}
  </section>;
}

export function renewalResultNotice(result: any, locale = getActiveLocale()): string {
  const isAm = locale === 'am';
  if (result?.blocked) return result.message || (isAm ? 'የተረጋገጠው ክፍያ ማስጀመሩ እስኪገመገም ድረስ ተይዟል። እንደገና ከመክፈልዎ በፊት ድጋፍ ሰጪውን ያነጋግሩ።' : 'The verified payment is held while activation is reviewed. Contact support before paying again.');
  if (result?.scheduled) return isAm ? 'ክፍያው ተረጋግጧል። አሁን ያለዎት እቅድ ቀጠሮ የተያዘለት ለውጥ እስኪደርስ ድረስ ይቀጥላል።' : 'Payment verified. Your current package stays in effect until the scheduled change.';
  return isAm ? 'እድሳቱ ተመዝግቧል። የአባልነት ዝርዝርዎ ታድሷል።' : 'Renewal recorded. Your subscription details have been refreshed.';
}

export function Summary({ value, showPlanBreakdown = false }: { value: any; showPlanBreakdown?: boolean }) {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const terms = value.subscription_terms;
  const code = (value.package_code || terms?.code || value.subscription_plan || 'standard') === 'premium' ? 'premium' : 'standard';
  const tierName = value.package_name || terms?.name || (code === 'premium' ? 'Plus' : 'Standard');
  const maxChildren = typeof value.max_children === 'number' ? value.max_children : (code === 'premium' ? 150 : 50);
  const activeChildren = typeof value.active_children_count === 'number' ? value.active_children_count : null;
  const usedPct = activeChildren != null && maxChildren > 0 ? Math.min(100, Math.round((activeChildren / maxChildren) * 100)) : null;
  const endMs = value.subscription_ends_at ? Date.parse(value.subscription_ends_at) : NaN;
  const expired = Number.isFinite(endMs) ? endMs <= Date.now() : value.effective_status === 'expired';
  const daysLeft = Number.isFinite(endMs) ? Math.max(0, Math.ceil((endMs - Date.now()) / 86400000)) : null;
  const features = value.features || {};
  const coreItems = isAm ? coreFeaturesAm : coreFeatures;
  const plusEntries = Object.entries(isAm ? plusFeatureLabelsAm : plusFeatureLabels);
  return <><div className="j-summary">
    <div><small>{isAm ? 'እቅድ እና የልጆች ገደብ' : 'Package and capacity'}</small><strong>{tierName} · {activeChildren != null ? `${activeChildren} / ${maxChildren}` : `${maxChildren}`} {isAm ? 'ልጆች' : 'children'}</strong>{usedPct != null && <div className="j-meter" aria-label={isAm ? 'የልጆች ምዝገባ መጠን' : 'Child enrollment capacity usage'}><div className={`j-meter-fill${usedPct >= 90 ? ' warn' : ''}`} style={{ width: `${usedPct}%` }} /></div>}</div>
    <div><small>{isAm ? 'ሁኔታ' : 'Status'}</small><strong>{translateStatus(String(value.effective_status || value.subscription_status || 'unknown'), dict)}</strong></div>
    <div><small>{isAm ? 'የእድሳት ዋጋ' : 'Renewal price'}</small><strong>{priceLabel(terms?.price, value.billing_cycle, locale)}</strong></div>
    <div><small>{isAm ? 'የተከፈለበት እስከ · አዲስ አበባ' : 'Paid through · Addis Ababa'}</small><strong>{dateLabel(value.subscription_ends_at, locale)}</strong>{daysLeft !== null && <div style={{ fontSize: 12, marginTop: 4, fontWeight: 700, color: expired ? '#b91c1c' : daysLeft <= 5 ? '#b45309' : '#065f46' }}>{expired ? (isAm ? 'ጊዜው አብቅቷል' : 'Expired') : (isAm ? `እድሳት እስኪደርስ ${daysLeft} ቀን ቀርቷል` : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining until renewal`)}</div>}</div>
  </div>
  {showPlanBreakdown && <div className="j-plan-grid">
    <div className="j-plan-box">
      <h4>{isAm ? `ዋና አገልግሎቶች (${tierName})` : `Core workflows (${tierName})`}</h4>
      <ul className="j-cap-list">
        {coreItems.map(item => <li key={item} className="j-cap-row"><span>{item}</span><span className="j-cap-state">{isAm ? 'ይካተታል' : 'Included'}</span></li>)}
      </ul>
    </div>
    <div className="j-plan-box">
      <h4>{isAm ? 'የPlus መሳሪያዎች እና ተጨማሪ አቅም (እስከ 150 ልጆች)' : 'Plus tools & expanded capacity (up to 150 children)'}</h4>
      <ul className="j-cap-list">
        {plusEntries.map(([key, labelText]) => {
          const on = features[key] === true;
          const stateText = on ? (isAm ? 'ይካተታል' : 'Included') : (code === 'premium' ? (expired ? (isAm ? 'ቆሟል (ጊዜው አብቅቷል)' : 'Paused (expired)') : (isAm ? 'አይገኝም' : 'Unavailable')) : (isAm ? 'Plus ብቻ' : 'Plus only'));
          const cls = on ? 'j-cap-state' : (code === 'premium' && expired ? 'j-cap-state paused' : 'j-cap-state locked');
          return <li key={key} className="j-cap-row"><span>{labelText}</span><span className={cls}>{stateText}</span></li>;
        })}
      </ul>
      {code !== 'premium' && <p className="j-muted" style={{ marginTop: 12, marginBottom: 0 }}>{isAm ? `ዴይኬርዎ በStandard እቅድ (እስከ ${maxChildren} ንቁ ልጆች) ላይ ነው። ወደ Plus (እስከ 150 ልጆች፣ ሱቅ፣ የስራ ሪፖርቶች፣ ራስ-ሰር ክፍያ እና የፈረቃ መርሐግብር) ከታች ባለው የማሻሻያ ካርድ አሁኑኑ ማሳደግ ይችላሉ።` : `Your center is on Standard (up to ${maxChildren} active children). Use the Upgrade to Plus card below to unlock up to 150 children plus Shop, Business Reports, Billing Automation and Shift Scheduling.`}</p>}
    </div>
  </div>}
  {value.expiry_policy && <p>{value.expiry_policy}</p>}<ScheduledPackageSummary change={value.scheduled_change}/></>;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildDaycareReportHtml(data: any): string {
  const dc = data.daycare || {};
  const staff = data.staff || [];
  const children = data.children || [];
  const guardians = data.guardians || [];
  const financials = data.financials || { invoices: [], payments: [] };
  const locale = getActiveLocale();
  const dict = getDictionary(locale);
  const isAm = locale === 'am';

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(dc.name || dict.common.appName)} - ${escapeHtml(dict.portal.dataSovereigntyTitle)}</title>
  <style>
    @page { size: A4; margin: 15mm; }
    body { font-family: 'Quicksand', 'Menbere', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; padding: 24px; font-size: 12px; line-height: 1.5; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .header-left h1 { font-size: 22px; margin: 0 0 4px; color: #0f172a; }
    .header-left p { margin: 2px 0; color: #475569; font-size: 13px; }
    .header-right { text-align: right; font-size: 12px; color: #64748b; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .stat-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center; }
    .stat-card strong { display: block; font-size: 20px; color: #0f172a; }
    .stat-card span { font-size: 11px; color: #64748b; text-transform: uppercase; }
    h2 { font-size: 15px; margin: 24px 0 8px; color: #1e3a8a; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11.5px; page-break-inside: auto; }
    tr { page-break-inside: avoid; page-break-after: auto; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    .footer { margin-top: 36px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #94a3b8; display: flex; justify-content: space-between; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="background:#fef3c7;border:1px solid #fde68a;padding:12px 16px;border-radius:8px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;">
    <strong>${isAm ? 'ይፋዊ የዴይኬር መዝገብ — ሙሉ የስራ ዝርዝር' : 'Official Daycare Archive - Complete Operational Records'}</strong>
    <button onclick="window.print()" style="background:#0f172a;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;">${escapeHtml(dict.common.print)}</button>
  </div>

  <div class="header">
    <div class="header-left">
      <h1>${escapeHtml(dc.name || (isAm ? 'ዴይኬር' : 'Daycare Center'))}</h1>
      <p>${isAm ? 'ፈቃድ፦' : 'License:'} ${escapeHtml(dc.license_number || (isAm ? 'የለም' : 'N/A'))} · ${isAm ? 'ስልክ፦' : 'Contact:'} ${escapeHtml(dc.contact_phone || dc.phone || (isAm ? 'የለም' : 'N/A'))} · ${escapeHtml(dc.contact_email || '')}</p>
      <p>${isAm ? 'አድራሻ፦' : 'Address:'} ${escapeHtml(dc.address || dict.portal.pages.defaultAddress)}</p>
    </div>
    <div class="header-right">
      <p><strong>${isAm ? 'የወጣበት ቀን፦' : 'Export Date:'}</strong> ${escapeHtml(new Date(data.exported_at).toLocaleString(isAm ? 'am-ET' : 'en'))}</p>
      <p><strong>${isAm ? 'የአባልነት እቅድ፦' : 'Subscription Plan:'}</strong> ${escapeHtml(dc.subscription_plan || 'Standard')} (${escapeHtml(translateStatus(String(dc.subscription_status || 'active'), dict))})</p>
    </div>
  </div>

  <div class="grid">
    <div class="stat-card"><strong>${staff.length}</strong><span>${isAm ? 'ሰራተኞችና አስተማሪዎች' : 'Staff & Caregivers'}</span></div>
    <div class="stat-card"><strong>${children.length}</strong><span>${isAm ? 'የተመዘገቡ ልጆች' : 'Enrolled Students'}</span></div>
    <div class="stat-card"><strong>${guardians.length}</strong><span>${isAm ? 'የተገናኙ ወላጆች/ተቀባዮች' : 'Linked Guardians'}</span></div>
    <div class="stat-card"><strong>${financials.invoices?.length || 0}</strong><span>${isAm ? 'የተዘጋጁ ደረሰኞች' : 'Invoices Billed'}</span></div>
  </div>

  <h2>${isAm ? '1. የሰራተኞች እና የአስተማሪዎች ዝርዝር' : '1. Staff & Caregiver Directory'}</h2>
  <table>
    <thead><tr><th>${isAm ? 'ስም' : 'Name'}</th><th>${isAm ? 'ሚና' : 'Role'}</th><th>${isAm ? 'ኢሜይል' : 'Email'}</th><th>${isAm ? 'ስልክ' : 'Phone'}</th><th>${isAm ? 'ሁኔታ' : 'Status'}</th></tr></thead>
    <tbody>
      ${staff.map((s: any) => `<tr><td><strong>${escapeHtml(s.name)}</strong></td><td>${escapeHtml(translateStatus(String(s.role), dict))}</td><td>${escapeHtml(s.email)}</td><td>${escapeHtml(s.phone || '—')}</td><td>${escapeHtml(translateStatus(String(s.status), dict))}</td></tr>`).join('') || `<tr><td colspan="5">${isAm ? 'ምንም የሰራተኛ መረጃ የለም።' : 'No staff records.'}</td></tr>`}
    </tbody>
  </table>

  <h2>${isAm ? '2. የተመዘገቡ ልጆች' : '2. Enrolled Children / Students'}</h2>
  <table>
    <thead><tr><th>${isAm ? 'ሙሉ ስም' : 'Full Name'}</th><th>${isAm ? 'የትውልድ ቀን' : 'DOB'}</th><th>${isAm ? 'ጾታ' : 'Gender'}</th><th>${isAm ? 'ሁኔታ' : 'Status'}</th><th>${isAm ? 'የአደጋ ጊዜ ተጠሪ' : 'Emergency Contact'}</th><th>${isAm ? 'የጤና / አለርጂ ማስታወሻ' : 'Medical Notes / Allergies'}</th></tr></thead>
    <tbody>
      ${children.map((c: any) => {
        const name = c.full_name || [c.first_name, c.last_name].filter(Boolean).join(' ') || `${isAm ? 'ልጅ #' : 'Child #'}${c.id}`;
        const birth = c.dob || c.date_of_birth;
        return `<tr><td><strong>${escapeHtml(name)}</strong></td><td>${birth ? escapeHtml(new Date(birth).toLocaleDateString(isAm ? 'am-ET' : 'en')) : '—'}</td><td>${escapeHtml(c.gender || '—')}</td><td>${escapeHtml(translateStatus(String(c.enrollment_status), dict))}</td><td>${escapeHtml(c.emergency_contact_name || '')} ${c.emergency_contact_phone ? '(' + escapeHtml(c.emergency_contact_phone) + ')' : ''}</td><td>${escapeHtml([c.medical_conditions, c.allergies].filter(Boolean).join('; ') || (isAm ? 'ምንም አልተጻፈም' : 'None reported'))}</td></tr>`;
      }).join('') || `<tr><td colspan="6">${isAm ? 'ምንም የልጆች መረጃ የለም።' : 'No children records.'}</td></tr>`}
    </tbody>
  </table>

  <h2>${isAm ? '3. ወላጆች እና የተፈቀደላቸው ተቀባዮች' : '3. Parents & Authorized Guardians'}</h2>
  <table>
    <thead><tr><th>${isAm ? 'የወላጅ/ተቀባይ ስም' : 'Guardian Name'}</th><th>${isAm ? 'ልጅ' : 'Child'}</th><th>${isAm ? 'ዝምድና' : 'Relationship'}</th><th>${isAm ? 'ስልክ' : 'Phone'}</th><th>${isAm ? 'ኢሜይል' : 'Email'}</th><th>${isAm ? 'ልጅ የመውሰድ ፈቃድ' : 'Pickup Authorized'}</th></tr></thead>
    <tbody>
      ${guardians.map((g: any) => `<tr><td><strong>${escapeHtml(g.name)}</strong></td><td>${escapeHtml(g.child_name || '—')}</td><td>${escapeHtml(g.relationship || dict.common.relationships.guardian)}</td><td>${escapeHtml(g.phone || '—')}</td><td>${escapeHtml(g.email || '—')}</td><td>${g.pickup_authorized ? dict.common.yes : dict.common.no}</td></tr>`).join('') || `<tr><td colspan="6">${isAm ? 'ምንም የወላጅ መረጃ የለም።' : 'No guardian records.'}</td></tr>`}
    </tbody>
  </table>

  <h2>${isAm ? '4. የፋይናንስ መዝገብ (ደረሰኞች እና ክፍያዎች)' : '4. Financial Ledger (Invoices & Payments)'}</h2>
  <table>
    <thead><tr><th>${isAm ? 'የደረሰኝ መለያ' : 'Invoice ID'}</th><th>${isAm ? 'ልጅ' : 'Child'}</th><th>${isAm ? 'መጠን' : 'Amount'}</th><th>${isAm ? 'ሁኔታ' : 'Status'}</th><th>${isAm ? 'የመጨረሻ ቀን' : 'Due Date'}</th></tr></thead>
    <tbody>
      ${(financials.invoices || []).map((inv: any) => `<tr><td>#${escapeHtml(inv.id)}</td><td>${escapeHtml(inv.child_name || (isAm ? 'ልጅ #' : 'Child #') + inv.child_id)}</td><td><strong>${escapeHtml(formatCurrencyETB(Number(inv.amount), locale))}</strong></td><td>${escapeHtml(translateStatus(String(inv.status), dict))}</td><td>${inv.due_date ? escapeHtml(new Date(inv.due_date).toLocaleDateString(isAm ? 'am-ET' : 'en')) : '—'}</td></tr>`).join('') || `<tr><td colspan="5">${isAm ? 'ምንም ደረሰኝ አልተመዘገበም።' : 'No invoices recorded.'}</td></tr>`}
    </tbody>
  </table>

  <table>
    <thead><tr><th>${isAm ? 'የክፍያ መለያ' : 'Payment ID'}</th><th>${isAm ? 'ደረሰኝ #' : 'Receipt #'}</th><th>${isAm ? 'ልጅ' : 'Child'}</th><th>${isAm ? 'የተከፈለ መጠን' : 'Amount Paid'}</th><th>${isAm ? 'ዘዴ' : 'Method'}</th><th>${isAm ? 'ቀን' : 'Date'}</th></tr></thead>
    <tbody>
      ${(financials.payments || []).map((pay: any) => `<tr><td>#${escapeHtml(pay.id)}</td><td>${escapeHtml(pay.receipt_number || '—')}</td><td>${escapeHtml(pay.child_name || '—')}</td><td><strong>${escapeHtml(formatCurrencyETB(Number(pay.amount || 0), locale))}</strong></td><td>${escapeHtml(pay.payment_method || '—')}</td><td>${pay.verified_at || pay.created_at ? escapeHtml(new Date(pay.verified_at || pay.created_at).toLocaleDateString(isAm ? 'am-ET' : 'en')) : '—'}</td></tr>`).join('') || `<tr><td colspan="6">${isAm ? 'ምንም ክፍያ አልተመዘገበም።' : 'No payments recorded.'}</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <span>${isAm ? 'አንቀልባ የዴይኬር መድረክ — የመረጃ መዝገብ' : 'Ankelba Multi-Tenant Childcare Platform - Tenant Export Archive'}</span>
    <span>${isAm ? 'በዴይኬር አስተዳደር የተዘጋጀ' : 'Generated by Daycare Administration'}</span>
  </div>
</body>
</html>`;
}

function printDaycareRecords(data: any, preOpenedWindow: Window | null = null) {
  const html = buildDaycareReportHtml(data);
  if (preOpenedWindow && !preOpenedWindow.closed) {
    preOpenedWindow.document.open();
    preOpenedWindow.document.write(html);
    preOpenedWindow.document.close();
    setTimeout(() => {
      try {
        preOpenedWindow.focus();
        preOpenedWindow.print();
      } catch {
        // User can click the in-page Print button
      }
    }, 250);
    return;
  }

  // Popup-blocker safe fallback: print via hidden iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 2000);
      }
    }, 200);
  };
  document.body.appendChild(iframe);
}

export function SubscriptionNotice({ value, onOpen, hideAction = false }: { value: any; onOpen: () => void; hideAction?: boolean }) {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  const end = value?.subscription_ends_at && new Date(value.subscription_ends_at).getTime();
  if (!end || !Number.isFinite(end) || end > Date.now() + 3 * 86400000) return null;
  const expired = end <= Date.now();
  const msRemaining = end - Date.now();
  const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
  const daysOverdue = expired ? Math.max(0, Math.floor(Math.abs(msRemaining) / (1000 * 60 * 60 * 24))) : 0;

  return (
    <div
      role={expired ? "alert" : "status"}
      style={{
        background: expired ? "#fef2f2" : "#fffbeb",
        border: `1.5px solid ${expired ? "#f87171" : "#f59e0b"}`,
        borderRadius: 12,
        padding: "16px 20px",
        marginBottom: 20,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        flexWrap: "wrap",
      }}
    >
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <Badge
            tone={expired ? "red" : "gold"}
            value={
              expired
                ? (isAm ? (daysOverdue > 0 ? `ጊዜው አልፏል (${daysOverdue} ቀን)` : 'አባልነቱ አብቅቷል') : (daysOverdue > 0 ? `Overdue (${daysOverdue}d)` : 'Subscription Due'))
                : (isAm ? `አስቸኳይ፦ ${daysRemaining} ቀን ቀርቷል` : `Alert: ${daysRemaining} Day${daysRemaining === 1 ? '' : 's'} Left`)
            }
          />
          <strong style={{ color: expired ? "#991b1b" : "#92400e", fontSize: 15 }}>
            {expired
              ? (isAm ? 'የአባልነት ጊዜዎ አብቅቷል — አስቸኳይ እድሳት ያስፈልጋል።' : 'Your subscription is past due — renewal required.')
              : (isAm ? `አባልነትዎ በ${daysRemaining} ቀን ውስጥ ያበቃል` : `Your subscription ends in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`)}
          </strong>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: expired ? "#7f1d1d" : "#78350f" }}>
          {expired
            ? (isAm
                ? 'ሁሉንም የዴይኬር አስተዳደር አገልግሎቶች ለመመለስ አሁኑኑ ያድሱ። የልጆች መግቢያና መውጫ መዝገብ አሁንም ይሰራል።'
                : 'Renew immediately to restore full daycare administrative features. Essential child check-in and pickup remain operational.')
            : (isAm
                ? `አሁን ያለዎት የክፍያ ጊዜ ${dateLabel(value.subscription_ends_at, locale)} ላይ ያበቃል። አገልግሎቱ እንዳይቋረጥ እባክዎ የእድሳት ክፍያዎን ያጠናቅቁ።`
                : `Your current billing period expires on ${dateLabel(value.subscription_ends_at, locale)}. Complete your renewal payment within the remaining window to avoid disruption.`)}
        </p>
      </div>
      {!hideAction && (
        <Button variant={expired ? "danger" : "primary"} onClick={onOpen}>
          {expired ? (isAm ? 'አሁኑኑ አድስ' : 'Renew Subscription Now') : (isAm ? 'እድሳትን እይና ክፈል' : 'Review & Pay Renewal')}
        </Button>
      )}
    </div>
  );
}

export function DaycareSubscription({ onUpdated }: { onUpdated?: () => Promise<void> | void } = {}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === 'am';
  const [value, setValue] = useState<any>(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [intent, setIntent] = useState<any>(null), [provider, setProvider] = useState('cbe'), [reference, setReference] = useState(''), [suffix, setSuffix] = useState('');
  const [restartAcknowledged, setRestartAcknowledged] = useState(false);
  const [cancelIntentOpen, setCancelIntentOpen] = useState(false);
  const [cancelIntentAck, setCancelIntentAck] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<{ provider: 'telebirr' | 'cbe' | 'abyssinia'; institution: string }[]>([]);
  const [packages, setPackages] = useState<PackageOffer[]>([]);
  const [upgradeCycle, setUpgradeCycle] = useState<Cycle>('monthly');
  const [upgradeProvider, setUpgradeProvider] = useState('cbe');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportNotice, setExportNotice] = useState('');
  const [contactContext, setContactContext] = useState<ContactAdminContext | null>(null);
  useEffect(() => {
    let active = true;
    portalApi.publicPaymentSettings().then(result => {
      if (active) {
        const accounts = result.accounts.filter((account: any) => ['telebirr', 'cbe', 'abyssinia'].includes(account.provider));
        setBankAccounts(accounts);
        const first = accounts[0]?.provider || '';
        setProvider(first);
        setUpgradeProvider(first);
      }
    }).catch(reason => { if (active) setError(apiError(reason)); });
    portalApi.packages().then(result => {
      if (active) setPackages(Array.isArray(result) ? result : (result?.packages || []));
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const load = async () => {
    try {
      const summary = await portalApi.subscription(); setValue(summary);
      const recovery = window.sessionStorage.getItem('ankelba_renewal_resume');
      if (recovery) {
        const { id, token } = JSON.parse(recovery);
        const restored = { ...await portalApi.resumeRenewalIntent(id, token), token };
        window.sessionStorage.setItem(`ankelba_renewal_${summary.id}`, JSON.stringify(restored));
        window.sessionStorage.removeItem('ankelba_renewal_resume');
        setIntent(restored);
      } else {
        const saved = window.sessionStorage.getItem(`ankelba_renewal_${summary.id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (!parsed?.id || ['consumed', 'cancelled', 'resolved', 'rejected'].includes(parsed.status)) {
            window.sessionStorage.removeItem(`ankelba_renewal_${summary.id}`);
            setIntent(null);
          } else {
            setIntent(parsed);
          }
        }
      }
    } catch (e) { setError(apiError(e)); }
  };
  useEffect(() => { void load(); }, []);
  const saveIntent = (next: any) => { setIntent(next); try { if (value?.id) window.sessionStorage.setItem(`ankelba_renewal_${value.id}`, JSON.stringify(next)); } catch {} };
  const create = async () => { setBusy(true); setError(''); try { saveIntent(await portalApi.createRenewalIntent(provider as 'telebirr'|'cbe'|'abyssinia')); } catch (e) { setError(apiError(e)); } finally { setBusy(false); } };
  const startUpgrade = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const created = await portalApi.createUpgradeIntent({
        provider: upgradeProvider as 'telebirr' | 'cbe' | 'abyssinia',
        billing_cycle: upgradeCycle,
        package_code: 'premium',
      });
      saveIntent(created);
      await load();
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  };
  const check = async (verify: boolean) => {
    setBusy(true); setError('');
    try {
      const result = verify ? await portalApi.verifyPaymentIntent(intent.id, { token: intent.token, provider: intent.terms?.recipient_provider, reference, ...(intent.terms?.recipient_provider !== 'telebirr' && suffix ? { suffix } : {}) }) : await portalApi.paymentIntentStatus(intent.id, intent.token);
      saveIntent({ ...intent, ...result, token: intent.token });
      setNotice(result.message || (isAm ? 'ክፍያው እየታየ ነው። ቀድመው ከከፈሉ በድጋሚ አይክፈሉ።' : 'Payment is pending review. If you already paid, do not pay again.'));
      if (result.status === 'verified' || result.status === 'consumed') {
        const applied = await portalApi.applyRenewalIntent(intent.id, intent.token);
        try { window.sessionStorage.removeItem(`ankelba_renewal_${value.id}`); } catch { }
        setIntent(null); setNotice(renewalResultNotice(applied, locale)); await load(); await onUpdated?.();
      }
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  };
  const apply = async () => { setBusy(true); setError(''); try { const applied = await portalApi.applyRenewalIntent(intent.id, intent.token); try { window.sessionStorage.removeItem(`ankelba_renewal_${value.id}`); } catch { } setIntent(null); setNotice(renewalResultNotice(applied, locale)); await load(); await onUpdated?.(); } catch (e) { setError(apiError(e)); } finally { setBusy(false); } };
  const restart = async () => {
    if (!intent || !restartAcknowledged) return;
    setBusy(true); setError('');
    try {
      const current = { ...intent, ...await portalApi.paymentIntentStatus(intent.id, intent.token), token: intent.token };
      const expired = !!current.expires_at && new Date(current.expires_at).getTime() <= Date.now();
      if (['verified', 'consumed'].includes(current.status)) {
        saveIntent(current);
        setError(isAm ? 'ይህ ክፍያ ቀድሞ ተረጋግጧል። ገጹን አይዝጉት፤ ገና ካልተተገበረ ድጋፍ ሰጪውን ያነጋግሩ።' : 'This payment has already been confirmed. Keep this session and contact support if it has not been applied.');
        return;
      }
      if (!['rejected', 'resolved'].includes(current.status) && !expired) {
        saveIntent(current);
        setError(isAm ? 'ይህ የክፍያ ሂደት አሁንም ክፍት ነው። የደረሰኝ ቁጥሩን ማስተካከል ወይም ሁኔታውን ማደስ ይችላሉ።' : 'This payment session is still active. You can correct the reference or refresh its status.');
        return;
      }
      try { window.sessionStorage.removeItem(`ankelba_renewal_${value.id}`); } catch { }
      setIntent(null); setReference(''); setRestartAcknowledged(false);
    } catch (e) { setError(apiError(e)); }
    finally { setBusy(false); }
  };

  const handleExportData = async (format: 'pdf' | 'json') => {
    setExporting(true);
    setExportError('');
    setExportNotice('');
    // Open popup synchronously inside click handler so browsers do not block it
    const printWindow = format === 'pdf' ? window.open('', '_blank') : null;
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(`<html><body style="font-family:sans-serif;padding:32px;"><p>${dict.portal.subCard.generatingArchive}</p></body></html>`);
      printWindow.document.close();
    }
    try {
      const data = await portalApi.exportDaycareData();
      if (format === 'pdf') {
        printDaycareRecords(data, printWindow);
        setExportNotice(isAm ? 'ሊታተም የሚችል ሙሉ PDF መዝገብ ተከፍቷል።' : 'Complete printable PDF archive opened.');
      } else {
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${data.daycare?.slug || 'daycare'}_full_archive_${new Date().toISOString().slice(0, 10)}.json`;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        setExportNotice(isAm ? `${a.download} ወርዷል` : `Downloaded ${a.download}`);
      }
    } catch (err) {
      if (printWindow && !printWindow.closed) {
        try { printWindow.close(); } catch {}
      }
      setExportError(apiError(err));
    } finally {
      setExporting(false);
    }
  };

  const handleCancelSubscription = async () => {
    const cleanReason = cancelReason.trim();
    if (cleanReason.length < 12) {
      setError(isAm ? 'እባክዎ ቢያንስ 12 ፊደል ያለው የማቋረጫ ምክንያት ያስገቡ።' : 'Please enter a cancellation reason of at least 12 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await portalApi.cancelSubscription({
        reason: cleanReason,
        version: value?.version,
        request_key: `cancel_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      });
      setNotice(res.message || (isAm ? 'አባልነቱ በተሳካ ሁኔታ ተቋርጧል።' : 'Subscription successfully cancelled.'));
      setCancelModalOpen(false);
      setCancelReason('');
      await load();
      await onUpdated?.();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResumeSubscription = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await portalApi.resumeSubscription({
        reason: 'Daycare administrator resumed auto-renewal from portal',
        version: value?.version,
        request_key: `resume_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      });
      setNotice(res.message || (isAm ? 'አባልነትዎ ተመልሶ ነቅቷል።' : 'Subscription resumed.'));
      await load();
      await onUpdated?.();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const isCancelled = value?.subscription_status === 'cancelled' || value?.effective_status === 'cancelled';
  const isStandard = value && (value.package_code || value.subscription_terms?.code || value.subscription_plan || 'standard') !== 'premium';
  const plusOffer = packages.find(p => p.code === 'premium');
  const plusPrice = plusOffer ? offerPrice(plusOffer, upgradeCycle) : null;
  const endMs = value?.subscription_ends_at ? Date.parse(value.subscription_ends_at) : NaN;
  const canSelfResume = isCancelled && Number.isFinite(endMs) && endMs > Date.now();
  const daysLeft = Number.isFinite(endMs) ? Math.max(0, Math.ceil((endMs - Date.now()) / 86400000)) : null;
  const expiredIntent = !!intent?.expires_at && new Date(intent.expires_at).getTime() <= Date.now();
  const mayRestart = !!intent && !['verified','consumed'].includes(intent.status) && (expiredIntent || ['rejected','resolved','cancelled'].includes(intent.status));
  const isUpgradeIntent = intent?.terms?.upgrade_mode === 'immediate';
  const mayCancelIntent = (canCancelPaymentSession(intent) || (isUpgradeIntent && intent?.status === 'pending' && !intent?.payment_reference)) && !expiredIntent && !mayRestart;
  const cancelIntent = async () => {
    if (!intent || !cancelIntentAck || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (isUpgradeIntent) await portalApi.cancelUpgradeIntent();
      else await portalApi.cancelPaymentIntent(intent.id, intent.token);
      try { if (value?.id) window.sessionStorage.removeItem(`ankelba_renewal_${value.id}`); } catch {}
      setIntent(null);
      setReference('');
      setSuffix('');
      setCancelIntentOpen(false);
      setCancelIntentAck(false);
      setNotice(dict.checkout.sessionCancelledMsg);
      await load();
    } catch (e) { setError(apiError(e)); }
    finally { setBusy(false); }
  };
  return <div className="journey">{value && <SubscriptionNotice value={value} onOpen={() => {}} hideAction />}<Card title={dict.portal.subCard.title}><p>{dict.portal.subCard.subtitle}</p>{error && <p role="alert" className="j-error">{error}</p>}{notice && <p role="status">{notice}</p>}{value && <><Summary value={value} showPlanBreakdown/><label>{dict.portal.subCard.paymentMethod}<select value={provider} disabled={busy || !!intent || isCancelled} onChange={event=>setProvider(event.target.value)}><option value="">{dict.portal.subCard.chooseMethod}</option>{bankAccounts.map(bank=><option key={bank.provider} value={bank.provider}>{bank.institution}</option>)}</select></label>{!bankAccounts.length&&<p>{isAm ? 'እድሳት ከመጀመርዎ በፊት የመቀበያ ሂሳብ ያዘጋጁ።' : 'Configure a receiving account before starting a renewal.'}</p>}{isCancelled && <p className="j-muted" style={{ marginTop: 4 }}>{isAm ? 'የእድሳት ክፍያ ለመጀመር መጀመሪያ ከታች አባልነትዎን መልሰው ያንቁ።' : 'Resume your subscription below before starting a renewal payment.'}</p>}<Button onClick={create} disabled={busy || !!intent || isCancelled || ['paid','blocked'].includes(value.scheduled_change?.status) || !bankAccounts.some(bank=>bank.provider===provider)}>{value.scheduled_change ? dict.portal.subCard.payScheduled : dict.portal.subCard.startRenewal}</Button></>}</Card>
    {value && isStandard && !intent && !value.scheduled_change && !isCancelled && plusOffer && (
      <Card title={isAm ? 'ወደ Plus እቅድ ያሳድጉ' : 'Upgrade to Plus'}>
        <p className="j-muted" style={{ marginTop: 0 }}>
          {isAm
            ? `አሁኑኑ ከStandard ወደ Plus (${plusOffer.max_children} ልጆች፣ የዴይኬር ሱቅ፣ የስራ ሪፖርቶች፣ ራስ-ሰር ክፍያ እና የፈረቃ መርሐግብር) ያሳድጉ። ክፍያው እንደተረጋገጠ Plus ወዲያውኑ ይከፈታል።`
            : `Switch immediately from Standard to Plus (up to ${plusOffer.max_children} active children plus Shop, Business Reports, Billing Automation, and Shift Scheduling). Your new Plus billing cycle starts as soon as payment is verified.`}
        </p>
        <div className="j-form">
          <div className="j-summary">
            <label>{isAm ? 'የክፍያ ጊዜ' : 'Billing cycle'}
              <select value={upgradeCycle} disabled={busy} onChange={e => setUpgradeCycle(e.target.value as Cycle)}>
                <option value="monthly">{isAm ? 'ወርሃዊ' : 'Monthly'} · {priceLabel(offerPrice(plusOffer, 'monthly'), 'monthly', locale)}</option>
                <option value="six_month">{isAm ? 'የ6 ወር' : 'Six months'} · {priceLabel(offerPrice(plusOffer, 'six_month'), 'six_month', locale)}</option>
                <option value="annual">{isAm ? 'ዓመታዊ' : 'Annual'} · {priceLabel(offerPrice(plusOffer, 'annual'), 'annual', locale)}</option>
              </select>
            </label>
            <label>{dict.portal.subCard.paymentMethod}
              <select value={upgradeProvider} disabled={busy} onChange={e => setUpgradeProvider(e.target.value)}>
                <option value="">{dict.portal.subCard.chooseMethod}</option>
                {bankAccounts.map(bank => <option key={bank.provider} value={bank.provider}>{bank.institution}</option>)}
              </select>
            </label>
          </div>
          {plusPrice != null && <p style={{ margin: 0 }}><strong>{isAm ? 'የሚከፈለው መጠን፦ ' : 'Upgrade total: '}{priceLabel(plusPrice, upgradeCycle, locale)}</strong></p>}
          <div className="j-actions">
            <Button onClick={() => void startUpgrade()} disabled={busy || !bankAccounts.some(b => b.provider === upgradeProvider) || plusPrice == null}>
              {isAm ? 'ወደ Plus ማሻሻያ ክፍያ ጀምር' : 'Start Upgrade to Plus'}
            </Button>
          </div>
        </div>
      </Card>
    )}
    {intent && <Card title={isUpgradeIntent ? (isAm ? 'ወደ Plus የማሻሻያ ክፍያ' : 'Plus upgrade payment') : dict.portal.subCard.renewalTitle}><p>{isAm ? `${priceLabel(intent.terms?.price, intent.terms?.billing_cycle, locale)} ወደ ${[intent.recipient_institution,intent.recipient_name,intent.recipient].filter(Boolean).join(' · ') || 'የተዘጋጀው ሂሳብ'} ይክፈሉ። ${intent.terms?.recipient_provider==='cbe'?'ከዚያ የCBE ደረሰኝ ሊንክ ወይም FT ቁጥር ያስገቡ።':'ከዚያ የግብይት መለያ ቁጥርዎን ያስገቡ።'}` : `Pay ${priceLabel(intent.terms?.price, intent.terms?.billing_cycle, locale)} to ${[intent.recipient_institution,intent.recipient_name,intent.recipient].filter(Boolean).join(' · ') || 'the configured receiving account'}. ${intent.terms?.recipient_provider==='cbe'?'Then paste your CBE receipt link or enter your FT transaction reference.':'Then enter your transaction reference.'}`}</p><p role="status">{dict.portal.subCard.statusLabel}: {translateStatus(String(intent.status), dict)}</p>
      <VeritasReceiptDetails verification={intent.verification} status={intent.status} />
      {['verified','consumed'].includes(intent.status) ? <Button disabled={busy} onClick={apply}>{intent.status === 'consumed' ? (isAm ? 'የተመዘገበውን እድሳት አድስ' : 'Refresh recorded renewal') : (isAm ? 'የተረጋገጠውን እድሳት ተግብር' : 'Apply verified renewal')}</Button> : mayRestart ? <div className="j-panel">
        <p>{isAm ? 'ይህ የክፍያ ሂደት ከአሁን በኋላ ለማረጋገጫ ክፍት አይደለም። ቀድመው ከከፈሉ በድጋሚ አይክፈሉ፤ ደረሰኝዎን ይዘው የድጋፍ ቡድኑን ያነጋግሩ።' : 'This payment session is no longer available for verification. If you already paid, do not pay again; contact the platform team with your reference.'}</p>
        <label><input type="checkbox" checked={restartAcknowledged} onChange={e => setRestartAcknowledged(e.target.checked)} /> {isAm ? 'እንደገና መጀመር ቀድሞ የተከፈለውን ክፍያ እንደማይመልስ ወይም እንደማያስተላልፍ ተረድቻለሁ።' : 'I understand that starting again does not refund or transfer a previous payment.'}</label>
        <div className="j-actions">
          <Button variant="secondary" disabled={busy || !restartAcknowledged} onClick={() => void restart()}>{isAm ? 'አዲስ የክፍያ ሂደት ጀምር' : 'Start a new payment session'}</Button>
          <Button variant="ghost" onClick={() => setContactContext({ category: 'refund_request', daycareId: value?.id, daycareName: value?.name, paymentIntentId: intent.id, paymentReference: intent.payment_reference || reference.trim() || undefined, sourcePage: '/admin/subscription' })}>{isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}</Button>
        </div>
      </div> : !['telebirr', 'cbe', 'abyssinia'].includes(intent.terms?.recipient_provider) ? <div className="j-panel"><p>{isAm ? 'ይህ ሂደት የቀድሞ የክፍያ መንገድ ይጠቀማል። እባክዎ የድጋፍ ቡድኑን ያነጋግሩ። ቀድመው ከከፈሉ በድጋሚ አይክፈሉ።' : 'This session uses a previous payment method. Contact the platform team for review. If you already paid, do not pay again.'}</p><Button variant="secondary" onClick={() => setContactContext({ category: 'failed_payment', daycareId: value?.id, daycareName: value?.name, paymentIntentId: intent.id, paymentReference: intent.payment_reference || undefined, sourcePage: '/admin/subscription' })}>{isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}</Button></div> : <form className="j-form" onSubmit={e => { e.preventDefault(); void check(true); }}>
        <p><strong>{intent.recipient_institution}</strong></p>
        <ReceiptReference id={intent.id} token={intent.token} onReference={setReference} />
        <label>{intent.terms?.recipient_provider === 'telebirr' ? (isAm ? 'የቴሌብር የግብይት ቁጥር' : 'Telebirr transaction reference') : intent.terms?.recipient_provider === 'cbe' ? (isAm ? 'የCBE ደረሰኝ ሊንክ ወይም FT ቁጥር' : 'CBE receipt link or FT reference') : (isAm ? 'የግብይት መለያ ወይም የCBE ደረሰኝ ሊንክ' : 'Transaction reference or CBE receipt link')}<input required type="text" maxLength={intent.terms?.recipient_provider === 'cbe' ? 2048 : 150} value={reference} onChange={e => setReference(e.target.value)} placeholder={intent.terms?.recipient_provider === 'cbe' ? (isAm ? 'የደረሰኝ ሊንክ ይለጥፉ ወይም FT ቁጥር ያስገቡ' : 'Paste receipt link or enter FT reference') : (isAm ? 'የግብይት ቁጥር' : 'Transaction reference')} /></label>
        {intent.terms?.recipient_provider === 'abyssinia' && <><label>{isAm ? 'የሂሳብ መጨረሻ (5 አሃዞች)' : 'Account suffix (5 digits)'}<input inputMode="numeric" autoComplete="off" required pattern="[0-9]{5}" maxLength={5} value={suffix} onChange={event => setSuffix(event.target.value)} /></label><p>{isAm ? 'በደረሰኝዎ ላይ የሚፈለገውን ባለ 5 አሃዝ መጨረሻ ቁጥር ያስገቡ።' : 'Use the account suffix required by your receipt verification details.'}</p></>}
        <p>{isAm ? 'በደረሰኝዎ ላይ የሚታየውን ቁጥር ያስገቡ። ወዲያውኑ ሊረጋገጡ ያልቻሉ ክፍያዎች ለአስተዳዳሪ እይታ ይቆያሉ።' : 'Use the reference shown on your receipt. Payments that cannot be verified remain pending for operator review.'}</p>{busy && <p role="status">{dict.portal.subCard.checkingRef}</p>}{intent.message && <p role="status">{intent.message}</p>}
        <div className="j-actions"><Button type="submit" disabled={busy}>{dict.portal.subCard.verifyPayment}</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => void check(false)}>{dict.portal.subCard.refreshStatus}</Button><Button type="button" variant="ghost" onClick={() => setContactContext({ category: 'failed_payment', daycareId: value?.id, daycareName: value?.name, paymentIntentId: intent.id, paymentReference: intent.payment_reference || reference.trim() || undefined, sourcePage: '/admin/subscription' })}>{isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}</Button>{mayCancelIntent && !cancelIntentOpen && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setCancelIntentOpen(true); setCancelIntentAck(false); }}>{dict.checkout.cancelSessionBtn}</Button>}</div>
        {mayCancelIntent && cancelIntentOpen && <div className="j-panel" role="region" aria-label={dict.checkout.cancelSessionTitle} style={{ marginTop: 12 }}>
          <p style={{ marginTop: 0 }}><strong>{dict.checkout.cancelSessionTitle}</strong></p>
          <label><input type="checkbox" checked={cancelIntentAck} disabled={busy} onChange={e => setCancelIntentAck(e.target.checked)} /> {dict.checkout.cancelSessionAck}</label>
          <div className="j-actions"><Button type="button" disabled={busy || !cancelIntentAck} onClick={() => void cancelIntent()}>{dict.checkout.cancelSessionConfirm}</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => { setCancelIntentOpen(false); setCancelIntentAck(false); }}>{dict.checkout.cancelSessionKeep}</Button></div>
        </div>}
      </form>}</Card>}
    {value && (
      <Card title={dict.portal.dataSovereigntyTitle}>
        <p>
          {dict.portal.dataSovereigntyBody}
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <Button variant="secondary" disabled={exporting} onClick={() => void handleExportData('pdf')}>
            {exporting ? dict.common.loading : dict.portal.printCompletePdf}
          </Button>
          <Button variant="secondary" disabled={exporting} onClick={() => void handleExportData('json')}>
            {exporting ? dict.common.loading : dict.portal.downloadJsonArchive}
          </Button>
        </div>
        {exportError && <p role="alert" className="j-error" style={{ marginBottom: 14 }}>{exportError}</p>}
        {exportNotice && <p role="status" style={{ marginBottom: 14, color: '#065F46', fontWeight: 600 }}>{exportNotice}</p>}

        <div style={{ borderTop: '1px solid #eeece6', paddingTop: 16 }}>
          <h4 style={{ margin: '0 0 6px 0', fontSize: 15 }}>{dict.portal.subCard.cancelHeading}</h4>
          {isCancelled ? (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '14px 18px', color: '#92400e', fontSize: 13.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <strong>{isAm ? 'መቋረጡ ተይዟል፦' : 'Cancellation Scheduled:'}</strong>{' '}
                {isAm
                  ? `አባልነትዎ አይታደስም። ዴይኬርዎ እስከ ${dateLabel(value.subscription_ends_at, locale)}${daysLeft !== null ? ` (${daysLeft} ቀን ቀርቷል)` : ''} ድረስ ሙሉ በሙሉ ይሰራል።`
                  : <>Your subscription will not renew. Full access continues through <strong>{dateLabel(value.subscription_ends_at, locale)}</strong>{daysLeft !== null ? ` (${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining)` : ''}.</>}
              </div>
              {canSelfResume && (
                <Button variant="primary" disabled={busy} onClick={() => void handleResumeSubscription()}>
                  {isAm ? 'አባልነትን መልሰህ አንቃ' : 'Resume Subscription'}
                </Button>
              )}
            </div>
          ) : (
            <>
              <p className="j-muted" style={{ marginBottom: 12 }}>
                {isAm
                  ? `ማቋረጥ የሚቀጥለውን እድሳት ያስቆማል። አገልግሎትዎ እስከ ${dateLabel(value.subscription_ends_at, locale)} ድረስ ሳይቋረጥ ይቀጥላል። ከዚያ በኋላ መረጃዎ ተጠብቆ ለእይታ ብቻ ክፍት ይሆናል።`
                  : <>Cancelling will end your renewal cycles. Your access continues uninterrupted until <strong>{dateLabel(value.subscription_ends_at, locale)}</strong>. After this date, your data remains preserved and viewable in read-only mode.</>}
              </p>
              {!cancelModalOpen ? (
                <Button variant="danger" disabled={busy} onClick={() => setCancelModalOpen(true)}>
                  {isAm ? 'አባልነት አቋርጥ' : 'Cancel Subscription & Leave'}
                </Button>
              ) : (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: 18, marginTop: 12 }}>
                  <h4 style={{ color: '#991b1b', margin: '0 0 6px 0' }}>{isAm ? 'አባልነት ማቆምን ያረጋግጡ' : 'Confirm Subscription Cancellation'}</h4>
                  <p style={{ fontSize: 13, color: '#7f1d1d', margin: '0 0 12px 0' }}>
                    {isAm ? 'ከመውጣትዎ በፊት ከላይ ያለውን ሙሉ መዝገብዎን እንዲያወርዱ እንመክራለን። እባክዎ ቢያንስ 12 ፊደል ያለው ምክንያት ይጻፉ፦' : 'We recommend downloading your complete records archive above before cancelling. Please state your reason (at least 12 characters):'}
                  </p>
                  <label style={{ display: 'block', marginBottom: 12 }}>
                    <textarea
                      placeholder={isAm ? 'እባክዎ የሚያቋርጡበትን ምክንያት ይንገሩን…' : 'Please tell us why you are cancelling...'}
                      required
                      minLength={12}
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      style={{ width: '100%', minHeight: 70, padding: 8, borderRadius: 6, border: '1.5px solid #fca5a5', outline: 'none' }}
                    />
                    <span style={{ display: 'block', fontSize: 12, color: cancelReason.trim().length >= 12 ? '#065f46' : '#7f1d1d', marginTop: 4 }}>
                      {cancelReason.trim().length}/12 {isAm ? 'ፊደላት' : 'minimum characters'}
                    </span>
                  </label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <Button variant="danger" disabled={busy || cancelReason.trim().length < 12} onClick={() => void handleCancelSubscription()}>
                      {isAm ? 'መቋረጡን አረጋግጥ' : 'Confirm Cancellation'}
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => { setCancelModalOpen(false); setCancelReason(''); }}>
                      {isAm ? 'አባልነቱ ይቀጥል' : 'Keep Subscription'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    )}
    {value && <Card title={isAm ? 'የመድረክ አስተዳዳሪ ድጋፍ' : 'Platform Support & Inquiries'}>
      <p style={{ marginTop: 0 }}>{isAm ? 'ስለ አባልነት ማሻሻያ፣ የተመላሽ ክፍያ ጥያቄዎች፣ የእድሳት ክፍያ ማረጋገጫ ወይም የአካውንት እርዳታ በቀጥታ ለዋና አስተዳዳሪ መልእክት ይላኩ።' : 'Need help upgrading your plan, reconciling a failed transaction, or requesting a refund? Send a direct inquiry to the Platform Admin team.'}</p>
      <Button variant="secondary" onClick={() => setContactContext({ category: 'subscription_billing', daycareId: value?.id, daycareName: value?.name, paymentIntentId: intent?.id, paymentReference: intent?.payment_reference, sourcePage: '/admin/subscription' })}>
        {isAm ? 'ዋና አስተዳዳሪን ያነጋግሩ' : 'Contact Platform Admin'}
      </Button>
    </Card>}
    {value && <Card><History rows={value.history} /></Card>}
    <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />
  </div>;
}

export function PackageEditor({ offer, onSaved }: { offer: PackageOffer; onSaved: () => Promise<void> }) {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  const [draft, setDraft] = useState({ ...offer, reason: '' }), [error, setError] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false);
  useEffect(() => setDraft({ ...offer, reason: '' }), [offer]);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(''); setSaved(false); try { const { code, updated_at, features, feature_policy_version, ...body } = draft as any; await operatorApi.savePackage(offer.code, body); await onSaved(); setSaved(true); } catch (err) { setError(apiError(err)); } finally { setBusy(false); } };
  const tierScope = offer.code === 'premium'
    ? (isAm ? 'ዋና የእንክብካቤ ስራዎችን እና የሱቅ/ክምችት፣ የንጽጽር ሪፖርቶችን፣ ራስ-ሰር ክፍያን እና የሰራተኞች የፈረቃ መርሐግብርን ያካትታል።' : 'Includes core care workflows plus Shop & stock, Business reports & exports, Billing automation, and Front-desk shift scheduling.')
    : (isAm ? 'ዋና የእንክብካቤ ስራዎችን፣ የወሳጅ ማረጋገጫን፣ የጤና ማስታወቂያዎችን፣ መልዕክቶችን፣ ደረሰኞችን እና የባንክ ደረሰኝ ግምገማን ያካትታል።' : 'Includes core care workflows, authorized pickup verification, health alerts, messaging, manual invoices and receipt review.');
  const cycleLabels = isAm ? ['ወርሃዊ', 'የ6 ወር', 'ዓመታዊ'] : ['Monthly', 'Six months', 'Annual'];
  return <Card title={isAm ? `${offer.name} እቅድ` : `${offer.name} package`}><p className="j-muted" style={{ marginTop: 0 }}>{tierScope}</p><form className="j-form" onSubmit={submit}>
    <label>{isAm ? 'ስም' : 'Name'}<input required value={draft.name} maxLength={80} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
    <label>{isAm ? 'መግለጫ' : 'Description'}<textarea required minLength={12} maxLength={300} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
    <label>{isAm ? 'የንቁ ልጆች ብዛት ገደብ' : 'Active-child capacity'}<input type="number" required min={1} max={1000} value={draft.max_children} onChange={e => setDraft({ ...draft, max_children: Number(e.target.value) })} /></label>
    {(['monthly_price', 'six_month_price', 'annual_price'] as const).map((key, i) => <label key={key}>{cycleLabels[i]} {isAm ? 'ዋጋ · ብር' : 'price · ETB'}<input type="number" min={0.01} step="0.01" value={draft[key] ?? ''} onChange={e => setDraft({ ...draft, [key]: e.target.value || null })} /></label>)}
    <label><span><input type="checkbox" checked={draft.available} onChange={e => setDraft({ ...draft, available: e.target.checked })} /> {isAm ? 'ማመልከቻዎችን ተቀበል' : 'Accept applications'}</span></label>
    <label>{isAm ? 'የለውጡ ምክንያት' : 'Reason for change'}<textarea required minLength={12} maxLength={1000} value={draft.reason} onChange={e => setDraft({ ...draft, reason: e.target.value })} /></label>
    {error && <p role="alert" className="j-error">{error}</p>}{saved && <p role="status">{isAm ? 'እቅዱ ተቀምጧል።' : 'Package saved.'}</p>}<Button type="submit" disabled={busy}>{isAm ? 'እቅዱን አስቀምጥ' : 'Save package'}</Button>
  </form></Card>;
}

type PaymentStatusFilter = 'all' | 'confirmed' | 'verification_pending' | 'pending' | 'failed' | 'resolved';

const PAYMENT_STATUS_TONES: Record<string, string> = {
  verified: 'green',
  consumed: 'green',
  verification_pending: 'gold',
  pending: 'blue',
  rejected: 'red',
  cancelled: 'neutral',
  expired: 'neutral',
  resolved: 'neutral',
};

function PaymentReview({
  onOpenApplication,
  onManageDaycareSubscription,
}: {
  onOpenApplication?: (applicationId: number) => void;
  onManageDaycareSubscription?: (daycareId: number) => void;
}) {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const [items, setItems] = useState<any[]>([]), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState({ all: 0, confirmed: 0, verification_pending: 0, pending: 0, failed: 0, resolved: 0, confirmed_etb: 0 });
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | 'cbe' | 'telebirr' | 'abyssinia'>('all');
  const [reason, setReason] = useState(''), [evidence, setEvidence] = useState(''), [outcome, setOutcome] = useState('refund_recorded');
  const [verifiedReference, setVerifiedReference] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null), [action, setAction] = useState<'review' | 'resolve' | 'apply'>('resolve');
  const [search, setSearch] = useState(''), [query, setQuery] = useState(''), [offset, setOffset] = useState(0), [total, setTotal] = useState(0), [loading, setLoading] = useState(true);
  const request = useRef(0);
  const limit = 25;
  const load = async () => {
    const current = ++request.current;
    setLoading(true);
    try {
      const result = await operatorApi.paymentIntents({ search: query, status: statusFilter, provider: providerFilter, offset, limit });
      if (current === request.current) {
        setItems(Array.isArray(result.items) ? result.items : []);
        setTotal(Number(result.total || 0));
        if (result.counts) setCounts(result.counts);
        setError('');
      }
    } catch (e) { if (current === request.current) setError(apiError(e)); }
    finally { if (current === request.current) setLoading(false); }
  };
  useEffect(() => { void load(); return () => { request.current++; }; }, [query, statusFilter, providerFilter, offset]);
  const open = (id: string, next: typeof action) => {
    setExpandedId(id);
    setSelected(id);
    setAction(next);
    setReason('');
    setEvidence('');
    setVerifiedReference('');
    setConfirmed(false);
    setOutcome('refund_recorded');
  };
  const perform = async (item: any, decision?: 'approve' | 'reject') => {
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { version: item.version, reason: reason.trim() };
      const result = action === 'review' ? await operatorApi.reviewPaymentIntent(item.id, decision === 'approve' ? { ...payload, decision, verified_reference: verifiedReference.trim(), evidence_reference: evidence.trim(), amount_and_receiver_confirmed: confirmed } : { ...payload, decision })
        : action === 'resolve' ? await operatorApi.resolvePaymentIntent(item.id, { ...payload, outcome, evidence_reference: evidence.trim() })
          : await operatorApi.applyPaymentIntent(item.id, { ...payload, acknowledge_restart: confirmed });
      setNotice(result.message || (action === 'resolve' ? (isAm ? 'ውሳኔው ተመዝግቧል። በአንቀልባ በኩል ተመላሽ አልተላከም።' : 'Resolution recorded. No refund was sent by Ankelba.') : action === 'apply' ? (isAm ? 'የተረጋገጠው ክፍያ በአባልነቱ ላይ ተተግብሯል።' : 'Verified payment applied to the subscription.') : (isAm ? 'የክፍያው ግምገማ ተመዝግቧል።' : 'Renewal payment review recorded.')));
      setSelected(null); setReason(''); await load();
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  };
  const providerLabel = (code?: string | null) =>
    code === 'telebirr' ? 'Telebirr' : code === 'cbe' ? 'CBE' : code === 'abyssinia' ? 'Bank of Abyssinia' : (isAm ? 'አልተመረጠም' : 'Pending method');

  return <Card
    title={isAm ? 'የክፍያ ታሪክ እና ሁኔታዎች' : 'Payment History & Statuses'}
    action={<Button variant="secondary small" icon="refresh" disabled={loading} onClick={() => void load()}>{isAm ? 'አድስ' : 'Refresh'}</Button>}
  >
    <p className="j-muted" style={{ marginTop: 0 }}>
      {isAm
        ? 'የሁሉንም የምዝገባ እና የእድሳት ክፍያዎች ሙሉ ታሪክ፣ የባንክ ማረጋገጫ ውጤቶች እና ሁኔታዎች እዚህ ይከታተሉ። የአዲስ ዴይኬር የእጅ ግምገማ ምዝገባዎች የሚጸድቁት በማመልከቻዎች ገጽ ላይ ነው።'
        : 'Audit subscription payment histories, bank verification outcomes, and statuses. Registrations awaiting manual payment review are reviewed and approved on the Applications page.'}
    </p>

    <div className="p-chart-summary-line" style={{ marginBottom: 16 }}>
      <span><strong>{counts.all}</strong> {isAm ? 'ጠቅላላ ክፍያዎች' : 'total sessions'}</span>
      <span>·</span>
      <span><strong>{counts.confirmed}</strong> {isAm ? 'የተረጋገጡ' : 'verified / applied'} ({formatCurrencyETB(counts.confirmed_etb || 0, locale)})</span>
      <span>·</span>
      <span><strong>{counts.verification_pending}</strong> {isAm ? 'ግምገማ የሚጠብቁ' : 'pending review'}</span>
      <span>·</span>
      <span><strong>{counts.failed}</strong> {isAm ? 'ያልተሳኩ / ጊዜ ያለፈባቸው' : 'failed / expired'}</span>
    </div>

    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
      <div className="p-tabs" style={{ marginBottom: 0 }}>
        {([
          ['all', isAm ? 'ሁሉም' : 'All', counts.all],
          ['confirmed', isAm ? 'የተረጋገጡ' : 'Verified & Applied', counts.confirmed],
          ['verification_pending', isAm ? 'በግምገማ ላይ' : 'Pending Review', counts.verification_pending],
          ['pending', isAm ? 'ደረሰኝ የሚጠብቁ' : 'Awaiting Proof', counts.pending],
          ['failed', isAm ? 'ያልተሳኩ / የቆሙ' : 'Failed / Expired', counts.failed],
          ['resolved', isAm ? 'ውሳኔ የተሰጣቸው' : 'Resolved', counts.resolved],
        ] as [PaymentStatusFilter, string, number][]).map(([key, labelText, cnt]) => (
          <button
            key={key}
            type="button"
            className={statusFilter === key ? 'active' : ''}
            onClick={() => { setOffset(0); setStatusFilter(key); }}
          >
            {labelText} ({cnt})
          </button>
        ))}
      </div>

      <form
        style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}
        onSubmit={e => { e.preventDefault(); setOffset(0); setQuery(search.trim()); }}
      >
        <select
          aria-label={isAm ? 'በባንክ አጣራ' : 'Filter by provider'}
          value={providerFilter}
          onChange={e => { setOffset(0); setProviderFilter(e.target.value as any); }}
          style={{ padding: '8px 12px', borderRadius: 10, border: '1.5px solid #dcd8cc', fontSize: 13.5, background: '#fff', fontFamily: 'inherit' }}
        >
          <option value="all">{isAm ? 'ሁሉም ባንኮች' : 'All Providers'}</option>
          <option value="cbe">CBE</option>
          <option value="telebirr">Telebirr</option>
          <option value="abyssinia">Bank of Abyssinia</option>
        </select>
        <input
          value={search}
          maxLength={150}
          placeholder={isAm ? 'ኢሜይል፣ ዴይኬር ወይም መለያ ቁጥር…' : 'Search email, daycare, or reference…'}
          onChange={e => setSearch(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 10, border: '1.5px solid #dcd8cc', fontSize: 13.5, minWidth: 220, background: '#fff', fontFamily: 'inherit' }}
        />
        <Button type="submit" variant="secondary small" disabled={loading}>{dict.common.search}</Button>
      </form>
    </div>

    {error && <p role="alert" className="j-error">{error}</p>}
    {notice && <p role="status" className="p-notice">{notice}</p>}

    {loading ? (
      <p role="status">{isAm ? 'የክፍያ ታሪክን በመጫን ላይ…' : 'Loading payment history…'}</p>
    ) : !items.length ? (
      <div style={{ textAlign: 'center', padding: '36px 16px', border: '1px dashed #dcd8cc', borderRadius: 12 }}>
        <p style={{ margin: 0, fontWeight: 700, color: '#10263b' }}>{isAm ? 'በዚህ ማጣሪያ ምንም የክፍያ ታሪክ አልተገኘም።' : 'No payment records match this filter.'}</p>
      </div>
    ) : (
      <div className="p-table-wrap" style={{ overflowX: 'auto', border: '1px solid #eeece6', borderRadius: 12 }}>
        <table className="p-table" style={{ width: '100%', minWidth: 880, tableLayout: 'auto' }}>
          <thead>
            <tr>
              <th>{isAm ? 'ቀን' : 'Date'}</th>
              <th>{isAm ? 'መለያ / ዴይኬር' : 'Account / Center'}</th>
              <th>{isAm ? 'እቅድ እና ጊዜ' : 'Plan & Cycle'}</th>
              <th>{isAm ? 'መጠን' : 'Amount'}</th>
              <th>{isAm ? 'ዘዴ እና የደረሰኝ ቁጥር' : 'Method & Reference'}</th>
              <th>{isAm ? 'መዳረሻ' : 'Target'}</th>
              <th>{isAm ? 'ሁኔታ' : 'Status'}</th>
              <th style={{ textAlign: 'right' }}>{isAm ? 'ዝርዝር' : 'Details'}</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => {
              const effStatus = item.effective_status || item.status;
              const tone = PAYMENT_STATUS_TONES[effStatus] || 'neutral';
              const isExpanded = expandedId === item.id;
              const canResolve = (item.status === 'verified' && !item.application_id) || (item.status === 'consumed' && item.application_status === 'rejected');
              const isRenewalPendingReview = Boolean(item.daycare_id) && (item.status === 'verification_pending' || (item.status === 'pending' && !['telebirr', 'cbe', 'abyssinia'].includes(item.terms?.recipient_provider)));
              return (
                <React.Fragment key={item.id}>
                  <tr>
                    <td style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {dateLabel(item.created_at, locale)}
                    </td>
                    <td>
                      <strong style={{ display: 'block', color: '#10263b', fontSize: 13.5 }}>{item.daycare_name || item.application_name || item.email}</strong>
                      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{item.email}</span>
                    </td>
                    <td style={{ fontSize: 13.5 }}>
                      <strong style={{ textTransform: 'capitalize' }}>{item.terms?.name || item.terms?.code || '—'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {String(item.terms?.billing_cycle || '').replaceAll('_', ' ') || '—'}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {formatCurrencyETB(Number(item.amount || 0), locale)}
                    </td>
                    <td style={{ fontSize: 13 }}>
                      <div>{providerLabel(item.provider || item.terms?.recipient_provider)}</div>
                      <code style={{ fontSize: 12, color: '#334155', wordBreak: 'break-all' }}>
                        {item.payment_reference || (isAm ? 'አልተሰጠም' : 'Not provided')}
                      </code>
                    </td>
                    <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {item.daycare_id
                        ? (isAm ? `እድሳት · ዴይኬር #${item.daycare_id}` : `Renewal · Center #${item.daycare_id}`)
                        : item.application_id
                          ? (isAm ? `ማመልከቻ #${item.application_id} (${translateStatus(item.application_status || 'pending', dict)})` : `Application #${item.application_id} (${translateStatus(item.application_status || 'pending', dict)})`)
                          : (isAm ? 'የምዝገባ ሂደት' : 'Checkout session')}
                    </td>
                    <td>
                      <Badge value={translateStatus(effStatus, dict)} tone={tone} />
                      {Number(item.failed_attempts || 0) > 0 && effStatus === 'verification_pending' && (
                        <div style={{ fontSize: 11.5, color: '#b45309', marginTop: 2 }}>
                          {isAm ? `${item.failed_attempts}/3 ሙከራ` : `${item.failed_attempts}/3 attempts`}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Button
                        variant="secondary small"
                        onClick={() => {
                          if (isExpanded) { setExpandedId(null); setSelected(null); }
                          else { setExpandedId(item.id); setSelected(null); }
                        }}
                      >
                        {isExpanded ? (isAm ? 'ዝጋ' : 'Hide') : (isAm ? 'ዝርዝር እይ' : 'Inspect')}
                      </Button>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={8} style={{ background: '#fbfaf5', padding: '16px 20px' }}>
                        <div style={{ display: 'grid', gap: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: 13, color: '#475569' }}>
                            <span><strong>{isAm ? 'የክፍያ መለያ፦' : 'Session ID:'}</strong> <code>{item.id}</code></span>
                            <span><strong>{isAm ? 'ተቀባይ ሂሳብ፦' : 'Recipient:'}</strong> {item.recipient || '—'}</span>
                            <span><strong>{isAm ? 'ማብቂያ ጊዜ፦' : 'Expires:'}</strong> {item.expires_at ? dateLabel(item.expires_at, locale) : '—'}</span>
                          </div>

                          <VeritasReceiptDetails verification={item.verification} status={item.status} />

                          {item.review_reason && (
                            <p style={{ margin: 0, fontSize: 13 }}><strong>{isAm ? 'የግምገማ ማስታወሻ፦' : 'Review note:'}</strong> {item.review_reason}</p>
                          )}
                          {item.resolution && (
                            <p style={{ margin: 0, fontSize: 13 }}>
                              <strong>{isAm ? 'ውሳኔ፦' : 'External resolution:'}</strong> {translateStatus(String(item.resolution.outcome), dict)} · {item.resolution.evidence_reference} · {item.resolution.reason}
                            </p>
                          )}

                          {selected !== item.id ? (
                            <div className="j-actions" style={{ marginTop: 4 }}>
                              {!item.daycare_id && item.application_id && onOpenApplication && (
                                <Button variant="primary small" onClick={() => onOpenApplication(item.application_id)}>
                                  {isAm ? 'በማመልከቻዎች ገጽ ላይ እይ →' : 'Review on Applications Page →'}
                                </Button>
                              )}
                              {item.daycare_id && onManageDaycareSubscription && (
                                <Button variant="secondary small" onClick={() => onManageDaycareSubscription(item.daycare_id)}>
                                  {isAm ? 'የዴይኬር አባልነትን ክፈት' : 'Open Center Subscription'}
                                </Button>
                              )}
                              {isRenewalPendingReview && (
                                <Button variant="secondary small" onClick={() => open(item.id, 'review')}>
                                  {isAm ? 'የእድሳት ክፍያውን ገምግም' : 'Review renewal payment'}
                                </Button>
                              )}
                              {item.status === 'verified' && item.daycare_id && (
                                <Button variant="secondary small" onClick={() => open(item.id, 'apply')}>
                                  {isAm ? 'የተረጋገጠ እድሳት ተግብር' : 'Apply verified renewal'}
                                </Button>
                              )}
                              {canResolve && (
                                <Button variant="secondary small" onClick={() => open(item.id, 'resolve')}>
                                  {isAm ? 'ውሳኔ መዝግብ' : 'Record external resolution'}
                                </Button>
                              )}
                            </div>
                          ) : (
                            <div className="j-form" style={{ background: '#fff', border: '1px solid #dcd8cc', borderRadius: 10, padding: 14 }}>
                              {action === 'review' && (
                                <>
                                  <p style={{ margin: 0 }}>{isAm ? 'ከማረጋገጥዎ በፊት የእድሳት ግብይቱን፣ ትክክለኛውን መጠንና ተቀባይ ሂሳቡን በራስዎ ያረጋግጡ።' : 'Independently verify the renewal transaction amount and receiving account before confirming.'}</p>
                                  <label>{isAm ? 'በራስዎ የተረጋገጠ የግብይት መለያ' : 'Independently verified transaction reference'}<input minLength={4} maxLength={150} value={verifiedReference} onChange={e => setVerifiedReference(e.target.value)} /></label>
                                  <label>{isAm ? 'የማረጋገጫ ወይም የማስረጃ መለያ' : 'Evidence or verification reference'}<input minLength={4} maxLength={200} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
                                  <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> {isAm ? 'ትክክለኛው መጠን እና ተቀባዩ ከዚህ ክፍያ ጋር መመሳሰላቸውን በግል አረጋግጫለሁ።' : 'I independently confirmed the exact amount and receiver match this payment.'}</label>
                                </>
                              )}
                              {action === 'resolve' && (
                                <>
                                  <p style={{ margin: 0 }}>{isAm ? 'ከአንቀልባ ውጭ የተፈጸመ እርምጃን ይመዝግቡ። ይህ ተመላሽ አይልክም ወይም ክሬዲት አይሰጥም።' : 'Record an action completed or agreed outside Ankelba. This does not send a refund or issue a credit.'}</p>
                                  <label>{isAm ? 'የውሳኔው ውጤት' : 'Resolution outcome'}<select value={outcome} onChange={e => setOutcome(e.target.value)}><option value="refund_recorded">{isAm ? 'ከውጭ የተመዘገበ ተመላሽ' : 'Refund recorded externally'}</option><option value="credit_recorded">{isAm ? 'ከውጭ የተመዘገበ ክሬዲት' : 'Credit recorded externally'}</option><option value="other_resolved">{isAm ? 'ሌላ ውሳኔ ተመዝግቧል' : 'Other resolution recorded'}</option></select></label>
                                  <label>{isAm ? 'ማስረጃ ወይም መለያ' : 'Evidence or reference'}<input required minLength={4} maxLength={200} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
                                </>
                              )}
                              {action === 'apply' && (
                                <>
                                  <p style={{ margin: 0 }}>{isAm ? 'አባልነቱንና ክፍያውን ካረጋገጡ በኋላ ይህን የተረጋገጠ እድሳት ይተግብሩ።' : 'Apply this already verified renewal after checking the subscription and payment.'}</p>
                                  <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> {isAm ? 'ዴይኬሩ አስፈላጊ ከሆነ በአዲስ የክፍያ መነሻ ቀን ተስማምቷል።' : 'The daycare has agreed to a new billing start date if needed.'}</label>
                                </>
                              )}
                              <label>{isAm ? 'ዝርዝር እና ምክንያት' : 'Details and reason'}<textarea required minLength={12} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label>
                              <div className="j-actions">
                                {action === 'review' ? (
                                  <>
                                    <Button disabled={busy || reason.trim().length < 12 || verifiedReference.trim().length < 4 || evidence.trim().length < 4 || !confirmed} onClick={() => void perform(item, 'approve')}>{isAm ? 'ክፍያውን አረጋግጥ' : 'Confirm payment'}</Button>
                                    <Button variant="danger" disabled={busy || reason.trim().length < 12} onClick={() => void perform(item, 'reject')}>{isAm ? 'ክፍያውን ውድቅ አድርግ' : 'Reject payment'}</Button>
                                  </>
                                ) : (
                                  <Button disabled={busy || reason.trim().length < 12 || (action === 'resolve' && evidence.trim().length < 4) || (action === 'apply' && !confirmed)} onClick={() => void perform(item)}>
                                    {action === 'resolve' ? (isAm ? 'ውሳኔውን መዝግብ' : 'Record external resolution') : (isAm ? 'የተረጋገጠ እድሳት ተግብር' : 'Apply verified renewal')}
                                  </Button>
                                )}
                                <Button variant="ghost" disabled={busy} onClick={() => setSelected(null)}>{dict.common.cancel}</Button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    )}

    {total > 0 && (
      <div className="j-actions" style={{ marginTop: 14, justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="j-muted">{isAm ? `ከ${total} ውስጥ ${offset + 1}–${Math.min(offset + limit, total)} እየታየ ነው` : `Showing ${offset + 1}–${Math.min(offset + limit, total)} of ${total}`}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary small" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>{dict.portal.ui.previous}</Button>
          <Button variant="secondary small" disabled={loading || offset + limit >= total} onClick={() => setOffset(offset + limit)}>{dict.portal.ui.next}</Button>
        </div>
      </div>
    )}
  </Card>;
}

function PaymentSettings() {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  const empty = { enabled: false, account_holder: '', account_number: '' };
  const [settings, setSettings] = useState({ accounts: { telebirr: { ...empty }, cbe: { ...empty }, abyssinia: { ...empty } }, version: 1 });
  const [reason, setReason] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  useEffect(() => { let active = true; operatorApi.subscriptionPaymentSettings().then(value => { if (active) setSettings({ ...value, accounts: { telebirr: { ...empty }, cbe: { ...empty }, abyssinia: { ...empty }, ...value.accounts } }); }).catch(value => { if (active) setError(apiError(value)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (busy) return; setBusy(true); setError(''); setNotice(''); try { setSettings(await operatorApi.saveSubscriptionPaymentSettings({ accounts: settings.accounts, version: settings.version, reason })); setReason(''); setNotice(isAm ? 'የመቀበያ ሂሳቦች ለአዳዲስ የክፍያ ሂደቶች ተቀምጠዋል። የቀድሞዎቹ አልተለወጡም።' : 'Receiving accounts saved for new payment sessions. Existing payment details are unchanged.'); } catch (value) { setError(apiError(value)); } finally { setBusy(false); } };
  return <Card title={isAm ? 'የአባልነት ክፍያ መቀበያ ሂሳቦች' : 'Subscription receiving accounts'}><p>{isAm ? 'ቴሌብር፣ CBE እና አቢሲኒያ ባንክን ለየብቻ ያዘጋጁ። የሂሳብ ቁጥሩንና የባለቤቱን ስም ካረጋገጡ በኋላ ይክፈቱት።' : 'Configure Telebirr, CBE and Bank of Abyssinia separately. Enable a payment method after confirming its receiving details and account-holder name.'}</p>
    {error && <p role="alert" className="j-error">{error}</p>}{notice && <p role="status">{notice}</p>}
    {loading ? <p>{isAm ? 'ሂሳቦችን በመጫን ላይ…' : 'Loading accounts…'}</p> : <form className="j-form" onSubmit={save}>
      {(['cbe', 'abyssinia', 'telebirr'] as const).map(code => {
        const account = settings.accounts[code];
        const name = code === 'telebirr' ? (isAm ? 'ቴሌብር (Telebirr)' : 'Telebirr') : code === 'cbe' ? (isAm ? 'የኢትዮጵያ ንግድ ባንክ (CBE)' : 'Commercial Bank of Ethiopia') : (isAm ? 'አቢሲኒያ ባንክ' : 'Bank of Abyssinia');
        const change = (patch: Partial<typeof account>) => setSettings(previous => ({ ...previous, accounts: { ...previous.accounts, [code]: { ...previous.accounts[code], ...patch } } }));
        return <section className="j-panel" key={code}><h3>{name}</h3>
          <label><input type="checkbox" disabled={busy} checked={account.enabled} onChange={event => change({ enabled: event.target.checked })} /> {isAm ? `በ${name} የአባልነት ክፍያ ተቀበል` : `Accept subscription payments through ${name}`}</label>
          <label>{isAm ? 'የሂሳብ ባለቤት ስም' : 'Account holder name'}<input required={account.enabled} disabled={busy || !account.enabled} minLength={2} maxLength={150} value={account.account_holder} onChange={event => change({ account_holder: event.target.value })} /></label>
          <label>{code === 'telebirr' ? (isAm ? 'የቴሌብር ስልክ ቁጥር' : 'Telebirr phone number') : (isAm ? 'መቀበያ የሂሳብ ቁጥር' : 'Receiving account number')}<input inputMode="numeric" autoComplete="off" required={account.enabled} disabled={busy || !account.enabled} pattern={code === 'telebirr' ? '(0[79][0-9]{8}|251[79][0-9]{8})' : '[0-9]{6,30}'} maxLength={30} value={account.account_number} onChange={event => change({ account_number: event.target.value })} /></label>
        </section>;
      })}
      <label>{isAm ? 'የለውጡ ምክንያት' : 'Reason for change'}<textarea required minLength={12} maxLength={1000} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <Button type="submit" disabled={busy}>{isAm ? 'መቀበያ ሂሳቦችን አስቀምጥ' : 'Save receiving accounts'}</Button>
    </form>}
  </Card>;
}

function ManageSubscription({ value, offers, onSaved, onRefreshOffers }: { value: any; offers: PackageOffer[]; onSaved: () => Promise<void>; onRefreshOffers: () => Promise<void> }) {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  const [action, setAction] = useState<'cancel' | 'resume' | 'change_package' | 'authorize_restart'>(value.subscription_status === 'cancelled' ? 'resume' : 'cancel');
  const [code, setCode] = useState<'standard' | 'premium'>(value.subscription_terms?.code || 'standard');
  const [cycle, setCycle] = useState<Cycle>(value.billing_cycle || 'monthly');
  const [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [restartAgreed, setRestartAgreed] = useState(false);
  const requestKey = useRef('');
  useEffect(() => {
    requestKey.current = `subscription_${globalThis.crypto?.randomUUID?.().replaceAll('-', '') || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
  }, [value.id, value.version, action, code, cycle, reason]);
  useEffect(() => { setAction(value.subscription_status === 'cancelled' ? 'resume' : 'cancel'); }, [value.id, value.subscription_status]);
  useEffect(() => { if (!offers.some(offer => offer.available && offer.code === code)) { const first = offers.find(offer => offer.available); if (first) setCode(first.code); } }, [offers, code]);
  const selectedOffer = offers.find(offer => offer.code === code && offer.available);
  const selectedPrice = selectedOffer && offerPrice(selectedOffer, cycle);
  const paidThrough = value.subscription_ends_at && new Date(value.subscription_ends_at).getTime() > Date.now();
  const canChange = !value.scheduled_change && (!paidThrough || value.subscription_status === 'active') && selectedPrice != null && Number(selectedPrice) > 0;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !requestKey.current || (action === 'change_package' && !canChange) || (action === 'authorize_restart' && !restartAgreed)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const body: any = { action, version: value.version, request_key: requestKey.current, reason: reason.trim() };
      if (action === 'change_package') Object.assign(body, { package_code: code, billing_cycle: cycle, terms_version: selectedOffer?.version });
      if (action === 'authorize_restart') {
        await operatorApi.authorizeRenewalRestart(value.id, { version: value.version, reason: reason.trim(), acknowledge_restart: true });
      } else {
        await operatorApi.subscriptionAction(value.id, body);
      }
      await onSaved();
      setReason(''); setRestartAgreed(false);
      if (action === 'authorize_restart') setAction('cancel');
      setNotice(action === 'authorize_restart' ? (isAm ? 'ክፍያን እንደገና መጀመር ተፈቅዷል። ክፍያው እስኪረጋገጥ ድረስ ዴይኬሩ ለንባብ ብቻ ሆኖ ይቆያል።' : 'Payment restart authorized. The daycare remains read-only until payment is verified.') : (isAm ? 'የአባልነት እርምጃው ተመዝግቧል።' : 'Subscription action recorded.'));
    } catch (e: any) {
      setError(apiError(e));
      if (e?.response?.status === 409) {
        try { await onRefreshOffers(); await onSaved(); } catch { /* The current error remains visible; the operator can retry after refreshing. */ }
      }
    } finally { setBusy(false); }
  };
  return <form className="j-form" onSubmit={submit}>
    <h3>{isAm ? 'አባልነት አስተዳድር' : 'Manage subscription'}</h3>
    <label>{isAm ? 'እርምጃ' : 'Action'}<select value={action} disabled={busy} onChange={e => { setRestartAgreed(false); setAction(e.target.value as typeof action); }}>
      {value.subscription_status === 'cancelled' ? <option value="resume">{isAm ? 'እድሳትን ቀጥል' : 'Resume renewal'}</option> : <option value="cancel">{isAm ? 'የወደፊት እድሳትን አቁም' : 'Cancel future renewal'}</option>}
      <option value="change_package">{isAm ? 'በሌላ የእቅድ ውል ተስማማ' : 'Agree different package terms'}</option>
      {value.renewal_restart_eligible && <option value="authorize_restart">{isAm ? 'ጊዜው ያለፈበትን ክፍያ እንደገና መጀመር ፍቀድ' : 'Authorize overdue payment restart'}</option>}
    </select></label>
    {action === 'cancel' && <p>{isAm ? `የወደፊት እድሳት ይቆማል። አሁን ያለው የተከፈለበት ጊዜ እስከ ${dateLabel(value.subscription_ends_at, locale)} ድረስ ይቀጥላል።` : `Future renewal will be cancelled. The current paid period remains available through ${dateLabel(value.subscription_ends_at, locale)}.`}</p>}
    {action === 'resume' && <p>{isAm ? 'ቀደም ሲል በነበረው ውል መሰረት እድሳቱን ይቀጥሉ። ዴይኬሩ ለቀጣዩ ጊዜ የተረጋገጠ ክፍያ ያስፈልገዋል።' : 'Resume renewal using the previously agreed terms. The daycare still needs a verified payment for the next period.'}</p>}
    {value.renewal_restart_authorization?.expires_at && new Date(value.renewal_restart_authorization.expires_at).getTime() > Date.now() &&
      <p role="status">{isAm ? `ጊዜው ያለፈበትን ክፍያ እንደገና መጀመር እስከ ${dateLabel(value.renewal_restart_authorization.expires_at, locale)} ተፈቅዷል። ክፍያው ሲረጋገጥ አገልግሎቱ ይመለሳል።` : `An overdue payment restart is authorized until ${dateLabel(value.renewal_restart_authorization.expires_at, locale)}. Access resumes only after the payment is verified.`}</p>}
    {action === 'authorize_restart' && <>
      <p>{isAm ? 'ይህን የሚፈቅዱት ከዴይኬሩ ጋር ከተስማሙ በኋላ ብቻ ነው። ከዚያ ዴይኬሩ አሁን ባለው እቅዱ መክፈል ይችላል፤ ክፍያው ሲረጋገጥ አዲስ የክፍያ ጊዜ ይጀምራል።' : 'Only authorize this after agreeing the restart with the daycare. The daycare may then pay using its existing package terms; no access is restored yet. A new billing period starts when that payment is verified.'}</p>
      <label><input type="checkbox" checked={restartAgreed} disabled={busy} onChange={e => setRestartAgreed(e.target.checked)} /> {isAm ? 'ዴይኬሩ ክፍያው ሲረጋገጥ አዲስ የክፍያ ጊዜ ለመጀመር ተስማምቷል።' : 'The daycare has agreed to restart its paid period on payment verification.'}</label>
    </>}
    {action === 'change_package' && <>
      <p>{isAm ? 'መጀመሪያ ስለ አዲሱ እቅድና የክፍያ ጊዜ ከዴይኬሩ ጋር ይስማሙ። ለውጡ ሲተገበር ያሉትን ንቁ ልጆች ማስተናገድ አለበት።' : 'Agree the new package and billing period with the daycare first. Capacity must accommodate active enrollment when the change takes effect.'}</p>
      {paidThrough && <p role="status">{isAm ? `አሁን ያሉት አገልግሎቶች እስከ ${dateLabel(value.subscription_ends_at, locale)} ይቀጥላሉ። አዲሱ እቅድ ለሚቀጥለው ጊዜ ይያዛል፤ የተረጋገጠ ክፍያም ይፈልጋል።` : `Current features and capacity stay in effect through ${dateLabel(value.subscription_ends_at, locale)}. The agreed package is scheduled for the next period and requires verified payment.`}</p>}
      {value.scheduled_change && <p role="status">{isAm ? 'ቀጠሮ የተያዘለት የእቅድ ለውጥ ቀድሞ አለ። ሌላ ከመስማማትዎ በፊት እሱን ያጠናቅቁ።' : 'A future package change is already open. Resolve it before agreeing another change.'}</p>}
      <label>{isAm ? 'እቅድ' : 'Package'}<select value={code} disabled={busy} onChange={e => setCode(e.target.value as typeof code)}>{offers.filter(offer => offer.available).map(offer => <option key={offer.code} value={offer.code}>{offer.name} · {offer.max_children} {isAm ? 'ልጆች' : 'children'}</option>)}</select></label>
      <label>{isAm ? 'የክፍያ ጊዜ' : 'Billing period'}<select value={cycle} disabled={busy} onChange={e => setCycle(e.target.value as Cycle)}><option value="monthly">{isAm ? 'ወርሃዊ' : 'Monthly'}</option><option value="six_month">{isAm ? '6 ወር' : 'Six months'}</option><option value="annual">{isAm ? 'ዓመታዊ' : 'Annual'}</option></select></label>
      <p>{priceLabel(selectedPrice, cycle, locale)}</p>
      {!selectedOffer || selectedPrice == null || Number(selectedPrice) <= 0 ? <p>{isAm ? 'መጀመሪያ ለዚህ እቅድና የክፍያ ጊዜ ትክክለኛ ዋጋ ያዘጋጁ።' : 'Configure a positive price for this package and billing period first.'}</p> : null}
    </>}
    <label>{isAm ? 'ምክንያት እና ስምምነት' : 'Reason and agreement'}<textarea required minLength={12} maxLength={1000} disabled={busy} value={reason} onChange={e => setReason(e.target.value)} /></label>
    {error && <p role="alert" className="j-error">{error}</p>}{notice && <p role="status">{notice}</p>}
    <Button type="submit" disabled={busy || reason.trim().length < 12 || (action === 'change_package' && !canChange) || (action === 'resume' && !value.subscription_ends_at) || (action === 'authorize_restart' && !restartAgreed)}>{action === 'authorize_restart' ? (isAm ? 'ክፍያ እንደገና መጀመርን ፍቀድ' : 'Authorize payment restart') : (isAm ? 'የአባልነት እርምጃውን መዝግብ' : 'Record subscription action')}</Button>
  </form>;
}

export function OperatorSubscriptions({ daycares, initialId, onChanged, onOpenApplications }: { daycares: any[]; initialId?: number; onChanged: () => Promise<void>; onOpenApplications?: () => void }) {
  const { locale } = useLanguage();
  const isAm = locale === 'am';
  const [tab, setTab] = useState<'payments' | 'packages' | 'subscriptions' | 'settings'>(initialId ? 'subscriptions' : 'payments'), [offers, setOffers] = useState<PackageOffer[]>([]), [id, setId] = useState(initialId || 0), [value, setValue] = useState<any>(null), [error, setError] = useState('');
  const selectedId = useRef(id); selectedId.current = id;
  useEffect(() => {
    if (initialId) {
      setId(initialId);
      setTab('subscriptions');
    }
  }, [initialId]);
  const loadOffers = async () => { setOffers(await operatorApi.packages()); };
  useEffect(() => { void loadOffers().catch(e => setError(apiError(e))); }, []);
  useEffect(() => { let live = true; setValue(null); if (id) operatorApi.subscription(id).then(result => { if (live) setValue(result); }).catch(e => { if (live) setError(apiError(e)); }); return () => { live = false; }; }, [id]);
  const refreshSubscription = async (requestedId: number) => { const current = await operatorApi.subscription(requestedId); if (selectedId.current === requestedId) setValue(current); await onChanged(); };
  return <div className="journey"><div className="j-actions"><Button variant={tab === 'payments' ? 'primary' : 'secondary'} onClick={() => setTab('payments')}>{isAm ? 'የክፍያ ታሪክ እና ሁኔታዎች' : 'Payment history'}</Button><Button variant={tab === 'packages' ? 'primary' : 'secondary'} onClick={() => setTab('packages')}>{isAm ? 'የእቅዶች ዝርዝር' : 'Package catalog'}</Button><Button variant={tab === 'subscriptions' ? 'primary' : 'secondary'} onClick={() => setTab('subscriptions')}>{isAm ? 'አባልነቶች' : 'Subscriptions'}</Button><Button variant={tab === 'settings' ? 'primary' : 'secondary'} onClick={() => setTab('settings')}>{isAm ? 'መቀበያ ሂሳቦች' : 'Receiving accounts'}</Button></div>{error && <p role="alert" className="j-error">{error}</p>}
    {tab === 'payments' ? <PaymentReview onOpenApplication={() => onOpenApplications?.()} onManageDaycareSubscription={(daycareId) => { setId(daycareId); setTab('subscriptions'); }} /> : tab === 'packages' ? <div className="j-grid">{offers.map(offer => <PackageEditor key={offer.code} offer={offer} onSaved={loadOffers} />)}</div> : tab === 'settings' ? <PaymentSettings /> : <Card title={isAm ? 'የዴይኬሮች አባልነት' : 'Daycare subscriptions'}><label>{isAm ? 'ዴይኬር ይምረጡ' : 'Choose a daycare'}<select value={id} onChange={e => setId(Number(e.target.value))}><option value={0}>{isAm ? 'ዴይኬር ይምረጡ' : 'Select daycare'}</option>{daycares.filter(d => ['active', 'suspended'].includes(d.status)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>{value && <><Summary value={value} /><ManageSubscription key={value.id} value={value} offers={offers} onSaved={() => refreshSubscription(value.id)} onRefreshOffers={loadOffers} /><History rows={value.history} /></>}</Card>}
  </div>;
}
