import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { translateStatus } from '../i18n';
import { Badge, Button } from './ui.web';
import './plus-staff-calendar.css';

export const shiftCalendarDay = (day: string, count: number) => new Date(Date.parse(day + 'T00:00:00Z') + count * 86400000).toISOString().slice(0, 10);
export const mondayOf = (day: string) => shiftCalendarDay(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
const dateLabel = (day: string, locale: 'en' | 'am' = 'en') => new Date(day + 'T00:00:00+03:00').toLocaleDateString(locale === 'am' ? 'am-ET' : 'en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'long', day: 'numeric', month: 'short' });
const timeLabel = (value: string, locale: 'en' | 'am' = 'en') => new Date(value).toLocaleTimeString(locale === 'am' ? 'am-ET' : 'en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit' });
export function dutiesOnDay(assignments: any[], day: string) {
  const start = Date.parse(day + 'T00:00:00+03:00'), end = start + 86400000;
  return assignments.filter(row => Date.parse(row.starts_at) < end && Date.parse(row.ends_at) > start)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || Number(a.id) - Number(b.id));
}

export default function StaffWeekCalendar({ from, assignments, busy, loading = false, onWeekChange }: { from: string; assignments: any[]; busy: boolean; loading?: boolean; onWeekChange: (monday: string) => void }) {
  const { locale, dict } = useLanguage();
  const isAm = locale === 'am';
  const monday = mondayOf(from), days = Array.from({ length: 7 }, (_, i) => shiftCalendarDay(monday, i));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return <section className="plus-staff-calendar" aria-labelledby="staff-calendar-title">
    <div className="plus-calendar-toolbar">
      <h3 id="staff-calendar-title" aria-live="polite">{isAm ? `የ${dateLabel(monday, locale)} ሳምንት` : `Week of ${dateLabel(monday, locale)}`}</h3>
      <div className="plus-calendar-controls" aria-label={isAm ? "የካሌንደር መቆጣጠሪያ" : "Calendar navigation"}>
        <Button variant="secondary" disabled={busy} onClick={() => onWeekChange(shiftCalendarDay(monday, -7))}>{isAm ? "ቀዳሚ ሳምንት" : "Previous week"}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => onWeekChange(mondayOf(today))}>{isAm ? "ይህ ሳምንት" : "This week"}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => onWeekChange(shiftCalendarDay(monday, 7))}>{isAm ? "ቀጣይ ሳምንት" : "Next week"}</Button>
      </div>
      <label>{isAm ? "ይህን ቀን ወደያዘው ሳምንት ሂድ" : "Go to week containing"}<input type="date" value={from} disabled={busy} onChange={event => { if (/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)) onWeekChange(mondayOf(event.target.value)); }} /></label>
    </div>
    <p>{isAm ? "ሰኞ–እሁድ · የአዲስ አበባ ሰዓት። የሚሸፍናቸውን ክፍሎች እና የመገኘት/መውሰድ ኃላፊነቶችን ለማየት ኃላፊነቱን ይክፈቱ።" : "Monday–Sunday · Addis Ababa time. Open a duty to see the child groups it covers and its attendance/pickup responsibilities."}</p>
    {loading ? <p role="status">{isAm ? "የዚህን ሳምንት ኃላፊነቶች በመጫን ላይ…" : "Loading duties for this week…"}</p> : <div className="plus-calendar-week">
      {days.map(day => {
        const duties = dutiesOnDay(assignments, day); return <section className={`plus-calendar-day ${day === today ? 'is-today' : ''}`} key={day} aria-label={dateLabel(day, locale)}>
          <h4><time dateTime={day}>{dateLabel(day, locale)}</time>{day === today && <span>{isAm ? "ዛሬ" : "Today"}</span>}</h4>
          {duties.length ? duties.map(row => <details className="plus-calendar-duty" key={row.id}>
            <summary><strong>{row.staff_name}</strong><span>{Date.parse(row.starts_at) < Date.parse(day + 'T00:00:00+03:00') ? (isAm ? 'ይቀጥላል' : 'Continues') : timeLabel(row.starts_at, locale)} – {Date.parse(row.ends_at) > Date.parse(shiftCalendarDay(day, 1) + 'T00:00:00+03:00') ? (isAm ? 'ይቀጥላል' : 'continues') : timeLabel(row.ends_at, locale)}</span><Badge value={translateStatus(row.status, dict)} /></summary>
            <p>{isAm ? "ሽፋን፦" : "Coverage:"} {row.group_name || (isAm ? 'ሁሉም ክፍሎች — መግቢያ ክፍል' : 'All classrooms — front desk')}</p><p>{[row.can_attendance ? (isAm ? 'መገኘት' : 'Attendance') : '', row.can_pickup ? (isAm ? 'የተፈቀደ መውሰድ' : 'Authorized pickup') : ''].filter(Boolean).join(' · ') || (isAm ? 'የስራ ኃላፊነት የለም' : 'No operational responsibilities')}</p>
            <p>{isAm ? "መጀመሪያ፦" : "Starts"} {new Date(row.starts_at).toLocaleString(locale === 'am' ? 'am-ET' : 'en-GB', { timeZone: 'Africa/Addis_Ababa' })}<br />{isAm ? "መጨረሻ፦" : "Ends"} {new Date(row.ends_at).toLocaleString(locale === 'am' ? 'am-ET' : 'en-GB', { timeZone: 'Africa/Addis_Ababa' })}</p>
          </details>) : <p className="plus-calendar-empty">{isAm ? "ኃላፊነት የለም" : "No duties"}</p>}
        </section>;
      })}
    </div>}
  </section>;
}
