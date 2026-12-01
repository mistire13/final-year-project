import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { formatLocalizedDate } from '../i18n';
import { portalClient, apiError } from './api';
import { Button, Card } from './ui.web';

export function MessageOversight() {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{ data: any[]; total: number }>({ data: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setResult({ data: [], total: 0 });
    const timer = setTimeout(() => {
      portalClient.get('/communication/messages/oversight', { params: { search, offset, limit: 25 } })
        .then(({ data }) => { if (active) setResult(data); })
        .catch(error => { if (active) setError(apiError(error)); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search, offset, revision]);
  return <Card title={isAm ? "የወላጅ–ተንከባካቢ መልእክቶች ክትትል" : "Parent–caregiver message review"}>
    <p>{isAm ? "ለድጋፍ እና ለተጠያቂነት የዴይኬሩን ውይይቶች ይመልከቱ። የክትትል እይታው በኦዲት ታሪክ ውስጥ ይመዘገባል። እዚህ ማንበብ መልእክቱን በተቀባዩ እንደተነበበ ምልክት አያደርግበትም።" : "Review daycare conversations for support and accountability. Review access is recorded in the audit history. Reading here does not mark a message as read by its recipient."}</p>
    <label className="p-field">{isAm ? "ተሳታፊን፣ ርዕስን ወይም መልእክትን ይፈልጉ" : "Search participant, subject or message"}
      <input value={search} maxLength={200} onChange={e => { setSearch(e.target.value); setOffset(0); }} />
    </label>
    <Button variant="secondary" disabled={loading} onClick={() => setRevision(n => n + 1)}>{isAm ? "መልእክቶችን አድስ" : "Refresh messages"}</Button>
    {loading ? <p role="status">{isAm ? "መልእክቶችን በመጫን ላይ…" : "Loading messages…"}</p> : error ? <p role="alert">{error} <Button onClick={() => setRevision(n => n + 1)}>{dict.common.retry}</Button></p> : <>
      <p>{isAm ? `${result.total} ተዛማጅ መልእክቶች` : `${result.total} matching messages`}</p>
      {!result.data.length && <p>{isAm ? "ከዚህ ፍለጋ ጋር የሚዛመድ የወላጅ–ተንከባካቢ መልእክት የለም።" : "No parent–caregiver messages match this search."}</p>}
      {result.data.map(message => <article className="p-attention" key={message.id}>
        <div>
          <strong>{message.sender_name} ({message.sender_role}) → {message.recipient_name} ({message.recipient_role})</strong>
          <p><time dateTime={message.created_at}>{formatLocalizedDate(message.created_at, locale, { includeYear: true })}</time> · {message.read_at ? (isAm ? 'በተቀባዩ ተነቧል' : 'Read by recipient') : (isAm ? 'በተቀባዩ አልተነበበም' : 'Unread by recipient')}</p>
          {message.subject && <h3>{message.subject}</h3>}
          <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</p>
        </div>
      </article>)}
      <div className="p-pagination">
        <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(n => Math.max(0, n - 25))}>{isAm ? "ቀዳሚ" : "Previous"}</Button>
        <span>{isAm ? `ገጽ ${Math.floor(offset / 25) + 1}` : `Page ${Math.floor(offset / 25) + 1}`}</span>
        <Button variant="secondary" disabled={offset + 25 >= result.total} onClick={() => setOffset(n => n + 25)}>{isAm ? "ቀጣይ" : "Next"}</Button>
      </div>
    </>}
  </Card>;
}
