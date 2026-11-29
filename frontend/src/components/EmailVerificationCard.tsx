import React from 'react';
import { Card, Text, Field, Button, Notice } from './design/System';
import { apiClient } from '../api/client';
import { useEmailAccount } from '../hooks/useEmailAccount';
import { useLanguage } from '../context/LanguageContext';

export function EmailVerificationCard() {
  const email = useEmailAccount(apiClient);
  const { dict, locale } = useLanguage();
  const toggleOffLabel =
    locale === 'am' ? 'የዴይኬር ኢሜይሎችን አቁም' : 'Turn off daycare emails';
  const toggleOnLabel =
    locale === 'am' ? 'የዴይኬር ኢሜይሎችን አብራ' : 'Turn on daycare emails';
  const resendInLabel =
    locale === 'am'
      ? `ከ ${email.cooldown} ሰከንድ በኋላ እንደገና ላክ`
      : `Resend in ${email.cooldown}s`;

  return <Card>
    <Text size={20} weight="bold">{dict.auth.verifyEmailBannerTitle}</Text>
    {email.account && <>
      <Text style={{ marginVertical: 12 }}>{email.account.email} · {email.account.verified ? dict.common.status.verified : dict.common.status.pending}</Text>
      {!email.account.verified && <>
        <Button title={email.cooldown ? resendInLabel : email.requestId ? dict.auth.resendCode : dict.auth.verifyEmailBannerTitle} disabled={email.busy || !!email.cooldown} onPress={email.send} />
        {email.requestId && <>
          <Field label={dict.auth.otpCodeLabel} value={email.code} onChangeText={email.setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
          <Button title={dict.common.confirm} disabled={email.busy || !/^\d{6}$/.test(email.code)} onPress={email.verify} />
        </>}
      </>}
      <Button title={email.account.email_updates ? toggleOffLabel : toggleOnLabel} variant="secondary" disabled={email.busy} onPress={email.toggle} style={{ marginTop: 12 }} />
    </>}
    {email.error ? <><Notice tone="error">{email.error}</Notice>{!email.account && <Button title={dict.common.retry} onPress={email.reload} disabled={email.busy} />}</> : null}
    {email.message ? <Notice>{email.message}</Notice> : null}
  </Card>;
}
