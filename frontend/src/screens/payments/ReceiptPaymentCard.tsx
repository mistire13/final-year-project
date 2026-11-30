import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {launchImageLibraryAsync} from 'expo-image-picker';
import {Card,Text,Button,Field,Notice} from '../../components/design/System';
import {useLanguage} from '../../context/LanguageContext';
import {formatCurrencyETB, getActiveLocale, translateApiError, DICTIONARIES} from '../../i18n';
import {receivingAccounts,receiptRequests,createReceiptRequest,getReceiptRequest,verifyDaycareReceipt} from '../../api/daycarePayments';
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

export default function ReceiptPaymentCard({purpose,targetId,initialProvider,onApplied}:{purpose:ReceiptPurpose;targetId:number;initialProvider?:ReceiptProvider;onApplied?:()=>void}){
  const {dict, locale}=useLanguage();
  const isAm = locale === 'am';
  const [accounts,setAccounts]=useState<DaycareReceivingAccount[]>([]),[provider,setProvider]=useState<ReceiptProvider|null>(null);
  const [request,setRequest]=useState<DaycareReceiptRequest|null>(null),[reference,setReference]=useState(''),[suffix,setSuffix]=useState('');
  const [image,setImage]=useState<string|null>(null),[picking,setPicking]=useState(false);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const active=useRef(true),generation=useRef(0),working=useRef(false),key=useRef(requestKey()),applied=useRef<string|null>(null),onAppliedRef=useRef(onApplied);
  onAppliedRef.current=onApplied;
  const accept=useCallback((value:DaycareReceiptRequest)=>{
    if(!active.current)return;setRequest(value);setProvider(value.provider);setNotice(value.message||value.verification?.message||'');
    if(value.status==='applied'&&applied.current!==value.id){applied.current=value.id;onAppliedRef.current?.();}
  },[]);
  const load=useCallback(async()=>{
    const current=generation.current;
    setLoading(true);setError('');
    try{
      // Recover saved proof even when the daycare has disabled its current accounts.
      const saved=await receiptRequests(purpose,targetId);if(!active.current||generation.current!==current)return;
      const existing=saved.find(value=>!['rejected','expired','resolved'].includes(value.status))
        || saved.find(value=>value.status==='expired'&&!!(value.submitted_reference||value.payment_reference||value.reference));
      if(existing){accept(existing);setReference(existing.submitted_reference||existing.payment_reference||existing.reference||'');}
      else{
        const options=await receivingAccounts();if(!active.current||generation.current!==current)return;
        setAccounts(options);
        const preferred = initialProvider && options.some(o => o.provider === initialProvider) ? initialProvider : options[0]?.provider;
        setProvider(preferred||null);
      }
    }
    catch(value){if(active.current&&generation.current===current)setError(failure(value));}finally{if(active.current&&generation.current===current)setLoading(false);}
  },[purpose,targetId,initialProvider,accept]);
  useEffect(()=>{active.current=true;generation.current++;working.current=false;key.current=requestKey();applied.current=null;setRequest(null);setReference('');setSuffix('');setImage(null);setPicking(false);setProvider(null);setAccounts([]);setBusy(false);setNotice('');void load();return()=>{active.current=false;generation.current++;};},[load]);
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
  const closed=['applied','rejected','resolved'].includes(request?.status||'');
  return <Card style={{gap:8}}><Text accessibilityRole="header" size={21} weight="bold">{request?.status==='applied'?dict.common.status.paid:dict.finances.payNow}</Text>
    {!request&&<Text>{isAm ? 'ለዴይኬሩ ክፍያ ከፈጸሙ በኋላ ደረሰኝዎን እዚህ ያስገቡ።' : 'Transfer to your daycare, then submit your receipt.'}</Text>}
    {!!error&&<Notice tone="error">{error}</Notice>}{!!notice&&request?.status!=='applied'&&<Notice>{notice}</Notice>}
    {!request?<>
      {!accounts.length?<Notice>{isAm ? 'ዴይኬርዎ የባንክ ሂሳብ ገና አላስገባም። ለክፍያ መመሪያ ቢሮውን ይጠይቁ።' : 'Your daycare has not enabled receiving accounts. Contact its office for payment instructions.'}</Notice>:<>
        <Text weight="semibold">{dict.checkout.paymentMethodLabel}</Text>
        {accounts.map(account=><Button key={account.provider} title={`${provider===account.provider?'✓ ':''}${account.institution}`} variant={provider===account.provider?'primary':'outline'} disabled={busy} onPress={()=>setProvider(account.provider)}/>)}
        <Button title={busy?dict.checkout.preparingPayment:(isAm?'የክፍያ ዝርዝርና ሂሳብ ቁጥር አሳይ':'Show amount and receiving details')} disabled={busy||!provider} onPress={()=>{if(provider)void action(()=>createReceiptRequest(purpose,targetId,provider,key.current));}}/>
      </>}
    </>:<>
      <View style={{gap:6,marginVertical:8}}><Text size={26} weight="bold">{amount(request.amount)}</Text><Text weight="semibold">{request.expected.institution}</Text><Text>{dict.checkout.accountHolder}: {request.expected.account_holder}</Text><Text selectable>{dict.checkout.receivingAccount}: {request.expected.account_number}</Text><Text>{receiptStatusLabel(request.status, locale)}</Text></View>
      {request.status==='expired'&&<Notice>{dict.checkout.sessionExpiredBody}</Notice>}
      {!closed&&<>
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
                  ? (isAm ? 'ሙሉ የCBE ደረሰኝ ሊንክ (https://apps.cbe.com.et/...)' : 'Complete CBE receipt link (https://apps.cbe.com.et/...)')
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
      </>}
      {request.status==='applied'&&<Notice tone="success">{isAm ? 'ክፍያው ተፈጽሟል፤ ደረሰኝዎን በታሪክ ውስጥ ማየት ይችላሉ።' : `Your ${purpose==='invoice'?'bill':'order'} is paid. View your receipt in your history.`}</Notice>}
      {request.status==='verified_unapplied'&&<Notice>{isAm ? 'ዝውውሩ ተረጋግጧል፣ ነገር ግን ከክፍያው ጋር ለማያያዝ ዴይኬርዎን ያነጋግሩ። በድጋሚ አይክፈሉ።' : 'The transfer was verified, but this bill or order changed. Contact your daycare to allocate it; do not pay again.'}</Notice>}
      {request.status==='rejected'&&<Notice>{isAm ? 'ይህ ጥያቄ ተዘግቷል። ገንዘብ ከላኩ ዴይኬርዎን ያነጋግሩ።' : 'This request is closed. Contact your daycare if money was transferred.'}</Notice>}
      {request.status==='resolved'&&<Notice>{isAm ? 'ዴይኬርዎ ተመላሽ ወይም ማስተካከያ መዝግቧል። ሌላ ክፍያ ከመፈጸምዎ በፊት ከዴይኬሩ ጋር ያረጋግጡ።' : `Your daycare recorded an independent refund or credit. ${request.resolution?.evidence_reference?`Evidence: ${request.resolution.evidence_reference}. `:''}Ankelba did not transfer money. Confirm the result with your daycare before making another payment.`}</Notice>}
    </>}
  </Card>;
}
