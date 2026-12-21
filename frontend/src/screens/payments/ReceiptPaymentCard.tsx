import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {launchImageLibraryAsync} from 'expo-image-picker';
import {Card,Text,Button,Field,Notice} from '../../components/design/System';
import {useLanguage} from '../../context/LanguageContext';
import {formatCurrencyETB, getActiveLocale, translateApiError, DICTIONARIES} from '../../i18n';
import {receivingAccounts,receiptRequests,createReceiptRequest,cancelDaycareReceipt,getReceiptRequest,verifyDaycareReceipt} from '../../api/daycarePayments';
import {receiptStatusLabel} from '../../types/daycarePayments';
import type {DaycareReceivingAccount,DaycareReceiptRequest,ReceiptProvider,ReceiptPurpose} from '../../types/daycarePayments';
const failure=(error:any)=>{
  const locale = getActiveLocale();
  const dict = DICTIONARIES[locale] || DICTIONARIES.en;
  const raw = error?.response?.data?.error || error?.response?.data?.message || error?.message;
  if (typeof raw === 'string' && raw.trim()) return translateApiError(error, dict);
  return locale === 'am'
    ? 'ይህን ክፍያ ማረጋገጥ አልተቻለም። የተቀመጠውን ጥያቄ እንደገና ይሞክሩ፤ በድጋሚ አይክፈሉ።'
    : 'Could not check this payment. Retry the saved request; do not pay again.';
};
const requestKey=()=>`receipt_${globalThis.crypto?.randomUUID?.()||`${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
const amount=(value:string|number)=>formatCurrencyETB(value, getActiveLocale());
const maxScreenshotLength=Math.ceil((4*1024*1024)/3)*4;

export default function ReceiptPaymentCard({purpose,targetId,initialProvider,onApplied}:{purpose:ReceiptPurpose;targetId:number;initialProvider?:ReceiptProvider;onApplied?:(req?:DaycareReceiptRequest)=>void}){
  const {dict, locale}=useLanguage();
  const isAm = locale === 'am';
  const [accounts,setAccounts]=useState<DaycareReceivingAccount[]>([]),[provider,setProvider]=useState<ReceiptProvider|null>(null);
  const [request,setRequest]=useState<DaycareReceiptRequest|null>(null),[reference,setReference]=useState(''),[suffix,setSuffix]=useState('');
  const [image,setImage]=useState<string|null>(null),[picking,setPicking]=useState(false);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [cancelOpen,setCancelOpen]=useState(false),[timeLeft,setTimeLeft]=useState<number|null>(null),[lastRejectedReason,setLastRejectedReason]=useState('');
  const active=useRef(true),generation=useRef(0),working=useRef(false),key=useRef(requestKey()),applied=useRef<string|null>(null),onAppliedRef=useRef(onApplied);
  onAppliedRef.current=onApplied;
  const accept=useCallback((value:DaycareReceiptRequest)=>{
    if(!active.current)return;setRequest(value);setProvider(value.provider);setNotice(value.message||value.verification?.message||'');
    if(value.status==='applied'&&applied.current!==value.id){applied.current=value.id;onAppliedRef.current?.(value);}
  },[]);
  const load=useCallback(async()=>{
    const current=generation.current;
    setLoading(true);setError('');
    try{
      // Recover saved proof even when the daycare has disabled its current accounts.
      const saved=await receiptRequests(purpose,targetId);if(!active.current||generation.current!==current)return;
      const existing=saved.find(value=>!['rejected','expired','resolved','cancelled'].includes(value.status))
        || saved.find(value=>value.status==='expired'&&!!(value.submitted_reference||value.payment_reference||value.reference));
      const latestRejected = saved.find(value => value.status === 'rejected');
      setLastRejectedReason(latestRejected ? (latestRejected.review_reason || latestRejected.message || (isAm ? 'የቀረበው ደረሰኝ ውድቅ ተደርጓል።' : 'Your previous receipt proof was rejected by the daycare.')) : '');
      if(existing){accept(existing);setReference(existing.submitted_reference||existing.payment_reference||existing.reference||'');}
      else{
        setRequest(null);
        const options=await receivingAccounts();if(!active.current||generation.current!==current)return;
        setAccounts(options);
        const preferred = initialProvider && options.some(o => o.provider === initialProvider) ? initialProvider : options[0]?.provider;
        setProvider(preferred||null);
      }
    }
    catch(value){if(active.current&&generation.current===current)setError(failure(value));}finally{if(active.current&&generation.current===current)setLoading(false);}
  },[purpose,targetId,initialProvider,accept,isAm]);
  useEffect(()=>{active.current=true;generation.current++;working.current=false;key.current=requestKey();applied.current=null;setRequest(null);setReference('');setSuffix('');setImage(null);setPicking(false);setCancelOpen(false);setProvider(null);setAccounts([]);setBusy(false);setNotice('');void load();return()=>{active.current=false;generation.current++;};},[load]);
  useEffect(()=>{
    if(!request||request.status!=='awaiting_proof'||!request.expires_at){setTimeLeft(null);return;}
    const calc=()=>Math.max(0,Math.ceil((Date.parse(request.expires_at)-Date.now())/1000));
    setTimeLeft(calc());
    const id=setInterval(()=>{
      const next=calc();
      setTimeLeft(next);
      if(next<=0)clearInterval(id);
    },1000);
    return ()=>clearInterval(id);
  },[request?.id,request?.status,request?.expires_at]);
  const cancelSession=async()=>{
    if(!request||working.current)return;
    const current=generation.current;
    working.current=true;setBusy(true);setError('');setNotice('');
    try{
      await cancelDaycareReceipt(request.id,request.version);
      if(!active.current||generation.current!==current)return;
      key.current=requestKey();
      setRequest(null);setReference('');setSuffix('');setImage(null);setCancelOpen(false);
      setNotice(dict.checkout.sessionCancelledMsg);
      const options=await receivingAccounts();
      if(active.current&&generation.current===current){
        setAccounts(options);
        const preferred = initialProvider && options.some(o => o.provider === initialProvider) ? initialProvider : options[0]?.provider;
        setProvider(preferred||null);
      }
    }catch(value){
      if(active.current&&generation.current===current)setError(failure(value));
    }finally{
      if(generation.current===current){working.current=false;if(active.current)setBusy(false);}
    }
  };
  const action=async(work:()=>Promise<DaycareReceiptRequest>,fromImage=false)=>{
    if(working.current)return;const current=generation.current;working.current=true;setBusy(true);setError('');setNotice('');
    try{
      const value=await work();
      if(active.current&&generation.current===current){
        if(fromImage){
          setImage(null);
          if(value.submitted_reference)setReference(value.submitted_reference);
        }
        accept(value);
      }
    }
    catch(value){
      if(active.current&&generation.current===current){
        setError(failure(value));
        // A lost HTTP response can still mean the server saved or applied proof.
        try{const saved=request?await getReceiptRequest(request.id):(await receiptRequests(purpose,targetId))[0];if(saved&&active.current&&generation.current===current)accept(saved);}catch{/* Keep the original error and entered proof for another status check. */}
      }
    }
    finally{if(generation.current===current){working.current=false;if(active.current)setBusy(false);}}
  };
  const chooseScreenshot=async()=>{
    if(picking||working.current)return;
    const current=generation.current;
    setPicking(true);
    setError('');
    try{
      const result=await launchImageLibraryAsync({mediaTypes:['images'],base64:true,quality:0.75});
      if(!active.current||generation.current!==current||result.canceled)return;
      const rawPhoto=result.assets[0]?.base64;
      const photo=rawPhoto?rawPhoto.replace(/^data:image\/(?:png|jpe?g);base64,/i,'').replace(/\s+/g,''):'';
      if(!photo||photo.length>maxScreenshotLength){
        setError(isAm ? 'ከ4 MB ያልበለጠ JPEG ወይም PNG ፎቶ ይምረጡ።' : 'Choose a JPEG or PNG screenshot up to 4 MB.');
        return;
      }
      setImage(photo);
    }catch{
      if(active.current&&generation.current===current)setError(isAm ? 'ፎቶውን መክፈት አልተቻለም፤ እባክዎ ደግመው ይሞክሩ ወይም የደረሰኝ ቁጥሩን ይጻፉ።' : 'Could not open your screenshots. Try again or enter the receipt details.');
    }finally{
      if(active.current&&generation.current===current)setPicking(false);
    }
  };
  if(loading)return <Card><Text accessibilityRole="header" weight="bold">{dict.finances.payNow}</Text><Text>{dict.common.loading}</Text></Card>;
  if(error&&!request)return <Card><Notice tone="error">{error}</Notice><Button title={dict.common.retry} onPress={()=>void load()}/></Card>;
  const closed=['applied','rejected','resolved','cancelled'].includes(request?.status||'');
  const expiredWindow = !!request && request.status === 'awaiting_proof' && (timeLeft === 0 || (!!request.expires_at && Date.parse(request.expires_at) <= Date.now()));
  const canCancel = !!request && request.status === 'awaiting_proof' && !request.submitted_reference && !expiredWindow;
  const verReasons = Array.isArray(request?.verification?.reasons) ? request!.verification!.reasons!.filter(r => r?.message) : [];
  const verExtracted = request?.verification?.extracted || null;
  const timerFormatted = timeLeft !== null ? `${String(Math.floor(timeLeft / 60)).padStart(2, '0')}:${String(timeLeft % 60).padStart(2, '0')}` : null;

  return <Card style={{gap:8}}><Text accessibilityRole="header" size={21} weight="bold">{request?.status==='applied'?dict.common.status.paid:dict.finances.payNow}</Text>
    {!request&&<Text>{isAm ? 'ለዴይኬሩ ክፍያ ከፈጸሙ በኋላ ደረሰኝዎን እዚህ ያስገቡ።' : 'Transfer to your daycare, then submit your receipt.'}</Text>}
    {!!error&&<Notice tone="error">{error}</Notice>}{!!notice&&request?.status!=='applied'&&<Notice>{notice}</Notice>}
    {!request?<>
      {!!lastRejectedReason&&<Notice tone="error">{isAm?`የቀድሞ ደረሰኝ ውድቅ ተደርጓል፦ ${lastRejectedReason}`:`Previous receipt rejected: ${lastRejectedReason}`}</Notice>}
      {!accounts.length?<Notice>{isAm ? 'ዴይኬርዎ የባንክ ሂሳብ ገና አላስገባም። ለክፍያ መመሪያ ቢሮውን ይጠይቁ።' : 'Your daycare has not enabled receiving accounts. Contact its office for payment instructions.'}</Notice>:<>
        <Text weight="semibold">{dict.checkout.paymentMethodLabel}</Text>
        {accounts.map(account=><Button key={account.provider} title={`${provider===account.provider?'✓ ':''}${account.institution}`} variant={provider===account.provider?'primary':'outline'} disabled={busy} onPress={()=>setProvider(account.provider)}/>)}
        <Button title={busy?dict.checkout.preparingPayment:(isAm?'የክፍያ ዝርዝርና ሂሳብ ቁጥር አሳይ':'Show amount and receiving details')} disabled={busy||!provider} onPress={()=>{if(provider)void action(()=>createReceiptRequest(purpose,targetId,provider,key.current));}}/>
      </>}
    </>:<>
      <View style={{gap:6,marginVertical:8}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8}}>
          <Text size={26} weight="bold">{amount(request.amount)}</Text>
          {timerFormatted !== null && !closed && (
            <View style={{backgroundColor: timeLeft !== null && timeLeft <= 90 ? '#FEF2F2' : '#EEF2FF', paddingHorizontal:10, paddingVertical:4, borderRadius:8}}>
              <Text size={13} weight="bold" color={timeLeft !== null && timeLeft <= 90 ? '#B91C1C' : '#1E3A8A'}>
                ⏳ {timerFormatted}
              </Text>
            </View>
          )}
        </View>
        <Text weight="semibold">{request.expected.institution}</Text>
        <Text>{dict.checkout.accountHolder}: {request.expected.account_holder}</Text>
        <Text selectable>{dict.checkout.receivingAccount}: {request.expected.account_number}</Text>
        <Text>{receiptStatusLabel(request.status, locale)}</Text>
      </View>
      {verReasons.length > 0 && request.status !== 'applied' && (
        <View style={{backgroundColor:'#FEF2F2',borderWidth:1,borderColor:'#FECACA',borderRadius:10,padding:12,gap:6}}>
          <Text weight="bold" color="#991B1B">{dict.checkout.veritasReviewHeading}</Text>
          {verReasons.map((r, i) => (
            <Text key={`${r.code || 'reason'}-${i}`} size={13} color="#7F1D1D">• {r.message}</Text>
          ))}
        </View>
      )}
      {verExtracted && (
        <View style={{backgroundColor:'#F8FAFC',borderWidth:1,borderColor:'#CBD5E1',borderRadius:10,padding:12,gap:4}}>
          <Text weight="bold" color="#0F172A">{dict.checkout.veritasExtractedHeading}</Text>
          {!!verExtracted.reference && <Text size={13}>{dict.checkout.veritasFieldReference}: {verExtracted.reference}</Text>}
          {!!verExtracted.status && <Text size={13}>{dict.checkout.veritasFieldStatus}: {verExtracted.status}</Text>}
          {!!verExtracted.receiver && <Text size={13}>{dict.checkout.veritasFieldReceiver}: {verExtracted.receiver}</Text>}
          {!!verExtracted.receiver_account && <Text size={13}>{dict.checkout.veritasFieldAccount}: {verExtracted.receiver_account}</Text>}
          {!!verExtracted.amount && <Text size={13}>{dict.checkout.veritasFieldAmount}: {verExtracted.amount} {verExtracted.currency || 'ETB'}</Text>}
          {!!verExtracted.fee && <Text size={13}>{dict.checkout.veritasFieldFee}: {verExtracted.fee} {verExtracted.currency || 'ETB'}</Text>}
          {!!verExtracted.payer && <Text size={13}>{dict.checkout.veritasFieldPayer}: {verExtracted.payer}</Text>}
          {!!verExtracted.transaction_date && <Text size={13}>{dict.checkout.veritasFieldDate}: {verExtracted.transaction_date}</Text>}
        </View>
      )}
      {(request.status==='expired'||expiredWindow)&&<>
        <Notice>{dict.checkout.sessionExpiredBody}</Notice>
        {!request.submitted_reference && (
          <Button
            title={dict.checkout.startNewSession}
            variant="outline"
            disabled={busy}
            onPress={()=>{key.current=requestKey();setRequest(null);setReference('');setSuffix('');setImage(null);void load();}}
          />
        )}
      </>}
      {!closed&&!expiredWindow&&<>
        <Notice>{dict.checkout.paymentPendingMsg}</Notice>
        {!['verified_unapplied','checking'].includes(request.status)&&<>
          {image ? (
            <>
              <Text weight="semibold">{isAm ? 'ፎቶው ተመርጧል' : 'Screenshot selected'}</Text>
              <Button title={isAm ? 'በምትኩ የደረሰኝ ቁጥር ጻፍ' : 'Use receipt details instead'} variant="outline" disabled={busy||picking} onPress={()=>setImage(null)}/>
            </>
          ) : (
            <Field
              label={
                request.provider === 'cbe'
                  ? (isAm ? 'ሙሉ የCBE ደረሰኝ ሊንክ (https://mbreciept.cbe.com.et/...)' : 'Complete CBE receipt link (https://mbreciept.cbe.com.et/...)')
                  : request.provider === 'telebirr'
                  ? dict.checkout.telebirrRefLabel
                  : dict.checkout.txRefLabel
              }
              value={reference}
              onChangeText={setReference}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy&&!picking}
            />
          )}
          {request.provider==='abyssinia'&&<Field label={dict.checkout.suffixLabel} value={suffix} onChangeText={setSuffix} keyboardType="number-pad" maxLength={5} editable={!busy&&!picking}/>}
          <Button title={image?(isAm?'ሌላ ፎቶ ምረጥ':'Choose another screenshot'):(isAm?'የደረሰኝ ፎቶ አስገባ':'Upload payment screenshot')} variant="outline" disabled={busy||picking} onPress={()=>void chooseScreenshot()}/>
          {image&&<Text size={13}>{isAm ? 'ፎቶው ዝግጁ ነው፤ አንቀልባ የደረሰኝ ቁጥሩን በራሱ ያነባል።' : 'Screenshot ready. Ankelba reads the receipt reference automatically.'}</Text>}
          <Button title={busy?dict.checkout.checkingPaymentBtn:dict.checkout.verifyPaymentBtn} disabled={busy||picking||(!image&&!reference.trim())||(request.provider==='abyssinia'&&(!image||!!suffix.trim())&&!/^\d{5}$/.test(suffix.trim()))} onPress={()=>void action(()=>verifyDaycareReceipt(request,reference,suffix,image??undefined),!!image)}/>
        </>}
        <Button title={dict.checkout.refreshStatus} variant="outline" disabled={busy} onPress={()=>void action(()=>getReceiptRequest(request.id))}/>
        {canCancel && !cancelOpen && (
          <Button title={dict.checkout.cancelSessionBtn} variant="outline" disabled={busy} onPress={()=>setCancelOpen(true)}/>
        )}
        {canCancel && cancelOpen && (
          <View style={{backgroundColor:'#FFFBEB',borderWidth:1,borderColor:'#FDE68A',borderRadius:10,padding:12,gap:8}}>
            <Text weight="bold" color="#92400E">{dict.checkout.cancelSessionTitle}</Text>
            <Text size={13} color="#78350F">{dict.checkout.cancelSessionAck}</Text>
            <Button title={dict.checkout.cancelSessionConfirm} disabled={busy} onPress={()=>void cancelSession()}/>
            <Button title={dict.checkout.cancelSessionKeep} variant="outline" disabled={busy} onPress={()=>setCancelOpen(false)}/>
          </View>
        )}
      </>}
      {request.status==='applied'&&<Notice tone="success">{isAm ? 'ክፍያው ተፈጽሟል፤ ደረሰኝዎን በታሪክ ውስጥ ማየት ይችላሉ።' : `Your ${purpose==='invoice'?'bill':'order'} is paid. View your receipt in your history.`}</Notice>}
      {request.status==='verified_unapplied'&&<Notice>{isAm ? 'ዝውውሩ ተረጋግጧል፣ ነገር ግን ከክፍያው ጋር ለማያያዝ ዴይኬርዎን ያነጋግሩ። በድጋሚ አይክፈሉ።' : 'The transfer was verified, but this bill or order changed. Contact your daycare to allocate it; do not pay again.'}</Notice>}
      {request.status==='rejected'&&<Notice>{isAm ? 'ይህ ጥያቄ ተዘግቷል። ገንዘብ ከላኩ ዴይኬርዎን ያነጋግሩ።' : 'This request is closed. Contact your daycare if money was transferred.'}</Notice>}
      {request.status==='resolved'&&<Notice>{isAm ? 'ዴይኬርዎ ተመላሽ ወይም ማስተካከያ መዝግቧል። ሌላ ክፍያ ከመፈጸምዎ በፊት ከዴይኬሩ ጋር ያረጋግጡ።' : `Your daycare recorded an independent refund or credit. ${request.resolution?.evidence_reference?`Evidence: ${request.resolution.evidence_reference}. `:''}Ankelba did not transfer money. Confirm the result with your daycare before making another payment.`}</Notice>}
    </>}
  </Card>;
}
