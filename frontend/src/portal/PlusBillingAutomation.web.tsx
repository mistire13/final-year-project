import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { translateStatus } from '../i18n';
import { apiError, portalClient } from './api';
import { Badge, Button, Card } from './ui.web';

type Settings = {
  enabled: boolean; generate_day: number; due_day: number; default_fee: number | string | null;
  discount_percent: number | string; discount_reason: string; reminder_before_days: number; reminder_after_days: number;
  in_app_reminders: boolean; email_reminders: boolean; version: number;
};
type Preview = {preview_id:string;billing_period:string;due_date:string;generated_count:number;skipped_count:number;total_amount:string;children:{id:number;name:string;amount:string;already_invoiced:boolean;has_parent:boolean}[]};
const initial:Settings={enabled:false,generate_day:1,due_day:10,default_fee:null,discount_percent:0,discount_reason:'',reminder_before_days:3,reminder_after_days:3,in_app_reminders:false,email_reminders:false,version:0};
const fields=Object.keys(initial) as (keyof Settings)[];
const money=(value:unknown, isAm = false)=>`${Number(value||0).toLocaleString('en-ET',{minimumFractionDigits:2,maximumFractionDigits:2})} ${isAm ? 'ብር' : 'ETB'}`;
const time=(value:string|null, isAm = false)=>value?new Date(value).toLocaleString(isAm?'am-ET':'en-GB',{timeZone:'Africa/Addis_Ababa'}):'—';

export default function PlusBillingAutomation(){
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const [settings,setSettings]=useState<Settings>(initial),[reason,setReason]=useState('');
  const [savedEnabled,setSavedEnabled]=useState(false);
  const [preview,setPreview]=useState<Preview|null>(null),[history,setHistory]=useState<any>({runs:[],deliveries:[],aging:{}});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [feedbackSection,setFeedbackSection]=useState<'schedule'|'run'>('schedule');
  const [runtime,setRuntime]=useState<{scheduler_enabled:boolean;email_delivery_enabled:boolean}|null>(null);
  const requesting=useRef(false);
  const loadHistory=async()=>setHistory((await portalClient.get('/billing-automation/history')).data);
  useEffect(()=>{let active=true;Promise.all([portalClient.get('/billing-automation/settings'),portalClient.get('/billing-automation/history')]).then(([configuration,records])=>{if(active){setSettings(configuration.data);setSavedEnabled(configuration.data.enabled);setRuntime(configuration.data.runtime);setHistory(records.data);}}).catch(value=>{if(active)setError(apiError(value));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  const update=(patch:Partial<Settings>)=>{setSettings(previous=>({...previous,...patch}));if(Object.keys(patch).some(key=>key!=='enabled'))setPreview(null);setNotice('');};
  const body=()=>({...Object.fromEntries(fields.map(key=>[key,settings[key]])),reason,...(preview?{preview_id:preview.preview_id}:{})});
  const action=async(work:()=>Promise<void>,section:'schedule'|'run'='schedule')=>{if(requesting.current)return;requesting.current=true;setBusy(true);setFeedbackSection(section);setError('');setNotice('');try{await work();}catch(value){setError(apiError(value));}finally{requesting.current=false;setBusy(false);}};
  const check=()=>action(async()=>{const result=await portalClient.post('/billing-automation/preview',body());setPreview(result.data);setNotice(isAm?'ቅድመ እይታው ዝግጁ ነው። ክፍያዎቹንና ልጆቹን ያረጋግጡ፣ ከዚያ መርሐግብሩን ለማንቃት ያስቀምጡ።':'Preview ready. Check the fees and children, then save to activate the schedule.');});
  const save=()=>action(async()=>{const result=await portalClient.put('/billing-automation/settings',body());setSettings(result.data);setSavedEnabled(result.data.enabled);setPreview(null);setReason('');setNotice(result.data.enabled?(isAm?'የክፍያ መርሐግብሩ ተቀምጧል። ነባር ደረሰኞች አልተለወጡም።':'Billing schedule saved. Existing invoices remain unchanged.'):(isAm?'ራስ-ሰር ክፍያ ቆሟል። በእጅ ደረሰኝ ማውጣት አሁንም ይሰራል።':'Billing automation paused. Manual invoicing remains available.'));await loadHistory();});
  const run=()=>{
    if(!savedEnabled||!settings.enabled)return;
    void action(async()=>{
      setPreview(null);
      const {data:{invoices,queued}}=await portalClient.post('/billing-automation/run',{});
      const outcome=invoices.blocked?(isAm?'ለዚህ የምዝገባ ዕቅድ አውቶሜሽን አይሰራም።':'Automation is unavailable for this subscription.'):invoices.skipped?(isAm?'አሁን የሚዘጋጅ ደረሰኝ የለም።':'No invoice generation is due.'):(isAm?`${invoices.generated_count} ደረሰኞች ተፈጥረዋል፣ ቀድሞ ደረሰኝ የወጣላቸው ${invoices.skipped_count} ልጆች ተዘለዋል።`:`Created ${invoices.generated_count} invoices and skipped ${invoices.skipped_count} already invoiced children.`);
      setNotice(invoices.blocked?outcome:(isAm?`${outcome} ${queued} ማሳሰቢያዎች ወረፋ ተይዞላቸዋል።`:`${outcome} ${queued} reminders queued.`));
      await loadHistory();
    },'run');
  };
  const feedback=<>{error&&<p role="alert" className="j-error">{error}</p>}{notice&&<p role="status">{notice}</p>}</>;
  const number=(key:'generate_day'|'due_day'|'default_fee'|'discount_percent'|'reminder_before_days'|'reminder_after_days',label:string,min:number,max:number,step=1)=><label>{label}<input type="number" min={min} max={max} step={step} required={key!=='default_fee'||settings.enabled} disabled={busy} value={settings[key]??''} onChange={event=>update({[key]:event.target.value===''?null:Number(event.target.value)})}/></label>;
  return <div className="journey">
    <Card title={isAm?'ራስ-ሰር ወርሃዊ ክፍያ':'Billing automation'}><p>{isAm?'ወርሃዊ የክፍያ መርሐግብር ያዘጋጁ፣ ደረሰኞችን አስቀድመው ይመልከቱ እና ያልተከፈሉ ሂሳቦችን ለወላጆች ያስታውሱ። ሁሉም ቀናት የአዲስ አበባ ሰዓትን ይጠቀማሉ።':'Set a monthly care-fee schedule, preview invoices, and remind families about outstanding balances. All schedule dates use Addis Ababa time.'}</p>
      {runtime&&!runtime.scheduler_enabled&&<p role="status" className="j-muted">{isAm?'የመድረኩ ራስ-ሰር መርሐግብር አሁን ቆሟል። ቅንብሮችን ማየትና ማስቀመጥ ይችላሉ፤ ነገር ግን ራስ-ሰር ደረሰኝና ማሳሰቢያ መላክ ዋናው አስተዳዳሪ እስኪያነቃው ይጠብቃል።':'The platform scheduler is paused. You can preview and save settings, but automatic invoice creation and reminder delivery wait until the platform administrator enables the scheduler.'}</p>}
      {runtime&&!runtime.email_delivery_enabled&&<p className="j-muted">Email delivery is disabled on this platform. Email preferences can be saved; queued emails wait until delivery is configured and enabled.</p>}
      {feedbackSection==='schedule'&&feedback}
      {loading?<p role="status">{isAm?'የክፍያ ቅንብሮችን በመጫን ላይ…':'Loading billing settings…'}</p>:<form className="j-form" onSubmit={event=>{event.preventDefault();void save();}}>
        <label><input type="checkbox" checked={settings.enabled} disabled={busy} onChange={event=>update({enabled:event.target.checked})}/> {isAm?'ራስ-ሰር ወርሃዊ የክፍያ ደረሰኞችን አንቃ':'Enable scheduled monthly care-fee invoices'}</label>
        <div className="j-summary">{number('generate_day',isAm?'ደረሰኝ የሚወጣበት የወሩ ቀን':'Generate on day of month',1,28)}{number('due_day',isAm?'የክፍያ መጨረሻ የወሩ ቀን':'Payment due on day of month',settings.generate_day,28)}{number('default_fee',isAm?'ለልጁ የተለየ ክፍያ ካልተሞላ መደበኛ ወርሃዊ ክፍያ':'Default monthly fee when a child has no configured fee',0.01,99999999,0.01)}</div>
        <p className="j-muted">{isAm?'ለልጁ በግል የተሞላው ክፍያ ቅድሚያ አለው። አዲስ መርሐግብር የሚመጣውን ቀን ሲደርስ የአሁኑን ወር ብቻ ይሰራል፤ የቆየ እዳ አይጨምርም።':'The child’s configured care fee takes precedence. New schedules process the current month once the generation day is reached; they do not create historical debts.'}</p>
        <div className="j-summary">{number('discount_percent',isAm?'ወርሃዊ ቅናሽ (%)':'Recurring discount (%)',0,99.99,0.01)}<label>{isAm?'የቅናሽ ምክንያት':'Discount reason'}<textarea minLength={Number(settings.discount_percent)>0?12:undefined} maxLength={500} required={Number(settings.discount_percent)>0} value={settings.discount_reason} disabled={busy} onChange={event=>update({discount_reason:event.target.value})}/></label></div>
        <fieldset disabled={busy}><legend>{isAm?'የክፍያ ማሳሰቢያዎች':'Payment reminders'}</legend>
          <label><input type="checkbox" checked={settings.in_app_reminders} onChange={event=>update({in_app_reminders:event.target.checked})}/> {isAm?'ለተገናኘው ወላጅ በመተግበሪያው ውስጥ መልዕክት ላክ':'Send an in-app message to the linked billing parent'}</label>
          <label><input type="checkbox" checked={settings.email_reminders} onChange={event=>update({email_reminders:event.target.checked})}/> {isAm?'ለፈቀዱ ወላጆች የኢሜይል ማሳሰቢያ አዘጋጅ':'Queue email reminders for parents who explicitly opt in'}</label>
          <div className="j-summary">{number('reminder_before_days',isAm?'ከመክፈያ ቀን በፊት (ቀናት)':'Days before due date',0,30)}{number('reminder_after_days',isAm?'ከመክፈያ ቀን በኋላ (ቀናት)':'Days after due date',0,60)}</div>
          <p className="j-muted">{isAm?'ለእያንዳንዱ ደረሰኝና መንገድ ከቀኑ በፊት አንድ እና ከቀኑ በኋላ አንድ ማሳሰቢያ ብቻ ይላካል። ከመላኩ በፊት ክፍያው መከፈሉ፣ የወላጅ ፍቃድ እና የአባልነት ሁኔታ ይጣራል። ኢሜይል ለመላክ የመድረኩ ኢሜይል አገልግሎት መንቃት አለበት።':'At most one reminder before and one after the due date are sent per invoice and channel. Paid balances, disabled preferences, paused schedules and unavailable subscriptions are rechecked before delivery. Email delivery also requires the platform’s email worker to be enabled.'}</p>
        </fieldset>
        <label>{isAm?'ይህን መርሐግብር የቀየሩበት ምክንያት':'Reason for changing this schedule'}<textarea required minLength={12} maxLength={1000} disabled={busy} value={reason} onChange={event=>setReason(event.target.value)}/></label>
        <div className="j-actions"><Button type="button" variant="secondary" disabled={busy||reason.trim().length<12||!settings.default_fee} onClick={()=>void check()}>{isAm?'የዚህን ወር ቅድመ እይታ ይመልከቱ':'Preview current month'}</Button><Button type="submit" disabled={busy||reason.trim().length<12||(settings.enabled&&!preview)}>{isAm?'መርሐግብር አስቀምጥ':'Save schedule'}</Button></div>
        <p className="j-muted">{isAm?'ንቁ መርሐግብር ለማስጀመር ወይም ለመቀየር አዲስ ቅድመ እይታ ያስፈልጋል። ቅድመ እይታ ደረሰኝ አይፈጥርም፣ ገንዘብም አያስከፍልም።':'Enabling or changing an active schedule requires a fresh preview. Previewing creates no invoices and collects no money.'}</p>
      </form>}
    </Card>
    {preview&&<Card title={isAm?`የደረሰኝ ቅድመ እይታ · ${preview.billing_period}`:`Invoice preview · ${preview.billing_period}`}><p>{isAm?`${preview.generated_count} አዲስ ደረሰኞች · ${preview.skipped_count} ቀድሞ የወጡ · ${money(preview.total_amount, true)} ጠቅላላ · መጨረሻ ${preview.due_date}`:`${preview.generated_count} new invoices · ${preview.skipped_count} already invoiced · ${money(preview.total_amount, false)} total · due ${preview.due_date}`}</p>
      <div style={{overflowX:'auto'}}><table><thead><tr><th>{isAm?'ልጅ':'Child'}</th><th>{isAm?'መጠን':'Amount'}</th><th>{isAm?'ከፋይ ወላጅ':'Billing parent'}</th><th>{isAm?'ደረሰኝ':'Invoice'}</th></tr></thead><tbody>{preview.children.map(child=><tr key={child.id}><td>{child.name}</td><td>{money(child.amount, isAm)}</td><td>{child.has_parent?(isAm?'ተገናኝቷል':'Linked'):(isAm?'ወላጅ አልተገናኘም፤ ማሳሰቢያ አይላክም':'No linked parent; reminders unavailable')}</td><td>{child.already_invoiced?(isAm?'ቀድሞ አለ':'Already exists'):(isAm?'አዲስ ይፈጠራል':'Will be created')}</td></tr>)}</tbody></table></div>
      <p className="j-muted">{isAm?'ይህ ቅድመ እይታ ከአስር ደቂቃ በኋላ ያበቃል። በልጆች ክፍያ፣ በወላጅ ግንኙነት ወይም በደረሰኞች ላይ ለውጥ ካደረጉ አዲስ ቅድመ እይታ ያስፈልጋል።':'The preview expires after ten minutes. Changes to child fees, parent links or existing invoices require another preview.'}</p>
    </Card>}
    <Card title={isAm?'ያልተከፈሉ ሂሳቦች':'Outstanding balances'}><div className="j-summary">{[[isAm?'ጊዜው ያላለፈ':'Not overdue',history.aging.current_balance],[isAm?'ከ1–30 ቀን ያለፈ':'1–30 days overdue',history.aging.days_1_30],[isAm?'ከ31–60 ቀን ያለፈ':'31–60 days overdue',history.aging.days_31_60],[isAm?'ከ60 ቀን በላይ ያለፈ':'Over 60 days overdue',history.aging.days_over_60]].map(([label,value])=><div key={String(label)}><small>{label}</small><strong>{money(value, isAm)}</strong></div>)}</div>
      <Button variant="secondary" disabled={busy||!savedEnabled||!settings.enabled} onClick={run}>{isAm?'የተያዘውን ስራ አሁን አስጀምር':'Run scheduled work now'}</Button>
      <p className="j-muted">{savedEnabled?(isAm?'የተቀመጠውን መርሐግብር በመጠቀም ደረሰኞችን ይፈጥራል፣ ማሳሰቢያዎችንም ያዘጋጃል።':'Run uses the saved schedule to create due invoices and queue reminders.'):(isAm?'ደረሰኝና ማሳሰቢያ ከማስጀመርዎ በፊት የነቃ መርሐግብር ያስቀምጡ።':'Save an enabled schedule before running invoice generation and reminders.')}</p>
      {feedbackSection==='run'&&feedback}
    </Card>
    <Card title={isAm?'የደረሰኝ አፈጻጸም ታሪክ':'Invoice run history'}>{!history.runs.length?<p>{isAm?'ገና ምንም ራስ-ሰር ደረሰኝ አልወጣም።':'No scheduled invoice runs yet.'}</p>:<div style={{overflowX:'auto'}}><table><thead><tr><th>{isAm?'ወቅት':'Period'}</th><th>{isAm?'ሁኔታ':'Status'}</th><th>{isAm?'የተፈጠሩ':'Created'}</th><th>{isAm?'የተዘለሉ':'Skipped'}</th><th>{isAm?'ጠቅላላ':'Total'}</th><th>{isAm?'የተጠናቀቀበት':'Completed'}</th></tr></thead><tbody>{history.runs.map((row:any)=><tr key={row.id}><td>{row.billing_period}</td><td><Badge tone={row.status==='completed'?'success':'warning'} value={translateStatus(row.status, dict)}/>{row.last_error&&<p>{row.last_error}</p>}</td><td>{row.generated_count}</td><td>{row.skipped_count}</td><td>{money(row.total_amount, isAm)}</td><td>{time(row.completed_at, isAm)}</td></tr>)}</tbody></table></div>}</Card>
    <Card title={isAm?'የማሳሰቢያ መላኪያ ታሪክ':'Reminder delivery history'}>{!history.deliveries.length?<p>{isAm?'ገና ምንም ማሳሰቢያ አልተላከም።':'No reminders queued yet.'}</p>:<div style={{overflowX:'auto'}}><table><thead><tr><th>{isAm?'ደረሰኝ':'Invoice'}</th><th>{isAm?'ወላጅ':'Parent'}</th><th>{isAm?'መንገድ':'Channel'}</th><th>{isAm?'ሁኔታ':'Status'}</th><th>{isAm?'ሙከራዎች':'Attempts'}</th><th>{isAm?'የተላከበት':'Sent'}</th></tr></thead><tbody>{history.deliveries.map((row:any)=><tr key={row.id}><td>#{row.invoice_id}</td><td>{row.parent_name}</td><td>{row.channel==='in_app'?(isAm?'በመተግበሪያ':'In-app'):row.channel}</td><td>{translateStatus(row.status, dict)}{row.last_error&&<p>{row.last_error}</p>}</td><td>{row.attempts}</td><td>{time(row.sent_at, isAm)}</td></tr>)}</tbody></table></div>}</Card>
  </div>;
}
