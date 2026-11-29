import React from 'react';
import {Page,Card,Text,Button} from '../../components/design/System';
import {usePackageFeatures} from '../../context/PackageFeaturesContext';
import {useLanguage} from '../../context/LanguageContext';
export default function ShopAccess({children}:{children:React.ReactNode}){
  const {features,loading,error,refresh}=usePackageFeatures();
  const {dict}=useLanguage();
  if(loading)return <Page title={dict.store.title} back tabs><Card><Text>{dict.common.loading}</Text></Card></Page>;
  if(error)return <Page title={dict.store.title} back tabs><Card><Text>{error}</Text><Button title={dict.common.retry} onPress={()=>void refresh()}/></Card></Page>;
  if(!features.shop)return <Page title={dict.store.title} back tabs><Card><Text weight="bold" size={21}>{dict.store.emptyStore}</Text></Card></Page>;
  return <>{children}</>;
}
