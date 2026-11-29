export type PackageOffer={code:'standard'|'premium';name:string;description:string;max_children:number;trial_days:number;monthly_price:string|null;six_month_price:string|null;annual_price:string|null;available:boolean;version:number;features?:Record<string,boolean>;feature_policy_version?:number};
export type Cycle='monthly'|'six_month'|'annual';
export const cycleLabel=(cycle:Cycle,locale:'en'|'am'='en')=>{
  if(locale==='am')return cycle==='annual'?'ዓመት':cycle==='six_month'?'6 ወር':'ወር';
  return cycle==='annual'?'year':cycle==='six_month'?'6 months':'month';
};
export const offerPrice=(offer:PackageOffer,cycle:Cycle)=>offer[cycle==='annual'?'annual_price':cycle==='six_month'?'six_month_price':'monthly_price'];
export const priceLabel=(value:string|number|null|undefined,cycle:Cycle,locale:'en'|'am'='en')=>value===null||value===undefined?(locale==='am'?'ዋጋ አልተገኘም':'Price not configured'):`${Number(value).toLocaleString(undefined,{maximumFractionDigits:2})} ${locale==='am'?'ብር':'ETB'} / ${cycleLabel(cycle,locale)}`;
export const dateLabel=(value:string|null|undefined,locale:'en'|'am'='en')=>value?new Date(value).toLocaleString(locale==='am'?'am-ET':'en-GB',{timeZone:'Africa/Addis_Ababa',dateStyle:'medium',timeStyle:'short'}):(locale==='am'?'አልጀመረም':'Not started');
export const coreFeatures=['Attendance and authorized pickup','Daily reports and health/incident records','Parent messaging, announcements and events','Child/guardian profiles and classroom access','Individual front-desk duties','Manual invoices, payment records and receipts','Basic financial overview and audit history'];
export const coreFeaturesAm=['መግቢያ፣ መውጫ እና የወሳጅ ማረጋገጫ','የዕለት ሪፖርቶች እና የጤና መዝገቦች','የወላጆች መልዕክቶች፣ ማስታወቂያዎች እና ዝግጅቶች','የልጆች እና የወሳጆች መረጃ እንዲሁም የክፍል ምደባ','የመግቢያ ቦታ ሰራተኞች ስራ ድልድል','ክፍያዎች፣ ደረሰኞች እና መዝገቦች','አጠቃላይ የስራ እና የክፍያ ታሪክ'];

export const plusNavigationFeatures:Record<string,string>={
  'staff-scheduling':'staff_scheduling',
  'billing-automation':'billing_automation',
  store:'shop',
  business:'business_analytics',
};

/** Advanced scheduling shares the duties page, but never mounts against live APIs in local preview. */
export function shouldEmbedStaffScheduling(daycare:any,preview:boolean):boolean{
  return !preview&&daycare?.features?.staff_scheduling===true;
}

/** Show a shop only with access; retained orders belong under Finance. */
export function adminNavigationForFeatures<T extends {group:string;items:string[][]}>(groups:T[],features:Record<string,unknown>,preview:boolean,hasShopOrders=false):T[]{
  const showShop=preview || features.shop===true;
  const historyItem=groups.flatMap(group=>group.items).find(([key])=>key==='orders');
  return groups.map(group=>({
    ...group,
    items:[...group.items.filter(([key])=>key==='orders' ? showShop : !plusNavigationFeatures[key] || preview || features[plusNavigationFeatures[key]]===true)
      .map(([key,title,icon])=>[key,plusNavigationFeatures[key] && !preview ? title.replace(/ · Plus$/, '') : title,icon]),
      ...(!showShop && hasShopOrders && group.group==='Finance' && historyItem ? [[historyItem[0],'Order history',historyItem[2]]] : [])],
  })).filter(group=>group.items.length>0);
}

/** Report the known subscription state without treating a blocked legacy trial as expired paid access. */
export function subscriptionDisplayState(daycare:any, now=Date.now()):'trial'|'expired_trial'|'active'|'cancelled'|'expired'|'unavailable'|'unknown'{
  if(!daycare)return 'unknown';
  if(daycare.subscription_status==='trialing'){
    const end=daycare.trial_ends_at ? Date.parse(daycare.trial_ends_at) : NaN;
    return Number.isFinite(end) && end<=now ? 'expired_trial' : 'trial';
  }
  const end=daycare.subscription_ends_at ? Date.parse(daycare.subscription_ends_at) : NaN;
  if(['active','cancelled'].includes(daycare.subscription_status) && Number.isFinite(end) && end<=now)return 'expired';
  if(daycare.subscription_active===true)return daycare.subscription_status==='cancelled' ? 'cancelled' : 'active';
  if(daycare.subscription_active===false)return 'unavailable';
  return 'unknown';
}

export const plusFeatureLabels:Record<string,string>={shop:'Daycare shop, orders and stock control',business_analytics:'Comparative business reports and CSV/PDF exports',billing_automation:'Scheduled monthly invoices and payment reminders',staff_scheduling:'Repeating attendance/pickup shifts, leave and substitutes'};
export const plusFeatureLabelsAm:Record<string,string>={shop:'የዴይኬር ሱቅ፣ ትዕዛዞች እና የእቃ ክምችት ቁጥጥር',business_analytics:'ተጨማሪ የስራ ሪፖርቶች እና PDF/CSV ማውረጃ',billing_automation:'ወርሃዊ ደረሰኞችን እና ማሳሰቢያዎችን በራሱ መላኪያ',staff_scheduling:'ተደጋጋሚ የመግቢያ/መውጫ ሰዓት ድልድል እና ምትክ ሰራተኛ'};
export const packageBenefits=(offer:PackageOffer,locale:'en'|'am'='en')=>[
  ...(locale==='am'?coreFeaturesAm:coreFeatures),
  ...Object.entries(locale==='am'?plusFeatureLabelsAm:plusFeatureLabels).filter(([key])=>offer.features?.[key]===true).map(([,label])=>label),
];
export const packageComparisonRows:{key:string;label:string;labelAm:string;feature?:string;capacity?:boolean}[]=[
  {key:'profiles',label:'Child and guardian profiles; classroom/caregiver assignments',labelAm:'የልጆች እና የወሳጆች መረጃ እንዲሁም የክፍልና የአስተማሪ ምደባ'},
  {key:'attendance',label:'Attendance and authorized pickup',labelAm:'መግቢያ፣ መውጫ እና የወሳጅ ማረጋገጫ'},
  {key:'care',label:'Daily reports and health/incident records',labelAm:'የዕለት ሪፖርቶች እና የጤና ሁኔታ መዝገቦች'},
  {key:'communication',label:'Parent messaging, announcements, events and calendar',labelAm:'የወላጅ መልዕክቶች፣ ማስታወቂያዎች እና የዝግጅት ካሌንደር'},
  {key:'duties',label:'Individual attendance and pickup duties',labelAm:'የእያንዳንዱ ሰራተኛ የመግቢያና መውጫ ስራ ድልድል'},
  {key:'billing',label:'Manual invoices, payment records and receipts',labelAm:'ክፍያዎች፣ ደረሰኞች እና የክፍያ መዝገቦች'},
  {key:'receipt_verification',label:'Care-fee bank receipt verification and daycare review',labelAm:'የባንክ ደረሰኝ ማረጋገጫ እና በዴይኬሩ ቢሮ መፈተሽ'},
  {key:'overview',label:'Basic operational/financial overview and audit history',labelAm:'አጠቃላይ የስራ፣ የክፍያ እይታ እና የድርጊት መዝገብ'},
  {key:'capacity',label:'Active child limit',labelAm:'የሚመዘገቡ ልጆች ብዛት ገደብ',capacity:true},
  {key:'shop',label:'Shop catalogue, categories, stock and new orders',labelAm:'የሱቅ እቃዎች፣ ክምችት እና አዲስ ትዕዛዞች',feature:'shop'},
  {key:'inventory',label:'Shop inventory history and sales reporting',labelAm:'የሱቅ ሽያጭ ታሪክ እና ሪፖርቶች',feature:'shop'},
  {key:'reports',label:'Comparative business reports, week/month grouping and CSV/PDF',labelAm:'የንጽጽር ስራ ሪፖርቶች እና CSV/PDF ማውረጃ',feature:'business_analytics'},
  {key:'automation',label:'Scheduled monthly invoices and payment reminders',labelAm:'ወርሃዊ ደረሰኞች እና የክፍያ ማሳሰቢያዎች',feature:'billing_automation'},
  {key:'shifts',label:'Repeating attendance/pickup shifts, weekly calendar, leave and substitutes',labelAm:'ሳምንታዊ የሰራተኞች ሰዓት፣ ፈቃድ እና ምትክ ምደባ',feature:'staff_scheduling'},
];
export function packageComparisonValue(offer:PackageOffer,row:typeof packageComparisonRows[number],locale:'en'|'am'='en'){
  if(row.capacity)return locale==='am'?`እስከ ${offer.max_children} ልጆች`:`${offer.max_children} active children`;
  const hasFeature=!row.feature||offer.features?.[row.feature]===true;
  if(locale==='am')return hasFeature?'ይካተታል':'አይካተትም';
  return hasFeature?'Included':'Not included';
}
export const featureKeyLabels:Record<string,string>={
  shop:'Daycare shop, orders and stock control',
  business_analytics:'Comparative business reports and CSV/PDF exports',
  billing_automation:'Scheduled monthly invoices and payment reminders',
  staff_scheduling:'Repeating attendance/pickup shifts, leave and substitutes',
};
export const featureKeyLabelsAm:Record<string,string>={
  shop:'የዴይኬር ሱቅ፣ ትዕዛዞች እና የክምችት ቁጥጥር',
  business_analytics:'የንጽጽር ስራ ሪፖርቶች እና CSV/PDF ማውረጃ',
  billing_automation:'ወርሃዊ ደረሰኞች እና የክፍያ ማሳሰቢያዎች',
  staff_scheduling:'ሳምንታዊ የሰራተኞች ሰዓት፣ ፈቃድ እና ምትክ ምደባ',
};
export function featureKeyLabel(key:string,locale:'en'|'am'='en'):string{
  return (locale==='am'?featureKeyLabelsAm[key]:featureKeyLabels[key])||featureKeyLabels[key]||key;
}
export function packageTierSummary(value:any){
  const code=(value?.package_code||value?.subscription_terms?.code||value?.subscription_plan||'standard')==='premium'?'premium':'standard';
  const name=value?.package_name||value?.subscription_terms?.name||(code==='premium'?'Plus':'Standard');
  const maxChildren=typeof value?.max_children==='number'?value.max_children:(code==='premium'?150:50);
  const activeChildren=typeof value?.active_children_count==='number'?value.active_children_count:null;
  const endMs=value?.subscription_ends_at?Date.parse(value.subscription_ends_at):NaN;
  const expired=Number.isFinite(endMs)?endMs<=Date.now():value?.effective_status==='expired';
  const cancelled=value?.effective_status==='cancelled'||value?.subscription_status==='cancelled';
  return {code,name,isPlus:code==='premium',maxChildren,activeChildren,expired,cancelled};
}
