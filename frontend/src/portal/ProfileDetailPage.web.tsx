import React, { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { Locale } from "../i18n";
import { portalClient } from "./api";
import { Dataset, Row, dayOf, initials, label, localDay, localTime } from "./model";
import { PageContext, childName, groupName, userName } from "./pages.web";
import { Badge, Button, Icon, Modal, openDataUrlSafe } from "./ui.web";
import "./profile-detail.css";

type ProfileTarget = { kind: "child" | "caregiver" | "parent"; id: number } | null;

export function parseProfileFragment(fragment: string): ProfileTarget {
  const m = /^(child|caregiver|parent)-(\d+)$/.exec(String(fragment || "").trim());
  if (!m) return null;
  const id = Number(m[2]);
  return Number.isSafeInteger(id) && id > 0 ? { kind: m[1] as "child" | "caregiver" | "parent", id } : null;
}

function FormField({ label: fieldLabel, value, wide = false }: { label: string; value?: React.ReactNode; wide?: boolean }) {
  const missing = value === undefined || value === null || value === "";
  return (
    <div className={`pf-field${wide ? " wide" : ""}`}>
      <span className="pf-field-label">{fieldLabel}</span>
      <div className={`pf-field-value${missing ? " is-muted" : ""}`}>{missing ? "—" : value}</div>
    </div>
  );
}

function PortraitHeader({
  eyebrow,
  name,
  photoUrl,
  status,
  subtitle,
  actions,
  onZoomPhoto,
  isAm,
}: {
  eyebrow: string;
  name: string;
  photoUrl?: string | null;
  status?: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  onZoomPhoto?: (src: string, title: string) => void;
  isAm: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const validPhoto = !!photoUrl && !imgFailed;
  return (
    <section className="pf-header-card">
      <div className="pf-portrait-col">
        <div className="pf-portrait-frame">
          {validPhoto ? (
            <img src={photoUrl!} alt={name} onError={() => setImgFailed(true)} />
          ) : (
            <span className="pf-portrait-initials">{initials(name || "?")}</span>
          )}
        </div>
        {validPhoto && onZoomPhoto && (
          <Button variant="quiet small" onClick={() => onZoomPhoto(photoUrl!, name)}>
            <Icon name="eye" size={14} /> {isAm ? "ሙሉ ፎቶ እይ" : "View full photo"}
          </Button>
        )}
      </div>
      <div className="pf-header-main">
        <span className="pf-role-eyebrow">{eyebrow}</span>
        <div className="pf-header-title-row">
          <h2>{name}</h2>
          {status && <Badge value={status} />}
        </div>
        {subtitle && <p className="pf-header-subtitle">{subtitle}</p>}
        {actions && <div className="pf-header-actions">{actions}</div>}
      </div>
    </section>
  );
}

export default function ProfileDetailPage({
  ctx,
  fragment,
  calcAgeDetailed,
}: {
  ctx: PageContext;
  fragment: string;
  calcAgeDetailed: (dob: string, locale?: Locale) => { text: string; badge: string; isAppropriate: boolean };
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { data, go, open, preview, staff } = ctx;
  const target = parseProfileFragment(fragment);
  const [childExtra, setChildExtra] = useState<Row | null>(null);
  const [extraError, setExtraError] = useState("");
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  const baseChild = target?.kind === "child" ? (data.children || []).find((c) => c.id === target.id) : null;

  useEffect(() => {
    setChildExtra(null);
    setExtraError("");
    if (target?.kind !== "child" || preview || staff) return;
    let active = true;
    portalClient
      .get(`/children/${target.id}`)
      .then(({ data: detail }) => {
        if (active && detail) setChildExtra(detail);
      })
      .catch(() => {
        if (active) setExtraError(isAm ? "ተጨማሪ የምዝገባ መረጃን መጫን አልተቻለም።" : "Could not load extended registration details.");
      });
    return () => {
      active = false;
    };
  }, [target?.kind, target?.id, preview, staff, isAm, baseChild?.version, baseChild?.updated_at]);

  const fallbackPage = target?.kind === "caregiver" ? "caregivers" : target?.kind === "parent" ? "biometric" : staff ? "arrivals" : "children";
  const backButton = (
    <div className="pf-topbar">
      <Button
        variant="secondary"
        onClick={() => {
          if (window.history.length > 1) window.history.back();
          else go(fallbackPage);
        }}
      >
        ← {isAm ? "ተመለስ" : "Back"}
      </Button>
      <Button variant="quiet" onClick={() => go(fallbackPage)}>
        {target?.kind === "caregiver"
          ? dict.portal.navItems.caregivers
          : target?.kind === "parent"
            ? dict.portal.navItems.biometric
            : dict.portal.navItems.children}
      </Button>
    </div>
  );

  if (!target) {
    return (
      <div className="pf-page">
        {backButton}
        <section className="pf-section">
          <h3>{isAm ? "መገለጫ አልተመረጠም" : "No profile selected"}</h3>
          <p className="p-desk-muted">{isAm ? "መረጃ ለማየት ከዝርዝሩ ውስጥ ልጅ፣ አስተማሪ ወይም ወላጅ ይምረጡ።" : "Select a child, caregiver, or parent from the directory to view their formal record."}</p>
        </section>
      </div>
    );
  }

  const lightboxModal = lightbox && (
    <Modal title={lightbox.title} onClose={() => setLightbox(null)}>
      <div className="pf-photo-lightbox">
        <img src={lightbox.src} alt={lightbox.title} />
        <Button onClick={() => setLightbox(null)}>{dict.common.done}</Button>
      </div>
    </Modal>
  );

  if (target.kind === "caregiver") {
    const caregiver = (data.users || []).find((u) => u.id === target.id && u.role === "caregiver");
    if (!caregiver) {
      return (
        <div className="pf-page">
          {backButton}
          <section className="pf-section">
            <h3>{isAm ? "የአስተማሪ መገለጫ አልተገኘም" : "Caregiver record not found"}</h3>
          </section>
        </div>
      );
    }
    const ledRooms = (data.groups || []).filter((g) => g.lead_caregiver_id === caregiver.id);
    const assignedChildren = (data.children || []).filter((c) => c.caregiver_id === caregiver.id);
    const staffDuties = (data.duties || []).filter((d) => d.staff_id === caregiver.id && d.status === "active");
    const qualVal = caregiver.qualifications ? String(caregiver.qualifications) : "";
    const qualIsDoc = /^data:/i.test(qualVal) || /^https?:\/\//i.test(qualVal);
    const qualIsPdf = /^data:application\/pdf/i.test(qualVal) || /\.pdf($|\?)/i.test(qualVal);

    return (
      <div className="pf-page">
        {backButton}
        <PortraitHeader
          eyebrow={isAm ? "የሰራተኛ እና አስተማሪ መደበኛ መዝገብ" : "Formal Caregiver / Staff Profile"}
          name={caregiver.name}
          photoUrl={caregiver.photo_url}
          status={caregiver.status}
          subtitle={`${caregiver.title || dict.portal.topbar.caregiverRole}${caregiver.shift ? ` · ${caregiver.shift}` : ""}`}
          isAm={isAm}
          onZoomPhoto={(src, title) => setLightbox({ src, title })}
          actions={
            !staff && (
              <>
                <Button variant="secondary" onClick={() => open("caregiver", caregiver)}>
                  {dict.portal.pages.editProfile}
                </Button>
                <Button variant="secondary" onClick={() => open("assign-caregiver", caregiver)}>
                  {dict.portal.pages.assignStudents}
                </Button>
                <Button variant="quiet" onClick={() => open("user-status", caregiver)}>
                  {caregiver.status === "active" ? dict.portal.pages.deactivate : dict.portal.pages.activate}
                </Button>
              </>
            )
          }
        />

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "1. የግል እና የስራ መረጃ" : "1. Personal & Employment Information"}</h3>
          </div>
          <div className="pf-form-grid">
            <FormField label={isAm ? "ሙሉ ስም" : "Full Name"} value={caregiver.name} />
            <FormField label={dict.auth.emailLabel} value={caregiver.email} />
            <FormField label={dict.portal.pages.phoneCol} value={caregiver.phone} />
            <FormField label={isAm ? "የስራ መደብ / ማዕረግ" : "Job Title / Designation"} value={caregiver.title || dict.portal.topbar.caregiverRole} />
            <FormField label={isAm ? "የስራ ሰዓት / ፈረቃ" : "Working Hours / Shift"} value={caregiver.shift} />
            <FormField label={dict.portal.pages.staffEmergencyCol} value={caregiver.emergency_contact} />
            <FormField label={dict.portal.pages.accountCol} value={label(caregiver.status)} />
            <FormField label={isAm ? "የተመዘገበበት ቀን" : "Account Created"} value={caregiver.created_at ? localDay(caregiver.created_at) : ""} />
            <FormField
              label={isAm ? "የሚመራቸው ክፍሎች" : "Lead Classrooms"}
              value={ledRooms.length ? ledRooms.map((g) => g.name).join(", ") : ""}
            />
          </div>
        </section>

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "2. የትምህርት ማስረጃ እና CV" : "2. Qualifications, CV & Certifications"}</h3>
          </div>
          {qualIsDoc ? (
            <div className="pf-doc-box is-ok">
              <div>
                <strong>{qualIsPdf ? (isAm ? "PDF ሰነድ ተያይዟል" : "Certification / CV PDF On File") : (isAm ? "የማስረጃ ፎቶ ተያይዟል" : "Certification Image On File")}</strong>
              </div>
              <Button
                variant="secondary small"
                onClick={() => openDataUrlSafe(qualVal, `${String(caregiver.name || "caregiver").replace(/\s+/g, "_")}_credentials.${qualIsPdf ? "pdf" : "jpg"}`)}
              >
                {isAm ? "ሰነዱን ክፈት" : "Open Document"}
              </Button>
            </div>
          ) : (
            <div className="pf-form-grid cols-2">
              <FormField wide label={dict.portal.staffQualificationsLabel} value={qualVal} />
            </div>
          )}
        </section>

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? `3. የተመደቡ ልጆች (${assignedChildren.length})` : `3. Assigned Children (${assignedChildren.length})`}</h3>
            {!staff && (
              <Button variant="quiet small" onClick={() => open("assign-caregiver", caregiver)}>
                {dict.portal.pages.assignStudents}
              </Button>
            )}
          </div>
          {assignedChildren.length ? (
            <div className="pf-list-stack">
              {assignedChildren.map((child) => (
                <div key={child.id} className="pf-subrecord">
                  <div className="pf-subrecord-identity">
                    {child.photo_url && <img className="pf-mini-photo" src={child.photo_url} alt={child.full_name} />}
                    <div>
                      <strong>{child.full_name}</strong>
                      <div className="p-desk-muted">
                        {groupName(data, child.group_id)} · {calcAgeDetailed(child.dob, locale).text} · {label(child.enrollment_status)}
                      </div>
                    </div>
                  </div>
                  <Button variant="secondary small" onClick={() => open("child-profile", child)}>
                    {dict.overview.profileBtn}
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-desk-muted">{isAm ? "ለዚህ አስተማሪ የተመደቡ ልጆች የሉም።" : "No children currently assigned to this caregiver."}</p>
          )}
        </section>

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "4. ንቁ የፊት ዴስክ ፈረቃዎች" : "4. Active Front-Desk Duties"}</h3>
          </div>
          {staffDuties.length ? (
            <div className="pf-list-stack">
              {staffDuties.map((d) => (
                <div key={d.id} className="pf-subrecord">
                  <div>
                    <strong>{d.group_id ? groupName(data, d.group_id) : (isAm ? "ሁሉም ክፍሎች" : "All classrooms")}</strong>
                    <div className="p-desk-muted">
                      {localDay(d.starts_at)} · {localTime(d.starts_at)} – {localTime(d.ends_at)}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {d.can_attendance && <Badge value={isAm ? "መገኘት" : "Attendance"} tone="green" />}
                    {d.can_pickup && <Badge value={isAm ? "ልጅ መውሰድ" : "Pickup"} tone="green" />}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-desk-muted">{isAm ? "ንቁ የፊት ዴስክ ፈረቃ አልተመዘገበም።" : "No active front-desk duty shifts recorded."}</p>
          )}
        </section>
        {lightboxModal}
      </div>
    );
  }

  if (target.kind === "parent") {
    const parent = (data.users || []).find((u) => u.id === target.id && u.role === "parent");
    if (!parent) {
      return (
        <div className="pf-page">
          {backButton}
          <section className="pf-section">
            <h3>{isAm ? "የወላጅ መገለጫ አልተገኘም" : "Parent / guardian record not found"}</h3>
          </section>
        </div>
      );
    }
    const links = (data.guardians || []).filter((g) => g.user_id === parent.id);
    const parentVerifications = (data.verifications || []).filter((v) => v.guardian_user_id === parent.id);

    return (
      <div className="pf-page">
        {backButton}
        <PortraitHeader
          eyebrow={isAm ? "የወላጅ እና አሳዳጊ መደበኛ መዝገብ" : "Formal Parent / Guardian Profile"}
          name={parent.name}
          photoUrl={parent.photo_url}
          status={parent.status}
          subtitle={`${parent.email}${parent.phone ? ` · ${parent.phone}` : ""}`}
          isAm={isAm}
          onZoomPhoto={(src, title) => setLightbox({ src, title })}
          actions={
            !staff && (
              <Button variant="secondary" onClick={() => open("user", parent)}>
                {isAm ? "ወላጅ አስተካክል" : "Edit Parent / Guardian"}
              </Button>
            )
          }
        />

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "1. የመለያ እና የመገናኛ መረጃ" : "1. Account & Contact Details"}</h3>
          </div>
          <div className="pf-form-grid">
            <FormField label={isAm ? "ሙሉ ስም" : "Full Name"} value={parent.name} />
            <FormField label={dict.auth.emailLabel} value={parent.email} />
            <FormField label={dict.portal.pages.phoneCol} value={parent.phone} />
            <FormField label={isAm ? "ሚና" : "Account Role"} value={isAm ? "ወላጅ / አሳዳጊ" : "Parent / Guardian"} />
            <FormField label={dict.portal.pages.accountCol} value={label(parent.status)} />
            <FormField label={isAm ? "የተመዘገበበት ቀን" : "Account Created"} value={parent.created_at ? localDay(parent.created_at) : ""} />
          </div>
        </section>

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? `2. የተገናኙ ልጆች እና የአሻራ ፈቃድ (${links.length})` : `2. Linked Children & Biometric Authorization (${links.length})`}</h3>
          </div>
          {links.length ? (
            <div className="pf-list-stack">
              {links.map((g) => {
                const child = (data.children || []).find((c) => c.id === g.child_id);
                return (
                  <div key={g.id} className="pf-subrecord">
                    <div className="pf-subrecord-identity">
                      {child?.photo_url && <img className="pf-mini-photo" src={child.photo_url} alt={child.full_name} />}
                      <div>
                        <strong>{child?.full_name || childName(data, g.child_id)}</strong>
                        <div className="p-desk-muted">
                          {g.relationship} · {child ? groupName(data, child.group_id) : "—"}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <Badge value={g.pickup_authorized ? (isAm ? "ልጅ እንዲወስድ ተፈቅዷል" : "Approved for Pickup") : (isAm ? "ፈቃድ የለውም" : "Not authorized")} tone={g.pickup_authorized ? "green" : "quiet"} />
                      <Badge value={g.enrolled ? dict.portal.pages.enrolledFingerprintBadge : (isAm ? "አሻራ አልተመዘገበም" : "Not enrolled")} tone={g.enrolled ? "green" : "quiet"} />
                      {g.pickup_authorized && !staff && (
                        <Button
                          variant="secondary small"
                          onClick={() =>
                            open("enroll-biometric", {
                              id: g.id,
                              guardian_link_id: g.id,
                              child_id: g.child_id,
                              user_id: g.user_id,
                              guardian_name: parent.name,
                              child_name: child?.full_name || childName(data, g.child_id),
                              enrolled: !!g.enrolled,
                            })
                          }
                        >
                          {g.enrolled ? dict.portal.pages.reEnrollBtn : dict.portal.pages.enrollFingerprintBtn}
                        </Button>
                      )}
                      {child && (
                        <Button variant="quiet small" onClick={() => open("child-profile", child)}>
                          {dict.overview.profileBtn}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="p-desk-muted">{isAm ? "ምንም የተገናኘ ልጅ የለም።" : "No children linked to this guardian account."}</p>
          )}
        </section>

        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "3. የቅርብ ጊዜ የልጅ መውሰድ ማረጋገጫዎች" : "3. Recent Pickup Verification History"}</h3>
          </div>
          {parentVerifications.length ? (
            <div className="pf-list-stack">
              {parentVerifications.map((v) => (
                <div key={v.id} className="pf-subrecord">
                  <div>
                    <strong>{childName(data, v.child_id)}</strong>
                    <div className="p-desk-muted">
                      {label(v.method)} · {localDay(v.verified_at)} · {localTime(v.verified_at)}
                    </div>
                  </div>
                  <Badge value={v.result} />
                </div>
              ))}
            </div>
          ) : (
            <p className="p-desk-muted">{isAm ? "በቅርብ ጊዜ የተመዘገበ የመውሰድ ማረጋገጫ የለም።" : "No recent pickup verification events recorded."}</p>
          )}
        </section>
        {lightboxModal}
      </div>
    );
  }

  // Child Profile
  const child: Row | null = baseChild
    ? {
        ...(childExtra || {}),
        ...baseChild,
        registration_details: childExtra?.registration_details ?? baseChild.registration_details,
      }
    : null;
  if (!child) {
    return (
      <div className="pf-page">
        {backButton}
        <section className="pf-section">
          <h3>{isAm ? "የልጅ መገለጫ አልተገኘም" : "Child profile not found"}</h3>
        </section>
      </div>
    );
  }

  const group = (data.groups || []).find((g) => g.id === child.group_id)?.name || dict.portal.pages.unassigned;
  const caregiverUser = (data.users || []).find((u) => u.id === child.caregiver_id);
  const caregiverDisplay = caregiverUser?.name || userName(data, child.caregiver_id) || dict.portal.pages.unassigned;
  const ageInfo = calcAgeDetailed(child.dob, locale);
  const hasBirthCert = !!child.birth_certificate_url;
  const reg = child.registration_details || null;
  const linkedGuardians = (data.guardians || []).filter((g) => g.child_id === child.id);
  const extraContacts = (data.guardianRequests || []).filter((g) => g.child_id === child.id);
  const emergencyContacts = child.emergency_contacts || [];
  const allergies = (child.care_instructions || []).filter((ci: any) => ci.category === "allergy");
  const dietary = (child.care_instructions || []).filter((ci: any) => ci.category === "dietary");
  const generalInstructions = (child.care_instructions || []).filter((ci: any) => !["allergy", "dietary"].includes(ci.category));

  return (
    <div className="pf-page">
      {backButton}
      <PortraitHeader
        eyebrow={isAm ? "የልጅ መደበኛ ምዝገባ እና እንክብካቤ መዝገብ" : "Formal Child Enrollment & Care Record"}
        name={child.full_name}
        photoUrl={child.photo_url}
        status={child.enrollment_status || "active"}
        subtitle={`${dict.portal.pages.bornPrefix} ${dayOf(child.dob)} · ${ageInfo.text}${child.gender ? ` · ${isAm ? (child.gender === "female" ? "ሴት" : child.gender === "male" ? "ወንድ" : child.gender) : label(child.gender)}` : ""}`}
        isAm={isAm}
        onZoomPhoto={(src, title) => setLightbox({ src, title })}
        actions={
          !staff && (
            <>
              <Button variant="secondary" onClick={() => open("child", child)}>
                {dict.portal.pages.editProfile}
              </Button>
              <Button variant="secondary" onClick={() => open("assign-child-caregiver", child)}>
                {isAm ? "ምደባ ቀይር" : "Change Assignment"}
              </Button>
            </>
          )
        }
      />

      {extraError && <div role="alert" className="p-error">{extraError}</div>}

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "1. የልጁ መሰረታዊ መረጃ እና ምደባ" : "1. Child Identification & Classroom Assignment"}</h3>
        </div>
        <div className="pf-form-grid">
          <FormField label={isAm ? "ሙሉ ስም" : "Full Legal Name"} value={child.full_name} />
          <FormField label={isAm ? "ተመራጭ ስም" : "Preferred Name"} value={reg?.preferred_name} />
          <FormField label={isAm ? "የተወለደበት ቀን እና እድሜ" : "Date of Birth & Age"} value={`${dayOf(child.dob)} (${ageInfo.text})`} />
          <FormField label={isAm ? "ጾታ" : "Gender"} value={child.gender ? (isAm ? (child.gender === "female" ? "ሴት" : child.gender === "male" ? "ወንድ" : child.gender) : label(child.gender)) : ""} />
          <FormField label={dict.portal.pages.enrollmentCol} value={label(child.enrollment_status || "active")} />
          <FormField label={dict.portal.pages.classroomGroupsLabel} value={group} />
          <FormField label={isAm ? "ዋና አስተማሪ" : "Assigned Caregiver"} value={`${caregiverDisplay}${caregiverUser?.title ? ` (${caregiverUser.title})` : ""}`} />
          {!staff && (
            <>
              <FormField label={isAm ? "የምዝገባ ቀን" : "Registration Date"} value={reg?.registration_date} />
              <FormField label={isAm ? "የመጀመሪያ ቀን" : "Planned Start Date"} value={reg?.start_date} />
              <FormField label={isAm ? "የቤት አድራሻ" : "Home Address"} value={reg?.address} wide />
              <FormField label={isAm ? "የወላጆች የጋብቻ ሁኔታ" : "Parental Marital Status"} value={reg?.marital_status} />
              <FormField label={isAm ? "የቢሮ ማስታወሻ" : "Office Intake Note"} value={reg?.office_note} wide />
            </>
          )}
        </div>
        {caregiverUser && (
          <div>
            <Button variant="quiet small" onClick={() => open("caregiver-profile", caregiverUser)}>
              {isAm ? "የአስተማሪውን መገለጫ እይ" : "Open Caregiver Profile"} →
            </Button>
          </div>
        )}
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "2. ሰነዶች እና የምዝገባ ማረጋገጫ" : "2. Documents & Enrollment Compliance"}</h3>
        </div>
        <div className="pf-doc-grid">
          <div className={`pf-doc-box ${hasBirthCert ? "is-ok" : "is-missing"}`}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Icon name="file" size={18} />
              <strong>{hasBirthCert ? (isAm ? "የልደት የምስክር ወረቀት ተያይዟል" : "Birth Certificate Attached") : (isAm ? "የልደት የምስክር ወረቀት የለም" : "No Birth Certificate")}</strong>
            </div>
            {hasBirthCert && (
              <Button variant="secondary small" onClick={() => openDataUrlSafe(child.birth_certificate_url, `${child.full_name || "child"}_birth_certificate`)}>
                {isAm ? "እይ" : "View"}
              </Button>
            )}
          </div>
          <div className={`pf-doc-box ${child.agreement_signed ? "is-ok" : "is-warn"}`}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Icon name="shield" size={18} />
              <strong>{child.agreement_signed ? (isAm ? "ስምምነቱ ተፈርሞ ተቀምጧል" : "Agreement Signed & On File") : (isAm ? "የስምምነት ቅጽ ይቀራል" : "Agreement Form Pending")}</strong>
            </div>
          </div>
          <div className={`pf-doc-box ${child.terms_accepted ? "is-ok" : ""}`}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Icon name="checkCircle" size={18} />
              <strong>{child.terms_accepted ? (isAm ? "የዴይኬር ደንቦች ተቀብለዋል" : "Safety Policies Accepted") : (isAm ? "ደንቦችን መቀበል ይቀራል" : "Policies Pending")}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "3. የተመዘገቡ ወላጆች እና የመውሰድ ፈቃድ" : "3. Registered Parents & Authorized Pickup"}</h3>
          {!staff && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button variant="secondary small" onClick={() => open("guardian", child)}>{isAm ? "የወላጅ አካውንት አገናኝ" : "Link Parent Account"}</Button>
              <Button variant="secondary small" onClick={() => open("guardian-request-create", { id: 0, child_id: child.id })}>{dict.portal.pages.addPickupContactBtn}</Button>
            </div>
          )}
        </div>
        {linkedGuardians.length ? (
          <div className="pf-list-stack">
            {linkedGuardians.map((g) => {
              const parentUser = (data.users || []).find((u) => u.id === g.user_id);
              return (
                <div key={g.id} className="pf-subrecord">
                  <div className="pf-subrecord-identity">
                    {parentUser?.photo_url && (
                      <img
                        className="pf-mini-photo"
                        src={parentUser.photo_url}
                        alt={userName(data, g.user_id)}
                        style={{ cursor: "pointer" }}
                        onClick={() => setLightbox({ src: parentUser.photo_url, title: userName(data, g.user_id) })}
                      />
                    )}
                    <div>
                      <strong>{userName(data, g.user_id)}</strong>
                      <div className="p-desk-muted">
                        {g.relationship} · {parentUser?.phone || (isAm ? "ስልክ አልተመዘገበም" : "No phone")} · {parentUser?.email || "—"}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <Badge value={g.pickup_authorized ? (isAm ? "ልጅ እንዲወስድ ተፈቅዷል" : "Approved for Pickup") : (isAm ? "ፈቃድ የለውም" : "Not authorized")} tone={g.pickup_authorized ? "green" : "quiet"} />
                    {g.pickup_authorized && <Badge value={g.enrolled ? dict.portal.pages.enrolledFingerprintBadge : (isAm ? "አሻራ አልተመዘገበም" : "Not enrolled")} tone={g.enrolled ? "green" : "quiet"} />}
                    {parentUser && (
                      <Button variant="quiet small" onClick={() => open("parent-profile", parentUser)}>
                        {dict.overview.profileBtn}
                      </Button>
                    )}
                    {!staff && parentUser && (
                      <Button variant="quiet small" onClick={() => open("user", parentUser)}>
                        {isAm ? "አስተካክል" : "Edit"}
                      </Button>
                    )}
                    {g.pickup_authorized && !staff && (
                      <Button
                        variant="secondary small"
                        onClick={() =>
                          open("enroll-biometric", {
                            id: g.id,
                            guardian_link_id: g.id,
                            child_id: child.id,
                            user_id: g.user_id,
                            guardian_name: userName(data, g.user_id),
                            child_name: child.full_name,
                            enrolled: !!g.enrolled,
                          })
                        }
                      >
                        {g.enrolled ? dict.portal.pages.reEnrollBtn : dict.portal.pages.enrollFingerprintBtn}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="p-desk-muted">{isAm ? "ምንም የተገናኘ የወላጅ አካውንት የለም።" : "No linked parent accounts."}</p>
        )}

        {!staff && reg?.second_parent?.name && (
          <div style={{ marginTop: 6 }}>
            <h4 style={{ margin: "0 0 10px", fontSize: 13.5, color: "var(--muted)", textTransform: "uppercase" }}>
              {isAm ? "ሁለተኛ ወላጅ / አሳዳጊ (ከምዝገባ ቅጽ)" : "Second Parent / Guardian (Registration Record)"}
            </h4>
            <div className="pf-subrecord">
              <div className="pf-subrecord-identity">
                {reg.second_parent.photo_url && (
                  <img
                    className="pf-mini-photo"
                    src={reg.second_parent.photo_url}
                    alt={reg.second_parent.name}
                    style={{ cursor: "pointer" }}
                    onClick={() => setLightbox({ src: reg.second_parent.photo_url, title: reg.second_parent.name })}
                  />
                )}
                <div className="pf-form-grid" style={{ flex: 1 }}>
                  <FormField label={isAm ? "ሙሉ ስም" : "Full Name"} value={reg.second_parent.name} />
                  <FormField label={isAm ? "ዝምድና" : "Relationship"} value={reg.second_parent.relationship} />
                  <FormField label={dict.portal.pages.phoneCol} value={reg.second_parent.phone} />
                  <FormField label={dict.auth.emailLabel} value={reg.second_parent.email} />
                </div>
              </div>
            </div>
          </div>
        )}

        {extraContacts.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <h4 style={{ margin: "0 0 10px", fontSize: 13.5, color: "var(--muted)", textTransform: "uppercase" }}>
              {isAm ? "ተጨማሪ ልጅ የሚወስዱ ሰዎች" : "Additional Pickup Contacts"}
            </h4>
            <div className="pf-list-stack">
              {extraContacts.map((g) => (
                <div key={`req-${g.id}`} className="pf-subrecord">
                  <div>
                    <strong>{g.name}</strong>
                    <div className="p-desk-muted">{g.relationship} · {g.phone}</div>
                  </div>
                  <Badge value={g.status === "approved" ? dict.common.status.approved : g.status === "pending" ? dict.portal.pages.pendingReviewBadge : dict.common.status.rejected} tone={g.status === "approved" ? "green" : "gold"} />
                </div>
              ))}
            </div>
          </div>
        )}

        {!staff && Array.isArray(reg?.pickup_contacts) && reg.pickup_contacts.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <h4 style={{ margin: "0 0 10px", fontSize: 13.5, color: "var(--muted)", textTransform: "uppercase" }}>
              {isAm ? "በምዝገባ ቅጽ የተጠቀሱ ተቀባዮች (በራሱ ፈቃድ የሌላቸው)" : "Registration Pickup Nominees (Require Approval)"}
            </h4>
            <div className="pf-list-stack">
              {reg.pickup_contacts.map((pc: any, idx: number) => (
                <div key={idx} className="pf-form-grid cols-2">
                  <FormField label={isAm ? "ስም" : "Name"} value={pc.name} />
                  <FormField label={dict.portal.pages.phoneCol} value={pc.phone} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "4. የአደጋ ጊዜ ተጠሪዎች" : "4. Emergency Contacts"}</h3>
          {!staff && (
            <Button variant="quiet small" onClick={() => open("contact", { id: 0, child_id: child.id })}>
              {isAm ? "+ ተጠሪ ጨምር" : "+ Add Contact"}
            </Button>
          )}
        </div>
        {emergencyContacts.length > 0 ? (
          <div className="pf-list-stack">
            {emergencyContacts.map((c: any) => (
              <div key={c.id} className="pf-form-grid">
                <FormField label={isAm ? "የተጠሪ ስም" : "Contact Name"} value={c.name} />
                <FormField label={isAm ? "ዝምድና" : "Relationship"} value={c.relationship} />
                <FormField label={dict.portal.pages.phoneCol} value={c.phone} />
              </div>
            ))}
          </div>
        ) : (
          <p className="p-desk-muted">{isAm ? "ምንም የአደጋ ጊዜ ተጠሪ አልተመዘገበም።" : "No emergency contacts recorded."}</p>
        )}
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "5. አለርጂ እና የእንክብካቤ መመሪያዎች" : "5. Allergies, Dietary & Care Instructions"}</h3>
          {!staff && (
            <Button variant="quiet small" onClick={() => open("instruction", { id: 0, child_id: child.id })}>
              {isAm ? "+ ማስታወሻ ጨምር" : "+ Add Care Note"}
            </Button>
          )}
        </div>
        {allergies.length === 0 && dietary.length === 0 && generalInstructions.length === 0 ? (
          <p style={{ color: "#166534", fontWeight: 600, margin: 0 }}>
            ✓ {isAm ? "ምንም የታወቀ አለርጂ ወይም ልዩ የእንክብካቤ መመሪያ አልተመዘገበም።" : "No known allergies or special care alerts recorded."}
          </p>
        ) : (
          <div className="pf-form-grid cols-2">
            {allergies.map((a: any, i: number) => (
              <FormField key={`a-${a.id ?? i}`} label={`${label(a.category)}`} value={a.instruction_text} wide />
            ))}
            {dietary.map((d: any, i: number) => (
              <FormField key={`d-${d.id ?? i}`} label={`${label(d.category)}`} value={d.instruction_text} wide />
            ))}
            {generalInstructions.map((g: any, i: number) => (
              <FormField key={`g-${g.id ?? i}`} label={`${label(g.category)}`} value={g.instruction_text} wide />
            ))}
          </div>
        )}
      </section>
      {lightboxModal}
    </div>
  );
}
