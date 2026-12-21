export type ReceiptProvider='cbe'|'abyssinia'|'telebirr';
export type ReceiptPurpose='invoice'|'order';
export type DaycareReceivingAccount={provider:ReceiptProvider;institution:string;account_holder:string;account_number:string};
export type VerificationReason={field?:string;code?:string;message:string;expected?:string;actual?:string};
export type ExtractedReceiptData={
  provider?:string|null;status?:string|null;reference?:string|null;amount?:string|null;gross_amount?:string|null;
  fee?:string|null;total_paid?:string|null;currency?:string|null;receiver?:string|null;receiver_account?:string|null;
  payer?:string|null;payer_account?:string|null;transaction_date?:string|null;reason?:string|null;
};
export type DaycareReceiptRequest={
  id:string;purpose:ReceiptPurpose;target_id:number;provider:ReceiptProvider;amount:string|number;currency:string;
  status:'awaiting_proof'|'checking'|'review_pending'|'verified_unapplied'|'applied'|'rejected'|'resolved'|'expired'|'cancelled';version:number;
  expected:{account_holder:string;account_number:string;institution:string;settings_version:number};
  valid_from:string;expires_at:string;payer_name:string;reference?:string;payment_reference?:string;
  submitted_reference?:string;
  review_reason?:string|null;
  verification_source?:'provider_verified'|'independent_review'|null;verified_at?:string|null;payment_date?:string|null;
  message?:string;verification?:{code?:string;message?:string;reasons?:VerificationReason[];extracted?:ExtractedReceiptData|null}|null;
  resolution?:{outcome:string;reason:string;evidence_reference:string;amount:string|number;recorded_at:string};
};
export const receiptStatusLabel=(status:string,locale?:'en'|'am')=>{
  if(locale==='am'){
    return({awaiting_proof:'ደረሰኝዎን በመጠባበቅ ላይ',checking:'ደረሰኝ በመፈተሽ ላይ',review_pending:'የዴይኬር ማረጋገጫ ያስፈልጋል',verified_unapplied:'ዝውውሩ ተረጋግጧል · ምደባው እየተጣራ ነው',applied:'ክፍያ ተመዝግቧል',rejected:'የደረሰኝ ጥያቄ ተዘግቷል',resolved:'ተመላሽ ወይም ክሬዲት ተመዝግቧል',expired:'የክፍያ ጊዜው አብቅቷል',cancelled:'የክፍያ ሂደቱ ተሰርዟል'}[status]||'የክፍያ ሁኔታን ይመልከቱ');
  }
  return({awaiting_proof:'Awaiting your receipt',checking:'Checking receipt',review_pending:'Daycare review needed',verified_unapplied:'Transfer verified · allocation needs review',applied:'Payment applied',rejected:'Receipt request closed',resolved:'Independent refund or credit recorded',expired:'Payment window ended',cancelled:'Payment session cancelled'}[status]||'Check payment status');
};
export const paymentProvenanceLabel=(source?:string,locale?:'en'|'am')=>{
  if(locale==='am'){
    return source==='provider_verified'?'የባንክ ደረሰኝ ተረጋግጧል':source==='independent_review'?'በዴይኬር በግል ተረጋግጧል':source==='cash_confirmed'?'በዴይኬር በጥሬ ገንዘብ ተረጋግጧል':'በዴይኬር በእጅ ተመዝግቧል';
  }
  return source==='provider_verified'?'Bank receipt verified':source==='independent_review'?'Independently confirmed by daycare':source==='cash_confirmed'?'Cash confirmed at daycare':'Manually recorded by daycare';
};
