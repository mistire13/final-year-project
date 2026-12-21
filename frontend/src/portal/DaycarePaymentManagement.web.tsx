import React,{useEffect,useRef,useState} from 'react';
import {useLanguage} from '../context/LanguageContext';
import {portalClient,apiError} from './api';
import {Button,Card,Badge} from './ui.web';
import type {DaycareReceiptRequest,ReceiptProvider,ReceiptPurpose} from '../types/daycarePayments';
import {receiptStatusLabel} from '../types/daycarePayments';
import VeritasReceiptDetails from './VeritasReceiptDetails.web';
type BankConfig={enabled:boolean;account_holder:string;account_number:string};
const getBanks = (isAm: boolean): Record<ReceiptProvider, string> => ({
  cbe: isAm ? 'የኢትዮጵያ ንግድ ባንክ (CBE)' : 'Commercial Bank of Ethiopia',
  abyssinia: isAm ? 'አቢሲኒያ ባንክ' : 'Bank of Abyssinia',
  telebirr: isAm ? 'ቴሌብር (Telebirr)' : 'Telebirr',
});
const emptyBanks=()=>Object.fromEntries(['cbe','abyssinia','telebirr'].map(code=>[code,{enabled:false,account_holder:'',account_number:''}])) as Record<ReceiptProvider,BankConfig>;
const emptyReview=()=>({reason:'',evidence_reference:'',verified_reference:'',confirmed_amount:'',confirmed_recipient_name:'',confirmed_recipient_account:'',payment_date:'',payer_confirmed:false,amount_and_receiver_confirmed:false,timing_confirmed:false});
type ReceiptFilter = '' | 'review_pending' | 'verified_unapplied' | 'applied';

export default function DaycarePaymentManagement({onSettled, initialStatus, shopEnabled = false, hasShopOrders = false}:{onSettled?:()=>void; initialStatus?:string; shopEnabled?:boolean; hasShopOrders?:boolean}){
  const {locale}=useLanguage();
  const isAm = locale === 'am';
  const showShopCopy = shopEnabled || hasShopOrders;
  const banks = getBanks(isAm);
  const [accounts,setAccounts]=useState(emptyBanks),[version,setVersion]=useState(0),[reason,setReason]=useState('');
  const [items,setItems]=useState<DaycareReceiptRequest[]>([]),[selected,setSelected]=useState<DaycareReceiptRequest|null>(null),[review,setReview]=useState(emptyReview);
  const [offset,setOffset]=useState(0),[total,setTotal]=useState(0);
  const [status, setStatus] = useState<ReceiptFilter>(
    initialStatus === 'review_pending' || initialStatus === 'verified_unapplied' || initialStatus === 'applied' ? initialStatus : '',
  );
  const [purpose, setPurpose] = useState<ReceiptPurpose | ''>(
    initialStatus === 'tuition' ? 'invoice' : '',
  );
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [resolution,setResolution]=useState({outcome:'refund_recorded',reason:'',evidence_reference:'',amount_confirmed:false});
  const [loading,setLoading]=useState(true),[settingsLoaded,setSettingsLoaded]=useState(false),[settingsDirty,setSettingsDirty]=useState(false),[requestsLoading,setRequestsLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const working=useRef(false),live=useRef(true);
  const reviewRegion = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected) reviewRegion.current?.focus();
  }, [selected]);
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [saved, setSaved] = useState(false);
  const pendingSettings = useRef<AbortController | null>(null);
  const changeSettings = () => {
    setSettingsDirty(true);
    setSaved(false);
    setSettingsError('');
  };
  const syncSettings = async (write: boolean) => {
    if (pendingSettings.current) return;
    const controller = new AbortController();
    pendingSettings.current = controller;
    const timer = setTimeout(() => controller.abort(), 20000);
    if (write) setSaving(true);
    else setLoading(true);
    setSettingsError('');
    setSaved(false);
    try {
      const options = { signal: controller.signal, timeout: 20000 };
      const { data } = write
        ? await portalClient.put('/daycare-payments/settings', { version, accounts, reason: reason.trim() }, options)
        : await portalClient.get('/daycare-payments/settings', options);
      if (!live.current || pendingSettings.current !== controller) return;
      if (!Number.isInteger(data?.version) || !data.accounts || (write && data.version <= version)) {
        throw new Error('Invalid settings response');
      }
      setAccounts({ ...emptyBanks(), ...data.accounts });
      setVersion(data.version);
      setReason('');
      setSettingsDirty(false);
      setSettingsLoaded(true);
      setSaved(write);
    } catch (err: any) {
      if (!live.current || pendingSettings.current !== controller) return;
      if (err?.response?.status === 409) {
        setSettingsError(isAm ? 'መረጃው ተቀይሯል። እባክዎ እንደገና ይጫኑ።' : 'These accounts changed elsewhere. Reload the latest details before editing again.');
      } else if (write && (!err?.response || err.response.status >= 500)) {
        setSettingsError(isAm ? 'ለውጡ መቀመጡን ማረጋገጥ አልተቻለም። እባክዎ የተቀመጠውን መረጃ እንደገና ይጫኑ።' : 'Save could not be confirmed. Your edits are still here. Reload the saved accounts to check before retrying.');
      } else {
        setSettingsError(apiError(err) || (isAm ? 'እንደገና ይሞክሩ።' : 'Unable to update receiving settings. Please try again.'));
      }
    } finally {
      clearTimeout(timer);
      if (pendingSettings.current === controller) {
        pendingSettings.current = null;
        if (live.current) { setSaving(false); setLoading(false); }
      }
    }
  };
  const loadRequests = async (nextOffset = offset, nextStatus = status, nextPurpose = purpose) => {
    setRequestsLoading(true);
    try {
      const params = { limit: 25, offset: nextOffset, ...(nextStatus ? { status: nextStatus } : {}), ...(nextPurpose ? { purpose: nextPurpose } : {}) };
      const { data } = await portalClient.get('/daycare-payments/requests', { params });
      if (!live.current) return;
      setItems(data.items || []);
      setTotal(data.total ?? data.items?.length ?? 0);
      setOffset(nextOffset);
      setStatus(nextStatus);
      setPurpose(nextPurpose);
      setRequestsLoaded(true);
    } finally {
      if (live.current) setRequestsLoading(false);
    }
  };
  useEffect(() => {
    live.current = true;
    void syncSettings(false);
    void loadRequests().catch(err => { if (live.current) setError(apiError(err)); });
    return () => {
      live.current = false;
      pendingSettings.current?.abort();
      pendingSettings.current = null;
    };
  }, []);
  const action=async(work:()=>Promise<void>)=>{if(working.current)return;working.current=true;setBusy(true);setError('');setNotice('');try{await work();}catch(value){if(live.current)setError(apiError(value));}finally{working.current=false;if(live.current)setBusy(false);}};
  const update=(provider:ReceiptProvider,patch:Partial<BankConfig>)=>{changeSettings();setAccounts(current=>({...current,[provider]:{...current[provider],...patch}}));};
  const select=(request:DaycareReceiptRequest)=>{setSelected(request);setReview({...emptyReview(),confirmed_amount:String(request.amount),confirmed_recipient_name:request.expected.account_holder,confirmed_recipient_account:request.expected.account_number,verified_reference:request.submitted_reference||request.payment_reference||request.reference||''});setResolution({outcome:'refund_recorded',reason:'',evidence_reference:'',amount_confirmed:false});setError('');};
  const decide=(decision:'approve'|'reject')=>action(async()=>{
    if(!selected)return;
    if(decision==='approve'&&(!review.payment_date||!Number.isFinite(Date.parse(review.payment_date+(review.payment_date.length===16?':00':'')+'+03:00'))))throw new Error(isAm?'ከማጽደቅዎ በፊት ትክክለኛውን የአዲስ አበባ የዝውውር ቀን እና ሰዓት ያስገቡ።':'Enter the actual transfer date and time in Addis Ababa before confirming.');
    const body=decision==='approve'?{...review,version:selected.version,decision,confirmed_amount:Number(review.confirmed_amount),payment_date:new Date(review.payment_date+(review.payment_date.length===16?':00':'')+'+03:00').toISOString()}:{version:selected.version,decision,reason:review.reason,evidence_reference:review.evidence_reference};
    await portalClient.post(`/daycare-payments/requests/${encodeURIComponent(selected.id)}/review`,body);setSelected(null);await loadRequests(0);onSettled?.();setNotice(decision==='approve'?(isAm?'በግል የተረጋገጠ መረጃ ተመዝግቧል። ይህ ገንዘብ አያስተላልፍም።':'Independent evidence recorded. This does not transfer money.'):(isAm?'የጥያቄ ግምገማ ተመዝግቧል። ነባሩ የክፍያ መረጃ በኦዲት ታሪክ ውስጥ ይቆያል።':'Request review recorded. Existing payment evidence remains in the audit history.'));
  });
  return <div className="journey">
    {!!error&&<p role="alert" className="j-error">{error}</p>}{!!notice&&<p role="status">{notice}</p>}
  <Card title={isAm?"የባንክ ደረሰኝ ጥያቄዎች":"Bank receipt requests"} action={<Button variant="secondary" disabled={busy||requestsLoading} onClick={()=>void action(()=>loadRequests())}>{isAm?"ጥያቄዎችን አድስ":"Refresh requests"}</Button>}>
    <div className="j-actions">
    <label className="p-receipt-filter">{isAm?"የክፍያ አይነት":"Payment type"}
      <select value={purpose} disabled={busy || requestsLoading} onChange={event => {
        const nextPurpose = event.target.value as ReceiptPurpose | '';
        void action(async () => {
          await loadRequests(0, status, nextPurpose);
          setSelected(null);
        });
      }}>
        <option value="">{isAm?"ሁሉም ክፍያዎች":"All payments"}</option>
        <option value="invoice">{isAm?"ወርሃዊ ክፍያ":"Tuition"}</option>
      </select>
    </label>
    <label className="p-receipt-filter">{isAm?"የደረሰኝ ሁኔታ":"Receipt status"}
      <select value={status} disabled={busy || requestsLoading} onChange={event => {
        const nextStatus = event.target.value as ReceiptFilter;
        void action(async () => {
          await loadRequests(0, nextStatus);
          setSelected(null);
        });
      }}>
        <option value="">{isAm?"ሁሉም ጥያቄዎች":"All requests"}</option>
        <option value="review_pending">{isAm?"ግምገማ ያስፈልገዋል":"Needs review"}</option>
        <option value="verified_unapplied">{isAm?"ተረጋግጧል፣ ማስታረቅ ያስፈልጋል":"Confirmed, needs reconciliation"}</option>
        <option value="applied">{isAm?"ተከፍሏል":"Paid"}</option>
      </select>
    </label>
    </div>
    {requestsLoading?<p role="status">{isAm?"የደረሰኝ ጥያቄዎችን በመጫን ላይ…":"Loading receipt requests…"}</p>:!requestsLoaded?<p>{isAm?"የደረሰኝ ጥያቄዎችን መጫን አልተቻለም። 'ጥያቄዎችን አድስ'ን ይጫኑ።":"Receipt requests could not be loaded. Use Refresh requests to retry."}</p>:!items.length?<p>{status ? (isAm?"ከዚህ ሁኔታ ጋር የሚዛመድ ጥያቄ የለም።":"No requests match this status.") : (isAm?"እስካሁን ምንም የደረሰኝ ጥያቄ የለም።":"No receipt requests yet.")}</p>:<div className="p-table-wrap"><table><thead><tr><th>{isAm?"ዓላማ":"Purpose"}</th><th>{isAm?"መጠን":"Amount"}</th><th>{isAm?"ሁኔታ":"Status"}</th><th>{isAm?"የተላከ ማጣቀሻ":"Submitted reference"}</th><th>{isAm?"ግምገማ":"Review"}</th></tr></thead><tbody>{items.map(request=><tr key={request.id}><td>{request.purpose==='invoice'?(isAm?'የእንክብካቤ ደረሰኝ':'Care invoice'):(isAm?'የሱቅ ትዕዛዝ':'Shop order')} #{request.target_id}<p>{isAm?`የሚጠበቅ ከፋይ፦ ${request.payer_name}`:`Expected payer: ${request.payer_name}`}</p></td><td>{Number(request.amount).toLocaleString()} {request.currency}</td><td><Badge value={receiptStatusLabel(request.status, locale)}/>{request.message&&<p>{request.message}</p>}</td><td>{request.submitted_reference||request.payment_reference||request.reference||(isAm?'አልተላከም':'Not submitted')}</td><td>{['review_pending','verified_unapplied'].includes(request.status)&&<Button variant="secondary" disabled={busy} onClick={()=>select(request)}>{isAm?"ማስረጃ ገምግም":"Review evidence"}</Button>}</td></tr>)}</tbody></table></div>}
    <div className="j-actions"><Button variant="secondary" disabled={busy||requestsLoading||offset===0} onClick={()=>void action(()=>loadRequests(Math.max(0,offset-25)))}>{isAm?"ቀዳሚ ጥያቄዎች":"Previous requests"}</Button><span>{total?(isAm?`${offset+1}–${Math.min(offset+25,total)} ከ ${total}`:`${offset+1}–${Math.min(offset+25,total)} of ${total}`):(isAm?'0 ጥያቄዎች':'0 requests')}</span><Button variant="secondary" disabled={busy||requestsLoading||offset+25>=total} onClick={()=>void action(()=>loadRequests(offset+25))}>{isAm?"ቀጣይ ጥያቄዎች":"Next requests"}</Button></div>
  </Card>
  {selected && <section className="p-receipt-review" aria-label={isAm?"የደረሰኝ ግምገማ":"Receipt review"} tabIndex={-1} ref={reviewRegion}>
  <VeritasReceiptDetails verification={selected.verification as any} status={selected.status} />
  {selected?.status==='verified_unapplied'&&<Card title={isAm?"ተረጋግጦ ያልተመደበ ክፍያን መፍታት":"Resolve unapplied confirmed money"}><p>{showShopCopy ? (isAm?"ዝውውሩ ተረጋግጧል፣ ነገር ግን ደረሰኙ/ትዕዛዙ ተቀይሯል። በግል ያጠናቀቁትን ተመላሽ ወይም ክሬዲት ብቻ ይመዝግቡ። አንቀልባ ገንዘብ አያስተላልፍም።":"The transfer was confirmed, but the bill/order changed. Record only a refund or credit that you have independently completed. The original reference stays permanently claimed. Ankelba does not move money.") : (isAm?"ዝውውሩ ተረጋግጧል፣ ነገር ግን የክፍያ ደረሰኙ ተቀይሯል። በግል ያጠናቀቁትን ተመላሽ ወይም ክሬዲት ብቻ ይመዝግቡ። አንቀልባ ገንዘብ አያስተላልፍም።":"The transfer was confirmed, but the invoice changed. Record only a refund or credit that you have independently completed. The original reference stays permanently claimed. Ankelba does not move money.")}</p><p>{isAm?"የተረጋገጠ መጠን፦ ":"Confirmed amount: "}{Number(selected.amount).toLocaleString()} {selected.currency}</p><form className="j-form" onSubmit={event=>{event.preventDefault();void action(async()=>{await portalClient.post(`/daycare-payments/requests/${encodeURIComponent(selected.id)}/resolve`,{...resolution,version:selected.version});setSelected(null);await loadRequests(0);onSettled?.();setNotice(isAm?'የግል እልባት ተመዝግቧል። አንቀልባ ገንዘብ አላስተላለፈም።':'Independent resolution recorded. No money was transferred by Ankelba.');});}}><label>{isAm?"የተጠናቀቀ እልባት":"Completed resolution"}<select value={resolution.outcome} disabled={busy} onChange={event=>setResolution(current=>({...current,outcome:event.target.value}))}><option value="refund_recorded">{isAm?"ከአንቀልባ ውጭ የተመለሰ ተመላሽ":"Refund completed outside Ankelba"}</option><option value="credit_recorded">{isAm?"በግል የተመዘገበ ክሬዲት":"Credit independently recorded"}</option></select></label><label>{isAm?"የማስረጃ ማጣቀሻ":"Evidence reference"}<input required minLength={4} maxLength={200} disabled={busy} value={resolution.evidence_reference} onChange={event=>setResolution(current=>({...current,evidence_reference:event.target.value}))}/></label><label>{isAm?"ምክንያት እና የማስታረቂያ ዝርዝር":"Reason and reconciliation details"}<textarea required minLength={12} maxLength={1000} disabled={busy} value={resolution.reason} onChange={event=>setResolution(current=>({...current,reason:event.target.value}))}/></label><label><input type="checkbox" required checked={resolution.amount_confirmed} disabled={busy} onChange={event=>setResolution(current=>({...current,amount_confirmed:event.target.checked}))}/>{isAm?"ሙሉ መጠኑ መመለሱን ወይም ክሬዲት መደረጉን በግል አረጋግጫለሁ።":"I independently confirmed the full amount was returned or credited."}</label><div className="j-actions"><Button type="submit" disabled={busy||!resolution.amount_confirmed||resolution.reason.trim().length<12||resolution.evidence_reference.trim().length<4}>{isAm?"የተጠናቀቀ እልባት መዝግብ":"Record completed resolution"}</Button><Button type="button" variant="secondary" disabled={busy} onClick={()=>setSelected(null)}>{isAm?"ዝጋ":"Close resolution"}</Button></div></form></Card>}
  {selected?.status==='review_pending'&&<Card title={isAm?"በግል የሚደረግ የዝውውር ግምገማ":"Independent transfer review"}><p>{isAm?"ትክክለኛውን የባንክ ግብይት መዝገብ በግል ያረጋግጡ። ይህ የእርስዎን ማስረጃ ይመዘግባል እንጂ ገንዘብ አያስተላልፍም ወይም አይመልስም።":"Check the bank’s actual transaction record independently. This records your evidence; it never transfers or refunds money. Confirmed funds with an allocation conflict must be reconciled before another payment is requested."}</p>
    <p>{isAm?`የሚጠበቅ ከፋይ፦ ${selected.payer_name}። የተፈቀደ ተቀባይ ሂሳብ፦ ${selected.expected.institution} · ${selected.expected.account_holder} · ${selected.expected.account_number}። ከባንኩ መዝገብ ላይ ትክክለኛውን የዝውውር ቀን ያስገቡ።`:`Expected payer: ${selected.payer_name}. Accepted receiving account: ${selected.expected.institution} · ${selected.expected.account_holder} · ${selected.expected.account_number}. Enter the actual transfer date from the independent record.`}</p>
    <form className="j-form" onSubmit={event=>{event.preventDefault();void decide('approve');}}>
      <div className="j-summary"><label>{isAm?"ዋናው የግብይት ማጣቀሻ":"Authoritative transaction reference"}<input required value={review.verified_reference} disabled={busy} onChange={event=>setReview(current=>({...current,verified_reference:event.target.value}))}/></label><label>{isAm?"የተገኘው መጠን (ብር)":"Amount received (ETB)"}<input type="number" required min="0.01" step="0.01" value={review.confirmed_amount} disabled={busy} onChange={event=>setReview(current=>({...current,confirmed_amount:event.target.value}))}/></label><label>{isAm?"ትክክለኛው የተቀባይ ስም":"Actual receiver name"}<input required value={review.confirmed_recipient_name} disabled={busy} onChange={event=>setReview(current=>({...current,confirmed_recipient_name:event.target.value}))}/></label><label>{isAm?"ትክክለኛው የተቀባይ ሂሳብ / ስልክ":"Actual receiver account / phone"}<input required value={review.confirmed_recipient_account} disabled={busy} onChange={event=>setReview(current=>({...current,confirmed_recipient_account:event.target.value}))}/></label><label>{isAm?"ትክክለኛው የዝውውር ቀን · አዲስ አበባ":"Actual transfer date · Addis Ababa"}<input type="datetime-local" step="1" required value={review.payment_date} disabled={busy} onChange={event=>setReview(current=>({...current,payment_date:event.target.value}))}/></label></div>
      <label>{isAm?"የግል ማስረጃ ማጣቀሻ":"Independent evidence reference"}<input required minLength={4} maxLength={200} disabled={busy} value={review.evidence_reference} onChange={event=>setReview(current=>({...current,evidence_reference:event.target.value}))}/></label><label>{isAm?"ምክንያት እና የተፈተሸው ማስረጃ":"Reason and evidence checked"}<textarea required minLength={12} maxLength={1000} disabled={busy} value={review.reason} onChange={event=>setReview(current=>({...current,reason:event.target.value}))}/></label>
      {([
        ['payer_confirmed', showShopCopy ? (isAm?'ከፋዩ ይህን ደረሰኝ/ትዕዛዝ ለመክፈል ፍቃድ እንዳለው በግል አረጋግጫለሁ።':'I independently confirmed the payer is authorized to pay this bill/order.') : (isAm?'ከፋዩ ይህን የክፍያ ደረሰኝ ለመክፈል ፍቃድ እንዳለው በግል አረጋግጫለሁ።':'I independently confirmed the payer is authorized to pay this care invoice.')],
        ['amount_and_receiver_confirmed', isAm?'መጠኑን፣ ምንዛሬውን እና የተቀባዩን ሂሳብ/ስም በግል አረጋግጫለሁ።':'I independently checked the amount, currency and receiving account/name.'],
        ['timing_confirmed', showShopCopy ? (isAm?'ይህ የዝውውር ቀን ለዚህ ደረሰኝ/ትዕዛዝ መሆኑን በግል አረጋግጫለሁ።':'I independently confirmed this transfer date applies to this bill/order.') : (isAm?'ይህ የዝውውር ቀን ለዚህ የክፍያ ደረሰኝ መሆኑን በግል አረጋግጫለሁ።':'I independently confirmed this transfer date applies to this care invoice.')]
      ] as const).map(([key,label])=><label key={key}><input type="checkbox" required checked={review[key]} disabled={busy} onChange={event=>setReview(current=>({...current,[key]:event.target.checked}))}/>{label}</label>)}
      <div className="j-actions"><Button type="submit" disabled={busy||!review.payer_confirmed||!review.amount_and_receiver_confirmed||!review.timing_confirmed||review.reason.trim().length<12||review.evidence_reference.trim().length<4}>{isAm?"የግል ማረጋገጫ መዝግብ":"Record independent confirmation"}</Button>{selected.status==='review_pending'&&<Button type="button" variant="danger" disabled={busy||review.reason.trim().length<12||review.evidence_reference.trim().length<4} onClick={()=>void decide('reject')}>{isAm?"የቀረበውን ማስረጃ ውድቅ አድርግ":"Reject submitted proof"}</Button>}<Button type="button" variant="secondary" disabled={busy} onClick={()=>setSelected(null)}>{isAm?"ግምገማውን ዝጋ":"Close review"}</Button></div>
    </form>
  </Card>}
  </section>}
  <Card title={isAm?"የዴይኬር ተቀባይ ሂሳቦች":"Daycare receiving accounts"}><p>{showShopCopy ? (isAm?"እነዚህ ሂሳቦች የወርሃዊ ክፍያ እና የሱቅ ክፍያዎችን ይቀበላሉ። በባንክ ደረሰኙ ላይ እንደሚታየው የሂሳቡን ባለቤት ስም ያስገቡ።":"These accounts receive tuition and shop payments. Enter the account holder’s name as it appears on the bank receipt.") : (isAm?"እነዚህ ሂሳቦች የወርሃዊ የእንክብካቤ ክፍያዎችን ይቀበላሉ። በባንክ ደረሰኙ ላይ እንደሚታየው የሂሳቡን ባለቤት ስም ያስገቡ።":"These accounts receive monthly care fee (tuition) payments. Enter the account holder’s name as it appears on the bank receipt.")}</p>
    {loading?<p role="status">{isAm?"የመቀበያ ቅንብሮችን በመጫን ላይ…":"Loading receiving settings…"}</p>:!settingsLoaded?<p>{isAm?"የመቀበያ ቅንብሮች ሊጫኑ አልቻሉም። ከማስተካከልዎ በፊት እንደገና ይሞክሩ።":"Receiving settings could not be loaded. Retry before editing."}</p>:<form className="j-form" aria-busy={saving} onSubmit={event => {
      event.preventDefault();
      if (!saving && reason.trim().length >= 12) void syncSettings(true);
    }}>
      {(Object.entries(banks) as [ReceiptProvider,string][]).map(([provider,label])=><fieldset key={provider} disabled={saving}><legend>{label}</legend><label><input type="checkbox" checked={accounts[provider].enabled} onChange={event=>update(provider,{enabled:event.target.checked})}/> {isAm?"ይህን ተቀባይ ሂሳብ አንቃ":"Enable this receiving account"}</label><div className="j-summary"><label>{isAm?"የሂሳብ ባለቤት ስም":"Account-holder name"}<input required={accounts[provider].enabled} maxLength={150} value={accounts[provider].account_holder} onChange={event=>update(provider,{account_holder:event.target.value})}/></label><label>{provider==='telebirr'?(isAm?'ተቀባይ ስልክ ቁጥር':'Receiving phone number'):(isAm?'ተቀባይ የሂሳብ ቁጥር':'Receiving account number')}<input required={accounts[provider].enabled} inputMode="numeric" autoComplete="off" maxLength={30} value={accounts[provider].account_number} onChange={event=>update(provider,{account_number:event.target.value})}/></label></div></fieldset>)}
      <label>{isAm ? "የለውጡ ምክንያት (ቢያንስ 12 ፊደላት)" : "Reason for changing receiving details (at least 12 characters)"}
        <textarea required minLength={12} maxLength={1000} disabled={saving} value={reason}
          onChange={event => { changeSettings(); setReason(event.target.value); }} />
      </label>
      <Button type="submit" disabled={saving || reason.trim().length < 12}
        style={{ cursor: saving ? 'wait' : reason.trim().length < 12 ? 'not-allowed' : 'pointer' }}>
        {saving ? (isAm ? "በማስቀመጥ ላይ…" : "Saving…") : (isAm ? "የመቀበያ ሂሳቦችን አስቀምጥ" : "Save receiving accounts")}
      </Button>
      {saved && <p role="status" style={{ color: '#166534', fontWeight: 600 }}>
        {isAm ? "የመቀበያ ሂሳቦች ተቀምጠዋል። ቀድሞ የተላኩ የክፍያ ጥያቄዎች አይቀየሩም።" : "Receiving accounts saved. Existing payment requests keep their original recipient."}
      </p>}
    </form>}
    {settingsError && <p role="alert" className="j-error">{settingsError}</p>}
    {settingsError&&<Button variant="secondary" disabled={saving||loading} onClick={()=>void syncSettings(false)}>{settingsDirty?(isAm?'ለውጦችን ትተህ የመቀበያ ቅንብሮችን እንደገና ጫን':'Discard edits and reload receiving settings'):(isAm?'የመቀበያ ቅንብሮችን እንደገና ጫን':'Reload receiving settings')}</Button>}
  </Card>
  </div>;
}
