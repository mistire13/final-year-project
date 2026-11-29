import React, {useState} from "react";
import { Page, Card, Text, Button, Notice } from "../../components/design/System";
import {simulateDemoPayment,getPaymentCapabilities} from "../../api/parentApi";
import {useRemoteResource} from '../../hooks/useRemoteResource';
import {useLanguage} from '../../context/LanguageContext';
import ReceiptPaymentCard from '../payments/ReceiptPaymentCard';
export function PaymentVerificationScreen({ navigation, route }: any) {
  const {dict} = useLanguage();
  const [busy,setBusy]=useState(false);
  const [reference,setReference]=useState('');
  const [error,setError]=useState('');
  const capabilities=useRemoteResource('payment-capabilities',getPaymentCapabilities,{demo_enabled:false,online_enabled:false});
  const pay=async()=>{
    if(busy)return;
    setBusy(true);setError('');
    try {
      const result=await simulateDemoPayment(Number(route.params?.orderId));
      setReference(result.gateway_ref || (result.method==='no_charge'?'No payment required':''));
    } catch(e:any){setError(e?.response?.data?.message || 'Could not confirm demo payment. Retry to check the same order.');}
    finally{setBusy(false);}
  };
  const orderId=Number(route.params?.orderId);
  return <Page title={dict.finances.payNow} subtitle={Number.isSafeInteger(orderId)&&orderId>0?`#${orderId}`:undefined} back>
    {Number.isSafeInteger(orderId)&&orderId>0
      ? <ReceiptPaymentCard purpose="order" targetId={orderId}/>
      : <Notice>{dict.store.myOrdersTitle}</Notice>}
    {capabilities.data.demo_enabled&&<>
    <Card><Text size={23} weight="bold">{reference?dict.common.status.paid:dict.finances.payNow}</Text>
      <Text style={{marginTop:16}}>#{route.params?.orderRef}</Text>
      {!!reference && <Text style={{marginTop:16}} weight="bold">{reference}</Text>}
    </Card>
    {!!error && <Notice tone="error">{error}</Notice>}
    {!!capabilities.error && <Button title={dict.common.retry} onPress={capabilities.refresh}/>}
    {!reference && capabilities.data.demo_enabled && <Button title={busy?dict.common.sending:dict.common.confirm} disabled={busy||capabilities.loading} onPress={pay}/>}
    </>}
    <Button title={dict.store.myOrdersTitle} onPress={()=>navigation.navigate("Orders")}/>
  </Page>;
}
