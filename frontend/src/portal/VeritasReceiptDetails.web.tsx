import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { formatLocalizedDate, translateStatus } from '../i18n';
import './veritas-receipt.css';

export type VerificationReason = {
  field?: string;
  code?: string;
  message: string;
  expected?: string;
  actual?: string;
};

export type ExtractedVeritasData = {
  provider?: string | null;
  status?: string | null;
  reference?: string | null;
  amount?: string | null;
  gross_amount?: string | null;
  fee?: string | null;
  total_paid?: string | null;
  currency?: string | null;
  receiver?: string | null;
  receiver_account?: string | null;
  payer?: string | null;
  payer_account?: string | null;
  transaction_date?: string | null;
  reason?: string | null;
};

export type PaymentVerificationInfo = {
  code?: string;
  outcome?: string;
  matching_mode?: string;
  reasons?: VerificationReason[];
  extracted?: ExtractedVeritasData | null;
};

/**
 * Displays verification review reasons and the structured receipt fields
 * extracted by Veritas on both mismatch and verified states.
 */
export default function VeritasReceiptDetails({
  verification,
  status,
  compact = false,
}: {
  verification?: PaymentVerificationInfo | null;
  status?: string | null;
  compact?: boolean;
}) {
  const { dict, locale } = useLanguage();
  const co = dict.checkout;
  if (!verification) return null;

  const reasons = Array.isArray(verification.reasons) ? verification.reasons.filter(r => r?.message) : [];
  const extracted = verification.extracted || null;
  const showReasons = status !== 'verified' && status !== 'consumed' && status !== 'approved' && reasons.length > 0;
  if (!showReasons && !extracted) return null;

  const currencySuffix = extracted?.currency ? ` ${extracted.currency}` : ' ETB';
  const rows: [string, string][] = [];
  if (extracted) {
    if (extracted.reference) rows.push([co.veritasFieldReference, extracted.reference]);
    if (extracted.status) rows.push([co.veritasFieldStatus, translateStatus(extracted.status, dict)]);
    if (extracted.receiver) rows.push([co.veritasFieldReceiver, extracted.receiver]);
    if (extracted.receiver_account) rows.push([co.veritasFieldAccount, extracted.receiver_account]);
    if (extracted.amount) rows.push([co.veritasFieldAmount, `${extracted.amount}${currencySuffix}`]);
    if (extracted.fee) rows.push([co.veritasFieldFee, `${extracted.fee}${currencySuffix}`]);
    if (extracted.total_paid) rows.push([co.veritasFieldTotalPaid, `${extracted.total_paid}${currencySuffix}`]);
    if (extracted.payer) rows.push([co.veritasFieldPayer, extracted.payer_account ? `${extracted.payer} (${extracted.payer_account})` : extracted.payer]);
    if (extracted.transaction_date) {
      const parsed = Date.parse(extracted.transaction_date);
      rows.push([
        co.veritasFieldDate,
        Number.isFinite(parsed)
          ? formatLocalizedDate(extracted.transaction_date, locale, { includeYear: true, includeTime: true })
          : extracted.transaction_date,
      ]);
    }
  }

  return (
    <div className={`veritas-details-stack${compact ? ' is-compact' : ''}`}>
      {showReasons && (
        <div className="veritas-reasons-box" role="alert">
          <strong>{co.veritasReviewHeading}</strong>
          <ul>
            {reasons.map((item, idx) => (
              <li key={`${item.code || item.field || 'reason'}-${idx}`}>{item.message}</li>
            ))}
          </ul>
        </div>
      )}
      {rows.length > 0 && (
        <div className="veritas-extracted-card">
          <strong>{co.veritasExtractedHeading}</strong>
          <dl>
            {rows.map(([label, value]) => (
              <div key={label} className="veritas-extracted-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
