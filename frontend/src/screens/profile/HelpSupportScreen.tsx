import React from 'react';
import { Page, Card, Text, Button, Notice } from '../../components/design/System';
import { useLanguage } from '../../context/LanguageContext';

export function HelpSupportScreen({ navigation }: any) {
  const { dict, locale } = useLanguage();
  return <Page title={dict.profile.helpSupport} back>
    <Card><Text size={20} weight="bold">{locale === 'am' ? 'ዴይኬርዎ እርስዎን ለመርዳት ዝግጁ ነው' : 'Your daycare can help'}</Text><Text style={{ marginTop: 12 }}>{locale === 'am' ? 'ለምዝገባ፣ ለክፍል ወይም ለልጁ መውጫ ጥያቄዎች «መልዕክት» ውስጥ የዴይኬር አስተዳዳሪን ያናግሩ። ለዕለት ውሎ መረጃ አስተማሪውን ይጠይቁ።' : 'Open Messages and choose the daycare office for account, enrollment, classroom or pickup questions. Choose your assigned caregiver for daily care updates.'}</Text></Card>
    <Card><Text weight="bold">{dict.biometric.title}</Text><Text style={{ marginTop: 10 }}>{locale === 'am' ? 'ልጁን የሚወስድ አዲስ ሰው ከዚህ ገጽ መጠየቅ ይችላሉ። የዴይኬሩ አስተዳዳሪ ሲፈቅድ ብቻ ልጁን መውሰድ ይችላሉ።' : 'Request an additional adult from Authorized Guardians. The office reviews the request before pickup is permitted. Staff check identity at every collection.'}</Text></Card>
    <Notice>{locale === 'am' ? 'መልዕክት ለአደጋ ጊዜ አይሆንም። አስቸኳይ ጉዳይ ሲኖር ወዲያውኑ በስልክ ይደውሉ።' : 'Messages are not an emergency contact channel. Use your daycare\'s direct phone contact for urgent pickup or care concerns.'}</Notice>
    <Button title={dict.messages.startChat} onPress={() => navigation.navigate('MainTabs', { screen: 'Messages', params: { tab: 'Messages' } })} />
  </Page>;
}
