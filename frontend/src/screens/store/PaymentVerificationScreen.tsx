import React, {useState} from "react";
import { Page, Card, Text, Button, Notice } from "../../components/design/System";
import {simulateDemoPayment,getPaymentCapabilities} from "../../api/parentApi";
import {useRemoteResource} from '../../hooks/useRemoteResource';
import {useLanguage} from '../../context/LanguageContext';
import { translateApiError } from '../../i18n';
import ReceiptPaymentCard from '../payments/ReceiptPaymentCard';
export function PaymentVerificationScreen({ navigation, route }: any) {
  const {dict, locale} = useLanguage();
  const [busy,setBusy]=useState(false);
  const [reference,setReference]=useState('');
  const [paidOnline, setPaidOnline] = useState(false);
  const [appliedRef, setAppliedRef] = useState('');
  const [appliedProvider, setAppliedProvider] = useState<string>('');
  const [error,setError]=useState(typeof route.params?.initialError === 'string' ? route.params.initialError : '');
  const capabilities=useRemoteResource('payment-capabilities',getPaymentCapabilities,{demo_enabled:false,online_enabled:false});
  const pay=async()=>{
    if(busy)return;
    setBusy(true);setError('');
    try {
      const result=await simulateDemoPayment(Number(route.params?.orderId));
      setReference(result.gateway_ref || (result.method==='no_charge' ? (locale === 'am' ? 'ክፍያ አያስፈልግም' : 'No payment required') : ''));
    } catch(e:any){setError(translateApiError(e, dict) || (locale === 'am' ? 'የሙከራ ክፍያውን ማረጋገጥ አልተቻለም። ተመሳሳዩን ትዕዛዝ ለመፈተሽ እንደገና ይሞክሩ።' : 'Could not confirm demo payment. Retry to check the same order.'));}
    finally{setBusy(false);}
  };
  const orderId=Number(route.params?.orderId);
  const initialProvider = route.params?.initialProvider;
  return <Page title={dict.finances.payNow} subtitle={route.params?.orderRef || (Number.isSafeInteger(orderId)&&orderId>0?`#${orderId}`:undefined)} back>
    {Number.isSafeInteger(orderId)&&orderId>0
      ? <ReceiptPaymentCard purpose="order" targetId={orderId} initialProvider={initialProvider} onApplied={(req) => { setPaidOnline(true); if (req?.provider) setAppliedProvider(req.provider); if (req?.submitted_reference) setAppliedRef(req.submitted_reference); }}/>
      : <Notice>{dict.store.myOrdersTitle}</Notice>}
    {paidOnline && (
      <Button
        title={locale === 'am' ? 'የተረጋገጠውን ትዕዛዝ ይመልከቱ' : 'View Confirmed Order'}
        onPress={() => navigation.replace('OrderConfirmation', {
          orderRef: route.params?.orderRef || `#ANK-${orderId}`,
          totalAmount: route.params?.totalAmount || 0,
          paymentMethod: appliedProvider || initialProvider || 'bank_transfer',
          paymentVerified: true,
          paymentReference: appliedRef || undefined,
        })}
      />
    )}
    {!capabilities.data.demo_enabled && !!error && <Notice tone="error">{error}</Notice>}
    {capabilities.data.demo_enabled&&<>
    <Card><Text size={23} weight="bold">{reference?dict.common.status.paid:dict.finances.payNow}</Text>
      <Text style={{marginTop:16}}>#{route.params?.orderRef}</Text>
      {!!reference && <Text style={{marginTop:16}} weight="bold">{reference}</Text>}
    </Card>
    {!!error && <Notice tone="error">{error}</Notice>}
    {!!capabilities.error && <Button title={dict.common.retry} onPress={capabilities.refresh}/>}
    {!reference && capabilities.data.demo_enabled && <Button title={busy?dict.common.sending:dict.common.confirm} disabled={busy||capabilities.loading} onPress={pay}/>}
    {!!reference && capabilities.data.demo_enabled && <Button title={locale === 'am' ? 'የተረጋገጠውን ትዕዛዝ ይመልከቱ' : 'View Confirmed Order'} onPress={() => navigation.replace('OrderConfirmation', { orderRef: route.params?.orderRef || `#ANK-${orderId}`, totalAmount: route.params?.totalAmount || 0, paymentMethod: 'demo', paymentVerified: true, paymentReference: reference })} style={{ marginTop: 8 }}/>}
    </>}
    <Button title={dict.store.myOrdersTitle} onPress={()=>navigation.navigate("Orders")}/>
  </Page>;
}
