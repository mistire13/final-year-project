import React from 'react';
import type { Dataset } from './model';
import { useLanguage } from '../context/LanguageContext';
import './journey.css';

export interface SetupStep {
  key: 'center' | 'logo' | 'caregivers' | 'rooms' | 'families' | 'assign' | 'duty';
  title: string;
  hint: string;
  done: boolean;
  available: boolean;
  path: string;
  optional?: boolean;
}

/** Derives center setup progress directly from live daycare records (SRS FR-SUB-08). */
export function getSetupSteps(data: Dataset): SetupStep[] {
  const active = (data.children || []).filter((c) => c.enrollment_status === 'active');
  const activeDuties = (data.duties || []).filter((d) => d.status !== 'revoked' && d.active !== false);
  const hasAttendanceDuty = activeDuties.some((d) => d.can_attendance);
  const hasPickupDuty = activeDuties.some((d) => d.can_pickup);
  const dutiesConfigured = activeDuties.length > 0 && (hasAttendanceDuty || hasPickupDuty);
  const centerConfigured = !!(data.daycare?.contact_phone && data.daycare?.address);
  const logoConfigured = Boolean(data.daycare?.logo_url && String(data.daycare.logo_url).trim());
  const activeCaregivers = (data.users || []).filter((u) => u.role === 'caregiver' && u.status === 'active');
  const caregiversConfigured = activeCaregivers.length > 0;
  const caregiverIds = new Set(activeCaregivers.map((caregiver) => Number(caregiver.id)));
  const classroomsConfigured = (data.groups || []).length > 0
    && (data.groups || []).every((group) => caregiverIds.has(Number(group.lead_caregiver_id)));
  const familiesConfigured = active.length > 0
    && active.every((child) => (data.guardians || []).some((guardian) => guardian.child_id === child.id));
  const assignmentsConfigured = active.length > 0
    && active.every((child) => child.group_id && child.caregiver_id);

  return [
    {
      key: 'center',
      title: 'Confirm your center details',
      hint: 'Add your phone and address.',
      done: centerConfigured,
      available: true,
      path: 'settings',
    },
    {
      key: 'logo',
      title: 'Add your daycare logo',
      hint: 'Optional: upload your logo so it appears on your portal and parent app.',
      done: logoConfigured,
      available: true,
      path: 'settings',
      optional: true,
    },
    {
      key: 'caregivers',
      title: 'Add your caregivers',
      hint: 'Create active staff accounts.',
      done: caregiversConfigured,
      available: true,
      path: 'caregivers',
    },
    {
      key: 'rooms',
      title: 'Create classrooms and assign leads',
      hint: 'Choose an active caregiver for every classroom.',
      done: classroomsConfigured,
      available: caregiversConfigured,
      path: 'groups',
    },
    {
      key: 'families',
      title: 'Enroll children and link their families',
      hint: 'Add each child with a linked guardian.',
      done: familiesConfigured,
      available: classroomsConfigured,
      path: 'children',
    },
    {
      key: 'assign',
      title: 'Assign children to classrooms and caregivers',
      hint: 'Check every active child’s assignment.',
      done: assignmentsConfigured,
      available: familiesConfigured,
      path: 'children',
    },
    {
      key: 'duty',
      title: 'Schedule attendance and pickup duty',
      hint: 'Assign check-in and pickup coverage.',
      done: dutiesConfigured,
      available: assignmentsConfigured,
      path: 'front-desk',
    },
  ];
}

export default function SetupChecklist({ data }: { data: Dataset }) {
  const { dict, locale } = useLanguage();
  const rawSteps = getSetupSteps(data);
  const localizedByKey = {
    center: { title: dict.setupChecklist.steps.centerTitle, hint: dict.setupChecklist.steps.centerHint },
    logo: { title: dict.setupChecklist.steps.logoTitle, hint: dict.setupChecklist.steps.logoHint },
    caregivers: { title: dict.setupChecklist.steps.caregiversTitle, hint: dict.setupChecklist.steps.caregiversHint },
    rooms: { title: dict.setupChecklist.steps.roomsTitle, hint: dict.setupChecklist.steps.roomsHint },
    families: { title: dict.setupChecklist.steps.familiesTitle, hint: dict.setupChecklist.steps.familiesHint },
    assign: { title: dict.setupChecklist.steps.assignTitle, hint: dict.setupChecklist.steps.assignHint },
    duty: { title: dict.setupChecklist.steps.dutyTitle, hint: dict.setupChecklist.steps.dutyHint },
  } as const;
  const steps = rawSteps.map((s) => ({ ...s, ...localizedByKey[s.key] }));
  const requiredSteps = steps.filter((s) => !s.optional);
  const requiredDone = requiredSteps.filter((s) => s.done).length;
  const count = steps.filter((s) => s.done).length;
  const logoUrl = data.daycare?.logo_url ? String(data.daycare.logo_url).trim() : '';
  // Hide the onboarding checklist automatically once all required center setup milestones are satisfied.
  if (requiredDone === requiredSteps.length) return null;

  return (
    <section className="journey j-panel" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <h2>{dict.setupChecklist.title}</h2>
        <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--muted)' }}>{count} {dict.setupChecklist.ofText} {steps.length} {dict.setupChecklist.completeLabel}</span>
      </div>
      <progress
        aria-label={dict.setupChecklist.title}
        value={count}
        max={steps.length}
        style={{ width: '100%', height: 8, accentColor: '#417b61', borderRadius: 4 }}
      />
      <ol className="j-checklist" style={{ marginTop: 14 }}>
        {steps.map((s) => {
          const content = (
            <>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {s.key === 'logo' && logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={s.title}
                    style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover', border: '1px solid #d5dbe2', flexShrink: 0 }}
                  />
                ) : null}
                <span>
                  <strong>{s.title}</strong>
                  <small>{s.hint}</small>
                </span>
              </span>
              <span className="j-checklist-action">
                {s.done ? dict.setupChecklist.completeLabel : s.available ? dict.setupChecklist.continueLabel : dict.setupChecklist.nextLabel}
              </span>
            </>
          );
          return (
            <li key={s.path + s.title}>
              {s.done || s.available ? (
                <a href={'/admin/' + s.path} className={s.done ? 'is-complete' : undefined}>{content}</a>
              ) : (
                <div className="j-checklist-row is-locked" aria-disabled="true">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <a href="/admin/attendance" style={{ fontWeight: 600, color: 'var(--navy)', fontSize: 13 }}>
          {locale === 'am' ? 'የዛሬውን መገኘትና መውጫ ይክፈቱ →' : 'Open today’s attendance and pickups →'}
        </a>
      </div>
    </section>
  );
}
