import React, { useState } from "react";
import CommunicationWorkspace from './CommunicationWorkspace.web';
import { paymentProvenanceLabel } from '../types/daycarePayments';
import {
  Dataset,
  Row,
  addDays,
  allowedAttendance,
  allowedPickup,
  attendanceStatus,
  dayOf,
  dutyState,
  localDay,
  localTime,
  metrics,
  money,
  label,
  today,
} from "./model";
import { Badge, Button, Card, Empty, Icon, Person, Table, openDataUrlSafe } from "./ui.web";
import { AttendanceChart, CenterOverviewChart } from "./PortalCharts.web";
import { formatTargetEntity, formatAuditDetails } from "./auditUtils";
import { subscriptionDisplayState } from "./subscriptions";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { getActiveLocale, getDictionary, interpolate } from "../i18n";
export type PageContext = {
  data: Dataset;
  date: string;
  query: string;
  staff: boolean;
  actor: Row;
  preview: boolean;
  go: (page: string, fragment?: string) => void;
  open: (kind: string, row?: Row) => void;
  onMessagesSync?: (messages: Row[]) => void;
  advanceOrderStatus?: (row: Row, targetStatus: "confirmed" | "ready_for_pickup" | "collected") => Promise<void>;
};
const find = (rows: Row[], id: number, key = "name") =>
  rows.find((r) => r.id === id)?.[key] || getDictionary(getActiveLocale()).portal.pages.unassigned;
export const userName = (data: Dataset, id: number) => find(data.users, id);
export const childName = (data: Dataset, id: number) =>
  find(data.children, id, "full_name");
export const groupName = (data: Dataset, id: number) => find(data.groups, id);
const search = (rows: Row[], query: string) =>
  rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(query.trim().toLowerCase()),
  );
function Stat({
  title,
  value,
  note,
  icon,
  tint,
  ink,
}: {
  title: string;
  value: React.ReactNode;
  note: string;
  icon: string;
  tint: string;
  ink?: string;
}) {
  return (
    <Card className="p-stat">
      <div
        style={{ position: "absolute", inset: 0, background: tint, zIndex: 0 }}
      />
      <div style={{ position: "relative" }}>
        <label>{title}</label>
        <span className="p-stat-icon" style={{ color: ink }}>
          <Icon name={icon} />
        </span>
      </div>
      <b style={{ position: "relative" }}>{value}</b>
      <small style={{ position: "relative" }}>{note}</small>
    </Card>
  );
}

const CARE_ALERT_CATEGORIES = ["allergy", "dietary", "medical_note"];

function CareAlertsCell({
  instructions,
  emptyLabel,
}: {
  instructions?: any[];
  emptyLabel?: string;
}) {
  const { dict } = useLanguage();
  const items = (instructions || []).filter((c: any) =>
    CARE_ALERT_CATEGORIES.includes(c.category),
  );
  if (!items.length) {
    return <span className="p-care-none">{emptyLabel ?? dict.portal.pages.noCareAlertsRecorded}</span>;
  }
  return (
    <div className="p-care-list">
      {items.map((a: any, i: number) => {
        const kindClass =
          a.category === "allergy"
            ? "is-allergy"
            : a.category === "dietary"
              ? "is-dietary"
              : "is-medical";
        return (
          <div key={a.id ?? i} className={`p-care-item ${kindClass}`}>
            <span className="p-care-item-kind">{label(a.category)}:</span>
            <span>{a.instruction_text}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Overview(ctx: PageContext) {
  const { dict, locale } = useLanguage();
  const { data, date, go, open, staff, actor } = ctx;
  const [overviewDays, setOverviewDays] = useState(7);
  const m = metrics(data, date);
  const reportRate = m.total ? Math.round((m.submitted / m.total) * 100) : 0;
  const rev = data.revenue_summary;
  const isAm = locale === "am";
  const showShopRevenue = Boolean(data.daycare?.features?.shop || data.daycare?.has_shop_orders || (rev?.shop_collected_etb ?? 0) > 0);
  return (
    <>
      <div className="p-grid stats">
        <Stat
          title={dict.overview.enrolledChildren}
          value={m.total}
          note={`${data.groups.length} ${dict.overview.classrooms}`}
          icon="child"
          tint="#eff3e8"
        />
        <Stat
          title={dict.overview.atDaycare}
          value={m.present}
          note={`${m.absent} ${dict.overview.absent} · ${m.pending} ${dict.overview.notMarked}`}
          icon="heart"
          tint="#f9eedb"
          ink="#ac8c4a"
        />
        <Stat
          title={dict.overview.reportsSubmitted}
          value={
            <>
              {m.submitted}
              <span style={{ fontSize: 16, color: "#a0a1a4" }}>
                {" "}
                / {m.total}
              </span>
            </>
          }
          note={`${reportRate}% ${dict.overview.ofActiveChildren}`}
          icon="file"
          tint="#efeef7"
          ink="#9c91ba"
        />
        <Stat
          title={dict.overview.recordedPickups}
          value={m.collected}
          note={dict.overview.recordedCheckoutsNote}
          icon="shield"
          tint="#eaf2f4"
          ink="#7e9fab"
        />
      </div>
      {!staff && rev && (
        <div
          className="p-grid"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => go("finances")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                go("finances");
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <Stat
              title={isAm ? "ጠቅላላ የተሰበሰበ ገቢ" : "Total Revenue Collected"}
              value={money(rev.total_collected_etb)}
              note={
                isAm
                  ? `በዚህ ወር፦ ${money(rev.this_month_etb)}`
                  : `This month: ${money(rev.this_month_etb)}`
              }
              icon="award"
              tint="#eaf6ef"
              ink="#2d7a58"
            />
          </div>
          <div
            role="button"
            tabIndex={0}
            onClick={() => go("finances")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                go("finances");
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <Stat
              title={isAm ? "የልጆች ክብካቤ ክፍያ" : "Care Fee Collections"}
              value={money(rev.care_collected_etb)}
              note={
                isAm
                  ? `ቀሪ ያልተከፈለ፦ ${money(rev.care_outstanding_etb)}`
                  : `Outstanding: ${money(rev.care_outstanding_etb)}`
              }
              icon="file"
              tint="#f5f8fc"
              ink="#355f8c"
            />
          </div>
          {showShopRevenue && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => go("orders")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  go("orders");
                }
              }}
              style={{ cursor: "pointer" }}
            >
              <Stat
                title={isAm ? "የሱቅ የተጣራ ሽያጭ" : "Net Shop Revenue"}
                value={money(rev.shop_collected_etb)}
                note={
                  isAm
                    ? `በዚህ ወር፦ ${money(rev.shop_month_etb)}`
                    : `This month: ${money(rev.shop_month_etb)}`
                }
                icon="store"
                tint="#faf0df"
                ink="#b45309"
              />
            </div>
          )}
        </div>
      )}
      <div className="p-overview-chart">
        <Card>
          <CenterOverviewChart
            data={data}
            date={date}
            days={overviewDays}
            onDaysChange={setOverviewDays}
            go={go}
          />
        </Card>
      </div>
      <div className="p-grid main">
        <Card>
          <div className="p-card-head">
            <div>
              <h2>{dict.overview.todayAtGlance}</h2>
            </div>
            <Button variant="quiet" onClick={() => go("attendance")}>
              {dict.overview.allAttendance} <Icon name="arrow" size={15} />
            </Button>
          </div>
          <Table
            pageSize={6}
            rows={m.rows.map(({ child, status }) => {
              const guardian = data.guardians.find((g) => g.child_id === child.id);
              const parentUser = guardian ? data.users.find((u) => u.id === guardian.user_id) : null;
              const parentName = child.parent_name || parentUser?.name;
              const parentEmail = child.parent_email || parentUser?.email;
              const parentRel = child.parent_relationship || guardian?.relationship || "Parent";
              const verification = data.verifications.find((v) => v.child_id === child.id && (status?.event_type === "checkout"));
              const collectedBy = verification ? verification.guardian_name || userName(data, verification.guardian_user_id) : parentName;
              return {
                ...child,
                parentName,
                parentEmail,
                parentRel,
                collectedBy,
                event_type: status?.event_type || "not_marked",
                event_time: status?.event_time,
              };
            })}
              columns={[
              {
                key: "full_name",
                title: dict.overview.childColTitle,
                render: (r) => (
                  <Person
                    name={r.full_name}
                    sub={groupName(data, r.group_id)}
                  />
                ),
              },
              {
                key: "parentName",
                title: dict.overview.parentGuardianCol,
                render: (r) => r.parentName ? (
                  <div>
                    <strong style={{ fontSize: "13px" }}>{r.parentName}</strong>{" "}
                    <span style={{ fontSize: "11px", color: "#6B7280" }}>({r.parentRel})</span>
                    {r.parentEmail && <div style={{ fontSize: "11px", color: "#6B7280" }}>{r.parentEmail}</div>}
                  </div>
                ) : <span style={{ color: "#9CA3AF" }}>—</span>,
              },
              {
                key: "event_type",
                title: dict.overview.statusCol,
                render: (r) => {
                  if (r.event_type === "checkin") return <Badge value={dict.overview.atDaycareStatus} tone="green" />;
                  if (r.event_type === "checkout") return <Badge value={r.collectedBy ? `✓ ${dict.desk.pickedUp} ${r.collectedBy}` : `✓ ${dict.overview.checkoutBtn}`} tone="blue" />;
                  if (r.event_type === "absent") return <Badge value={dict.overview.absentStatus} tone="gold" />;
                  return <Badge value={dict.overview.notMarkedStatus} tone="quiet" />;
                },
              },
              {
                key: "event_time",
                title: dict.overview.timeCol,
                render: (r) => r.event_time ? localTime(r.event_time) : "—",
              },
              {
                key: "actions",
                title: dict.overview.frontDeskActionCol,
                render: (r) => (
                  <div className="p-row-actions">
                    {r.event_type === "not_marked" ? (
                      (allowedAttendance(data.duties, actor, r)) ? (
                        <Button variant="secondary small" onClick={() => open("checkin", r)}>{dict.overview.checkIn}</Button>
                      ) : null
                    ) : r.event_type === "checkin" ? (
                      (allowedPickup(data.duties, actor, r)) ? (
                        <Button variant="secondary small" onClick={() => open("pickup", r)}>{dict.overview.verifyCheckout}</Button>
                      ) : null
                    ) : (
                      <Button variant="quiet" onClick={() => open("child-profile", r)}>{dict.overview.profileBtn}</Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </Card>
        <Card>
          <div className="p-card-head">
            <div>
              <h2>{dict.overview.ourGroups}</h2>
              <p>{dict.overview.reportCompletion}</p>
            </div>
            <Button variant="quiet" onClick={() => go("groups")}>
              {dict.overview.viewAll}
            </Button>
          </div>
          {data.groups.map((g) => {
            const s = metrics(data, date, String(g.id));
            return (
              <div key={g.id} className="p-group-row">
                <div>
                  <strong>{g.name}</strong>
                  <small>
                    {s.submitted}/{s.total} {dict.overview.reportsSubmittedCol}
                  </small>
                </div>
                <div className="p-progress">
                  <span
                    style={{
                      width: `${s.total ? (s.submitted / s.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
          <div className="p-notice" style={{ marginTop: 26, marginBottom: 0 }}>
            {dict.overview.everyUpdateNote}
          </div>
        </Card>
      </div>

      <Card className="p-families-card">
        <div className="p-card-head">
          <div>
            <h2>{dict.overview.familiesAndChildren}</h2>
            <p>{dict.overview.familiesDesc}</p>
          </div>
          <Button variant="quiet" onClick={() => go("children")}>
            {dict.overview.viewFullRegistry} <Icon name="arrow" size={15} />
          </Button>
        </div>
        <Table
          pageSize={6}
          rows={data.children.map((c) => {
            const guardian = data.guardians.find((g) => g.child_id === c.id);
            const parentUser = guardian ? data.users.find((u) => u.id === guardian.user_id) : null;
            const parentName = c.parent_name || parentUser?.name || dict.portal.pages.unlinked;
            const parentEmail = c.parent_email || parentUser?.email || "—";
            const relationship = c.parent_relationship || guardian?.relationship || dict.common.relationships.parent;
            const allergies = (c.care_instructions || []).filter((ci: any) => ["allergy", "dietary", "medical_note"].includes(ci.category));
            const allergyText = allergies.length > 0
              ? allergies.map((a: any) => `${label(a.category)}: ${a.instruction_text}`).join(", ")
              : dict.overview.noCareAlertsRecorded;
            const att = m.rows.find((mr) => mr.child.id === c.id);
            const event_type = att?.status?.event_type || "not_marked";
            const event_time = att?.status?.event_time;
            const verification = data.verifications.find((v) => v.child_id === c.id && event_type === "checkout");
            const collectedBy = verification ? verification.guardian_name || userName(data, verification.guardian_user_id) : parentName;
            return {
              ...c,
              parentDisplay: `${parentName} (${relationship})`,
              parentEmail,
              allergyText,
              hasAllergies: allergies.length > 0,
              event_type,
              event_time,
              collectedBy,
            };
          })}
          columns={[
            {
              key: "full_name",
              title: dict.overview.childNameCol,
              render: (r) => (
                <Person
                  name={r.full_name}
                  sub={`${dict.portal.pages.dobPrefix} ${dayOf(r.dob)} · ${groupName(data, r.group_id)}`}
                />
              ),
            },
            {
              key: "parentDisplay",
              title: dict.overview.parentGuardianCol,
              render: (r) => (
                <div>
                  <strong style={{ fontSize: "13px" }}>{r.parentDisplay}</strong>
                  <div style={{ fontSize: "11px", color: "#6B7280" }}>{r.parentEmail}</div>
                </div>
              ),
            },
            {
              key: "allergyText",
              title: dict.overview.allergyDietaryCol,
              render: (r) => (
                <CareAlertsCell
                  instructions={r.care_instructions}
                  emptyLabel={dict.overview.noCareAlerts}
                />
              ),
            },
            {
              key: "event_type",
              title: dict.overview.todayAttendanceCol,
              render: (r) => {
                if (r.event_type === "checkin") return <Badge value={dict.overview.atDaycareStatus} tone="green" />;
                if (r.event_type === "checkout") return <Badge value={r.collectedBy ? `✓ ${dict.desk.pickedUp} ${r.collectedBy}` : `✓ ${dict.overview.checkoutBtn}`} tone="blue" />;
                if (r.event_type === "absent") return <Badge value={dict.overview.absentStatus} tone="gold" />;
                return <Badge value={dict.overview.notMarkedStatus} tone="quiet" />;
              },
            },
            {
              key: "actions",
              title: dict.overview.actionsCol,
              render: (r) => (
                <div className="p-row-actions">
                  {r.event_type === "not_marked" ? (
                    (allowedAttendance(data.duties, actor, r)) ? (
                      <Button variant="secondary small" onClick={() => open("checkin", r)}>{dict.overview.checkIn}</Button>
                    ) : null
                  ) : r.event_type === "checkin" ? (
                    (allowedPickup(data.duties, actor, r)) ? (
                      <Button variant="secondary small" onClick={() => open("pickup", r)}>{dict.overview.checkoutBtn}</Button>
                    ) : null
                  ) : null}
                  <Button variant="quiet" onClick={() => open("child-profile", r)}>
                    {dict.overview.profileBtn}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <div className="p-grid main">
        <Card>
          <div className="p-card-head">
            <div>
              <h2>{dict.overview.frontDeskCoverage}</h2>
            </div>
            <Button variant="quiet" onClick={() => go("front-desk")}>
              {dict.overview.manageDuties} <Icon name="arrow" size={15} />
            </Button>
          </div>
          {data.duties.filter((d) => localDay(d.starts_at) === date).length ? (
            data.duties
              .filter((d) => localDay(d.starts_at) === date)
              .map((d) => (
                <div className="p-attention" key={d.id}>
                  <Person
                    name={userName(data, d.staff_id)}
                    sub={`${localTime(d.starts_at)} – ${localTime(d.ends_at)}`}
                  />
                  <div style={{ flex: 1 }} />
                  <Badge value={dutyState(d)} />
                </div>
              ))
          ) : (
            <Empty
              title={dict.overview.noDeskCoverage}
              text={dict.overview.assignCaregiverDay}
            />
          )}
        </Card>
        <Card>
          <div className="p-card-head">
            <h2>{dict.overview.comingUp}</h2>
            <Button variant="quiet" onClick={() => go("events")}>
              {dict.overview.calendarBtn}
            </Button>
          </div>
          {data.events
            .filter((e) => !e.cancelled && dayOf(e.event_date) >= date)
            .slice(0, 2)
            .map((e) => (
              <div className="p-event" key={e.id}>
                <div className="p-date-tile">
                  {new Date(e.event_date).toLocaleDateString(locale === "am" ? "am-ET" : "en", {
                    month: "short",
                  })}
                  <b>{Number(dayOf(e.event_date).slice(-2))}</b>
                </div>
                <div>
                  <h3>{e.title}</h3>
                  <p>
                    {label(e.event_type)} ·{" "}
                    {e.event_time?.slice(0, 5) || dict.overview.allDay}
                  </p>
                </div>
              </div>
            ))}
        </Card>
      </div>
    </>
  );
}
export function Analytics({ data, date }: PageContext) {
  const { dict } = useLanguage();
  const [days, setDays] = useState(7);
  const [group, setGroup] = useState("");
  const m = metrics(data, date, group);
  const dates = Array.from({ length: days }, (_, i) => addDays(date, -i));
  const childIds = new Set(m.rows.map((r) => r.child.id));
  const sample = dates.map((d) => metrics(data, d, group));
  const attendanceDays = sample.reduce(
    (n, s) => n + s.present + s.collected,
    0,
  );
  const paid = data.orders.filter(
    (o) =>
      o.payment_status === "paid" && o.order_status !== 'cancelled' && o.payment_method !== 'demo' && dates.includes(localDay(o.created_at)),
  );
  const submitted = data.reports.filter(
    (r) => childIds.has(r.child_id) && dates.includes(dayOf(r.report_date)),
  ).length;
  return (
    <>
      <div className="p-filters">
        <div className="p-tabs" style={{ margin: 0 }}>
          {[7, 14, 30].map((n) => (
            <button
              key={n}
              className={days === n ? "active" : ""}
              aria-pressed={days === n}
              onClick={() => setDays(n)}
            >
              {interpolate(dict.overview.lastNDays, { n })}
            </button>
          ))}
        </div>
        <select
          aria-label={dict.overview.allGroupsOption}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">{dict.overview.allGroupsOption}</option>
          {data.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <div className="p-grid stats">
        <Stat
          title={dict.overview.childAttendDays}
          value={attendanceDays}
          note={interpolate(dict.overview.nCalDaysNote, { n: days })}
          icon="calendar"
          tint="#eff3e8"
        />
        <Stat
          title={dict.overview.reportsRecorded}
          value={submitted}
          note={dict.overview.withinGroupRange}
          icon="file"
          tint="#efedf6"
        />
        {data.daycare?.features?.shop || data.orders.length > 0 ? (
          <Stat
            title={dict.overview.paidOrderValue}
            value={money(paid.reduce((n, o) => n + Number(o.total), 0))}
            note={dict.overview.centerWideNote}
            icon="store"
            tint="#faf0df"
          />
        ) : (
          <Stat
            title={dict.overview.activeClassrooms}
            value={data.groups.length}
            note={`${m.total} ${m.total === 1 ? dict.overview.activeChild : dict.overview.activeChildren} · ${data.daycare?.package_name || dict.portal.pages.standardPlan}`}
            icon="child"
            tint="#faf0df"
          />
        )}
        <Stat
          title={dict.overview.parentUpdatesPending}
          value={
            data.health.filter(
              (h) =>
                !h.parent_notified &&
                childIds.has(h.child_id) &&
                dates.includes(localDay(h.recorded_at)),
            ).length
          }
          note={dict.overview.healthRecordsRange}
          icon="heart"
          tint="#f8eae7"
        />
      </div>
      <div className="p-grid main">
        <Card>
          <div className="p-card-head">
            <div>
              <h2>{dict.overview.attendanceTrend}</h2>
              <p>
                {addDays(date, 1 - days)} {dict.overview.throughDate} {date}
              </p>
            </div>
            <span className="p-header-meta">
              {m.total} {m.total === 1 ? dict.overview.activeChild : dict.overview.activeChildren}
            </span>
          </div>
          <AttendanceChart data={data} date={date} days={days} group={group} />
          <p className="p-kpi-note">
            {dict.overview.enrollmentNote}
          </p>
        </Card>
        <Card>
          <h2>{dict.overview.selectedDayAttendance}</h2>
          {[
            { n: m.present, l: dict.overview.atDaycareStatus, c: "#8eae92" },
            { n: m.collected, l: dict.overview.collected, c: "#b6c9d2" },
            { n: m.absent, l: dict.overview.absentStatus, c: "#e5b49e" },
            { n: m.pending, l: dict.overview.notMarkedStatus, c: "#e7d29d" },
          ].map((s) => (
            <div className="p-group-row" key={s.l}>
              <div>
                <strong>{s.l}</strong>
                <small>{s.n} {dict.overview.children}</small>
              </div>
              <div className="p-progress">
                <span
                  style={{
                    background: s.c,
                    width: `${m.total ? (s.n / m.total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </Card>
      </div>
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.overview.caregiverReporting}</h2>
            <p>{dict.overview.selectedDayCompletion}</p>
          </div>
        </div>
        <Table
          rows={data.users
            .filter((u) => u.role === "caregiver")
            .map((u) => {
              const kids = m.rows
                .filter((r) => r.child.caregiver_id === u.id)
                .map((r) => r.child.id);
              const count = kids.filter((id) =>
                data.reports.some(
                  (r) => r.child_id === id && dayOf(r.report_date) === date,
                ),
              ).length;
              return {
                ...u,
                assigned: kids.length,
                submitted: count,
                missing: kids.length - count,
              };
            })}
          columns={[
            {
              key: "name",
              title: dict.overview.caregiverCol,
              render: (r) => <Person name={r.name} />,
            },
            { key: "assigned", title: dict.overview.assignedChildrenCol },
            { key: "submitted", title: dict.overview.reportsSubmittedCol },
            {
              key: "missing",
              title: dict.overview.remainingCol,
              render: (r) => (
                <span className={r.missing ? "p-text-warn" : "p-text-ok"}>
                  {r.missing === 0 ? dict.overview.complete : `${r.missing} ${dict.overview.remainingSuffix}`}
                </span>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
export function Caregivers(ctx: PageContext) {
  const { dict } = useLanguage();
  const { data, query, open } = ctx;
  const [status, setStatus] = useState("");
  const caregivers = data.users.filter((u) => u.role === "caregiver");
  const rows = search(
    caregivers.filter((u) => !status || u.status === status),
    query,
  );
  return (
    <Card>
      <div className="p-card-head">
        <div>
          <h2>{dict.portal.nav.staff}</h2>
          <p>
            {rows.length} · {dict.portal.topbar.caregiverRole}
          </p>
        </div>
        <Button icon="plus" onClick={() => open("caregiver", { id: 0, role: "caregiver" })}>
          + {dict.portal.topbar.caregiverRole}
        </Button>
      </div>
      <div className="p-filters">
        <select
          aria-label={dict.portal.pages.caregiverStatusAria}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{dict.common.all}</option>
          <option value="active">{dict.common.status.active}</option>
          <option value="inactive">{dict.common.status.inactive}</option>
        </select>
      </div>
      <Table
        rows={rows}
        columns={[
          {
            key: "name",
            title: dict.portal.topbar.caregiverRole,
            render: (r) => (
              <Person
                name={r.name}
                photo={r.photo_url}
                sub={r.email + (r.phone ? " · " + r.phone : "")}
              />
            ),
          },
          {
            key: "title",
            title: dict.portal.pages.roleShiftCol,
            render: (r) => (
              <div>
                <strong style={{ fontSize: "13px", color: "var(--navy)" }}>{r.title || dict.portal.topbar.caregiverRole}</strong>
              </div>
            ),
          },
          {
            key: "qualifications",
            title: dict.portal.staffQualificationsLabel,
            render: (r) => {
              if (!r.qualifications) return <span style={{ color: "#9CA3AF" }}>—</span>;
              const val = String(r.qualifications);
              const isDoc = /^data:/i.test(val) || /^https?:\/\//i.test(val);
              if (isDoc) {
                const isPdf = /^data:application\/pdf/i.test(val) || /\.pdf($|\?)/i.test(val);
                return (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Badge value={isPdf ? "PDF" : dict.common.done} tone="green" />
                    <Button
                      variant="quiet small"
                      onClick={() =>
                        openDataUrlSafe(
                          val,
                          `${String(r.name || "caregiver").replace(/\s+/g, "_")}_credentials.${isPdf ? "pdf" : "jpg"}`,
                        )
                      }
                    >
                      {dict.common.viewAll}
                    </Button>
                  </div>
                );
              }
              return (
                <div style={{ fontSize: "12px", color: "#374151", maxWidth: 240, lineHeight: "1.3" }}>
                  {val}
                </div>
              );
            },
          },
          {
            key: "linked",
            title: dict.portal.pages.assignedChildrenCol,
            render: (r) => {
              const assigned = data.children.filter((c) => c.caregiver_id === r.id && c.enrollment_status === "active");
              const count = assigned.length;
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span
                    style={{
                      fontSize: "13.5px",
                      fontWeight: count > 0 ? 600 : 400,
                      color: count > 0 ? "var(--navy)" : "var(--muted)",
                    }}
                  >
                    {count > 0
                      ? interpolate(count === 1 ? dict.portal.pages.nChildOrChildren : dict.portal.pages.nChildren, { n: count })
                      : dict.portal.pages.noneAssigned}
                  </span>
                  <Button variant="quiet small" onClick={() => open("assign-caregiver", r)}>
                    {dict.portal.pages.assignBtn}
                  </Button>
                </div>
              );
            },
          },
          {
            key: "emergency_contact",
            title: dict.portal.pages.staffEmergencyCol,
            render: (r) =>
              r.emergency_contact ? (
                <span style={{ fontSize: "12px", color: "#4B5563", display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Icon name="phone" size={12} /> {r.emergency_contact}
                </span>
              ) : (
                <span style={{ color: "#9CA3AF" }}>—</span>
              ),
          },
          {
            key: "status",
            title: dict.portal.pages.accountCol,
            render: (r) => <Badge value={r.status} />,
          },
          {
            key: "actions",
            title: dict.portal.pages.actionsCol,
            render: (r) => (
              <div className="p-row-actions">
                <Button variant="quiet" onClick={() => open("caregiver-profile", r)}>
                  {dict.overview.profileBtn}
                </Button>
                <Button variant="secondary small" onClick={() => open("assign-caregiver", r)}>
                  {dict.portal.pages.assignStudents}
                </Button>
                <Button variant="quiet" onClick={() => open("caregiver", r)}>
                  {dict.portal.pages.editProfile}
                </Button>
                <Button variant="quiet" onClick={() => open("user-status", r)}>
                  {r.status === "active" ? dict.portal.pages.deactivate : dict.portal.pages.activate}
                </Button>
              </div>
            ),
          },
        ]}
      />
    </Card>
  );
}
export const Registry = Caregivers;

export function Children(ctx: PageContext & { initialGroup?: string }) {
  const { dict } = useLanguage();
  const { data, query, open, go } = ctx;
  const [requestedGroup, setGroup] = useState(ctx.initialGroup || "");
  const group = data.groups.some((entry) => String(entry.id) === requestedGroup) ? requestedGroup : "";
  const [status, setStatus] = useState("");
  const pendingRequests = (data.guardianRequests || []).filter((g) => g.status === "pending");
  const activeCaregiverIds = new Set(data.users.filter((user) => user.role === "caregiver" && user.status === "active").map((user) => Number(user.id)));
  const hasConfiguredClassroom = data.groups.some((classroom) => activeCaregiverIds.has(Number(classroom.lead_caregiver_id)));
  return (
    <>
      {pendingRequests.length > 0 && (
        <Card className="p-guardian-requests">
          <div className="p-card-head">
            <div>
              <h2 style={{ fontSize: 16 }}>{interpolate(dict.portal.pages.pendingPickupRequestsCount, { n: pendingRequests.length })}</h2>
              <p>{dict.portal.pages.verifyPickupContactDesc}</p>
            </div>
          </div>
          <Table
            pageSize={5}
            rows={pendingRequests}
            columns={[
              {
                key: "child",
                title: dict.overview.childColTitle,
                render: (r) => <Person name={childName(data, r.child_id)} sub={`${dict.portal.pages.childIdPrefix} ${r.child_id}`} />,
              },
              {
                key: "name",
                title: dict.portal.pages.requestedContactCol,
                render: (r) => <Person name={r.name} sub={`${r.relationship} · ${r.phone}`} />,
              },
              {
                key: "status",
                title: dict.portal.pages.reviewStatusCol,
                render: () => <Badge value={dict.portal.pages.pendingReviewBadge} tone="gold" />,
              },
            ]}
          />
        </Card>
      )}
      <Card>
        <div className="p-card-head">
        <div>
          <h2>{dict.portal.pages.childrenFamiliesTitle}</h2>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {!activeCaregiverIds.size ? (
            <Button icon="people" onClick={() => go("caregivers")}>{dict.portal.pages.addCaregiverFirstBtn}</Button>
          ) : !hasConfiguredClassroom ? (
            <Button icon="leaf" onClick={() => go("groups")}>{dict.portal.pages.createClassroomFirstBtn}</Button>
          ) : (
            <>
              <Button icon="plus" onClick={() => open("family")}>{dict.portal.pages.enrollFamilyBtn}</Button>
              <Button variant="secondary" onClick={() => open("child")}>{dict.portal.pages.addSiblingChildBtn}</Button>
            </>
          )}
        </div>
      </div>
      <div className="p-filters">
        <select
          aria-label={dict.portal.pages.childGroupAria}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">{dict.overview.allGroupsOption}</option>
          {data.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select
          aria-label={dict.portal.pages.enrollmentStatusAria}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{dict.portal.pages.allEnrollmentOption}</option>
          {["active", "waitlist", "inactive"].map((s) => (
            <option key={s} value={s}>{label(s)}</option>
          ))}
        </select>
      </div>
      <Table
        rows={search(
          data.children.filter(
            (c) =>
              (!group || String(c.group_id) === group) &&
              (!status || c.enrollment_status === status),
          ),
          query,
        )}
        columns={[
          {
            key: "full_name",
            title: dict.overview.childColTitle,
            render: (r) => (
              <Person name={r.full_name} sub={`${dict.portal.pages.bornPrefix} ${dayOf(r.dob)}`} />
            ),
          },
          {
            key: "group_id",
            title: dict.portal.pages.groupCol,
            render: (r) => groupName(data, r.group_id),
          },
          {
            key: "parent_name",
            title: dict.portal.pages.parentGuardianCol,
            render: (r) => {
              const guardian = data.guardians.find((g) => g.child_id === r.id);
              const parentUser = guardian ? data.users.find((u) => u.id === guardian.user_id) : null;
              const name = r.parent_name || parentUser?.name;
              const email = r.parent_email || parentUser?.email;
              const rel = r.parent_relationship || guardian?.relationship;
              const phone = r.parent_phone || parentUser?.phone || (r.emergency_contacts && r.emergency_contacts[0]?.phone);
              if (!name) return <span style={{ color: "#9CA3AF" }}>{dict.portal.pages.unlinked}</span>;
              return (
                <div>
                  <div style={{ fontWeight: 600, fontSize: "13px" }}>{name} {rel ? `(${rel})` : ""}</div>
                  {phone && (
                    <div style={{ fontSize: "11px", color: "var(--navy)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                      <Icon name="phone" size={12} /> {phone}
                    </div>
                  )}
                  {email && <div style={{ fontSize: "11px", color: "#6B7280" }}>{email}</div>}
                </div>
              );
            },
          },
          {
            key: "care_instructions",
            title: dict.portal.pages.allergyDietaryCol,
            render: (r) => (
              <CareAlertsCell
                instructions={r.care_instructions}
                emptyLabel={dict.portal.pages.noCareAlertsRecorded}
              />
            ),
          },
          {
            key: "caregiver_id",
            title: dict.portal.pages.caregiverCol,
            render: (r) => {
              const name = userName(data, r.caregiver_id);
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: "13px", fontWeight: name ? 600 : 400, color: name ? "var(--navy)" : "#9CA3AF" }}>
                    {name || dict.portal.pages.unassigned}
                  </span>
                  <Button variant="quiet small" onClick={() => open("assign-child-caregiver", r)}>
                    {dict.portal.pages.editBtn}
                  </Button>
                </div>
              );
            },
          },
          {
            key: "enrollment_status",
            title: dict.portal.pages.enrollmentCol,
            render: (r) => <Badge value={r.enrollment_status} />,
          },
          {
            key: "actions",
            title: dict.portal.pages.manageCol,
            render: (r) => (
              <div className="p-row-actions">
                <Button variant="quiet" onClick={() => open("child-profile", r)}>{dict.overview.profileBtn}</Button>
                <Button variant="secondary small" onClick={() => open("assign-child-caregiver", r)}>
                  {dict.portal.pages.caregiverCol}
                </Button>
                <Button variant="quiet" onClick={() => open("child", r)}>
                  {dict.portal.pages.editBtn}
                </Button>
                <Button variant="quiet" onClick={() => open("guardian", r)}>
                  {dict.portal.pages.linkGuardianBtn}
                </Button>
              </div>
            ),
          },
        ]}
      />
    </Card>
    </>
  );
}
export function Groups(ctx: PageContext) {
  const { dict } = useLanguage();
  const { data, query, open, date, go } = ctx;
  const activeCaregivers = data.users.filter((user) => user.role === "caregiver" && user.status === "active");
  return (
    <>
      <div
        className="p-head-actions"
        style={{ justifyContent: "flex-end", marginBottom: 20 }}
      >
        {activeCaregivers.length ? (
          <Button icon="plus" onClick={() => open("group")}>
            {dict.portal.pages.createClassroomBtn}
          </Button>
        ) : (
          <Button icon="people" onClick={() => go("caregivers")}>
            {dict.portal.pages.addCaregiverFirstBtn}
          </Button>
        )}
      </div>
      <div className="p-grid p-classroom-grid">
        {search(data.groups, query).map((g) => {
          const m = metrics(data, date, String(g.id));
          return (
            <Card key={g.id}>
              <div className="p-card-head">
                <span className="p-avatar">
                  <Icon name="leaf" />
                </span>
                <Button variant="quiet" onClick={() => open("group", g)}>
                  {dict.portal.pages.editClassroomBtn}
                </Button>
              </div>
              <h2>{g.name}</h2>
              {g.description && <p>
                {g.description}
              </p>}
              <div className="p-classroom-assignment">
                <small>{dict.portal.pages.leadCaregiverLabel}</small>
                <div className="p-classroom-assignment-row">
                  <strong>{g.lead_caregiver_name || userName(data, g.lead_caregiver_id) || dict.portal.pages.notAssigned}</strong>
                  <Button variant="quiet small" onClick={() => open("assign-group-caregiver", g)}>
                    {dict.portal.pages.assignCaregiverBtn}
                  </Button>
                </div>
              </div>
              <div className="p-detail-grid">
                <div>
                  <small>{dict.portal.pages.activeChildrenLabel}</small>
                  <strong>{m.total}</strong>
                </div>
                <div>
                  <small>{dict.overview.atDaycareStatus}</small>
                  <strong>{m.present}</strong>
                </div>
              </div>
              <div className="p-group-row">
                <div>
                  <small>{dict.portal.pages.dailyReportsLabel}</small>
                  <small>
                    {m.submitted}/{m.total}
                  </small>
                </div>
                <div className="p-progress">
                  <span
                    style={{
                      width: `${m.total ? (m.submitted / m.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="p-classroom-actions">
                <Button variant="secondary" onClick={() => ctx.go("children", `classroom-${g.id}`)}>
                  {dict.portal.pages.manageRosterBtn}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
export function Duties(ctx: PageContext) {
  const { dict } = useLanguage();
  const { data, date, query, open } = ctx;
  return (
    <Card>
      <div className="p-card-head">
        <h2>{dict.portal.pages.dutiesTitle}</h2>
        <Button icon="plus" onClick={() => open("duty")}>
          {dict.portal.pages.assignDutyBtn}
        </Button>
      </div>
      <Table
        rows={search(
          data.duties
            .map((d): Row => ({ ...d, name: userName(data, d.staff_id) }))
            .filter((d) => localDay(d.starts_at) === date),
          query,
        )}
        columns={[
          {
            key: "name",
            title: dict.portal.pages.staffMemberCol,
            render: (r) => <Person name={r.name} />,
          },
          {
            key: "starts_at",
            title: dict.portal.pages.shiftAddisCol,
            render: (r) =>
              `${localTime(r.starts_at)} – ${localTime(r.ends_at)}`,
          },
          {
            key: "group_id",
            title: dict.portal.pages.scopeCol,
            render: (r) =>
              r.group_id ? groupName(data, r.group_id) : dict.overview.allGroupsOption,
          },
          {
            key: "capabilities",
            title: dict.portal.pages.responsibilitiesCol,
            render: (r) =>
              [
                r.can_attendance ? dict.portal.pages.attendanceLabel : "",
                r.can_pickup ? dict.portal.pages.pickupLabel : "",
              ]
                .filter(Boolean)
                .join(" + "),
          },
          {
            key: "status",
            title: dict.overview.statusCol,
            render: (r) => <Badge value={dutyState(r)} />,
          },
          {
            key: "actions",
            title: dict.portal.pages.actionsCol,
            render: (r) => (
              <Button
                variant="quiet"
                disabled={r.status === "revoked"}
                onClick={() => open("revoke-duty", r)}
              >
                {dict.portal.pages.revokeBtn}
              </Button>
            ),
          },
        ]}
      />
    </Card>
  );
}
export function Attendance(ctx: PageContext) {
  const { dict } = useLanguage();
  const { data, date, query, open, staff, actor } = ctx;
  const [status, setStatus] = useState("");
  const m = metrics(data, date);
  const editable = date === today();
  return (
    <>
      <div className="p-grid stats">
        <Stat
          title={dict.overview.atDaycareStatus}
          value={m.present}
          note={dict.portal.pages.childrenCheckedInNote}
          icon="child"
          tint="#eff3e8"
        />
        <Stat
          title={dict.overview.collected}
          value={m.collected}
          note={dict.portal.pages.completedCheckoutsNote}
          icon="shield"
          tint="#eaf2f4"
        />
        <Stat
          title={dict.overview.absentStatus}
          value={m.absent}
          note={dict.portal.pages.recordedSelectedDayNote}
          icon="calendar"
          tint="#faf0df"
        />
        <Stat
          title={dict.overview.notMarkedStatus}
          value={m.pending}
          note={dict.portal.pages.awaitingAttendanceNote}
          icon="clock"
          tint="#efedf6"
        />
      </div>
      {staff && (
        <div className="p-notice">
          {dict.portal.pages.assignedGroupsOnlyNotice}
        </div>
      )}
      <Card>
        <div className="p-card-head">
          <h2>{staff ? dict.portal.pages.yourFrontDeskTitle : dict.portal.pages.dailyAttendanceTitle}</h2>
          <select
            aria-label={dict.portal.pages.attendanceStatusAria}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{dict.portal.pages.allStatusesOption}</option>
            {["checkin", "checkout", "absent", "not_marked"].map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </div>
        <Table
          rows={search(
            m.rows
              .map(({ child, status }) => {
                const guardian = data.guardians.find((g) => g.child_id === child.id);
                const parentUser = guardian ? data.users.find((u) => u.id === guardian.user_id) : null;
                const parentName = child.parent_name || parentUser?.name;
                const parentEmail = child.parent_email || parentUser?.email;
                const parentRel = child.parent_relationship || guardian?.relationship || dict.common.relationships.parent;
                const verification = data.verifications.find((v) => v.child_id === child.id && (status?.event_type === "checkout"));
                const collectedBy = verification ? (verification.guardian_name || (verification.pickup_guardian_id ? (data.guardianRequests || []).find((g: any) => g.id === verification.pickup_guardian_id)?.name : null) || userName(data, verification.guardian_user_id)) : parentName;
                const allergies = (child.care_instructions || []).filter((ci: any) => ["allergy", "dietary", "medical_note"].includes(ci.category));
                return {
                  ...child,
                  parentName,
                  parentEmail,
                  parentRel,
                  collectedBy,
                  verification,
                  allergies,
                  event_type: status?.event_type || "not_marked",
                  event_time: status?.event_time,
                };
              })
              .filter((r) => !status || r.event_type === status),
            query,
          )}
          columns={[
            {
              key: "full_name",
              title: dict.overview.childColTitle,
              render: (r) => (
                <Person name={r.full_name} sub={groupName(data, r.group_id)} />
              ),
            },
            {
              key: "parentName",
              title: dict.portal.pages.parentGuardianCol,
              render: (r) => r.parentName ? (
                <div>
                  <strong style={{ fontSize: "13px" }}>{r.parentName}</strong>{" "}
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>({r.parentRel})</span>
                  {r.parentEmail && <div style={{ fontSize: "11px", color: "#6B7280" }}>{r.parentEmail}</div>}
                </div>
              ) : <span style={{ color: "#9CA3AF" }}>{dict.portal.pages.unlinked}</span>,
            },
            {
              key: "allergies",
              title: dict.portal.pages.safetyCareCol,
              render: (r) => (
                <CareAlertsCell
                  instructions={r.allergies}
                  emptyLabel={dict.portal.pages.noCareAlertsRecorded}
                />
              ),
            },
            {
              key: "event_type",
              title: dict.portal.pages.attendanceStatusCol,
              render: (r) => {
                if (r.event_type === "checkin") return <Badge value={dict.overview.atDaycareStatus} tone="green" />;
                if (r.event_type === "checkout") return <Badge value={r.collectedBy ? `✓ ${dict.desk.pickedUp} ${r.collectedBy}` : `✓ ${dict.overview.checkoutBtn}`} tone="blue" />;
                if (r.event_type === "absent") return <Badge value={dict.overview.absentStatus} tone="gold" />;
                return <Badge value={dict.overview.notMarkedStatus} tone="quiet" />;
              },
            },
            {
              key: "event_time",
              title: dict.portal.pages.lastUpdateCol,
              render: (r) => r.event_time ? (
                <div>
                  <strong style={{ fontSize: "13px" }}>{localTime(r.event_time)}</strong>
                  {r.event_type === "checkout" && r.verification && (
                    <div style={{ fontSize: "11px", color: "#6B7280", marginTop: "2px" }}>
                      {dict.portal.pages.verifiedByPrefix} {userName(data, r.verification.verified_by) || dict.portal.pages.staffFallback} · {r.verification.method === "biometric" ? dict.portal.pages.fingerprintMethod : dict.portal.pages.manualIdMethod}
                    </div>
                  )}
                </div>
              ) : "—",
            },
            {
              key: "actions",
              title: dict.portal.pages.frontDeskActionsCol,
              render: (r) => (
                <div className="p-row-actions">
                  {r.event_type === "not_marked" ? (
                    (!staff || allowedAttendance(data.duties, actor, r)) ? (
                      <>
                        <Button
                          variant="secondary small"
                          disabled={!editable}
                          onClick={() => open("checkin", r)}
                        >
                          {dict.overview.checkIn}
                        </Button>
                        <Button
                          variant="quiet"
                          disabled={!editable}
                          onClick={() => open("absent", r)}
                        >
                          {dict.overview.absentStatus}
                        </Button>
                      </>
                    ) : null
                  ) : r.event_type === "checkin" ? (
                    (allowedPickup(data.duties, actor, r)) ? (
                      <Button
                        variant="secondary small"
                        disabled={!editable}
                        onClick={() => open("pickup", r)}
                      >
                        {dict.portal.pages.verifyPickupBtn}
                      </Button>
                    ) : null
                  ) : (
                    <>
                      <Button
                        variant="quiet"
                        onClick={() => open("child-profile", r)}
                      >
                        {dict.overview.profileBtn}
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() => open("attendance-history", r)}
                      >
                        {dict.portal.pages.historyBtn}
                      </Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
export function Reports(ctx: PageContext) {
  const { dict, locale } = useLanguage();
  const { data, date, query, open } = ctx;
  const [mode, setMode] = useState("submitted");
  const rows = data.children
    .filter((c) => c.enrollment_status === "active")
    .map((c) => ({
      ...c,
      report: data.reports.find(
        (r) => r.child_id === c.id && dayOf(r.report_date) === date,
      ),
    }));
  return (
    <Card>
      <div className="p-card-head">
        <div>
          <h2>{dict.portal.pages.reportsSubtitle}</h2>
          <p>{interpolate(dict.portal.pages.reportCompletionForDate, { date })}</p>
        </div>
        <Button onClick={() => open("create-daily-report")}>
          {locale === "am" ? "+ የዕለት ሪፖርት ጻፍ" : "+ Write Daily Report"}
        </Button>
      </div>
      <div className="p-tabs">
        {["submitted", "missing"].map((t) => (
          <button
            className={mode === t ? "active" : ""}
            aria-pressed={mode === t}
            key={t}
            onClick={() => setMode(t)}
          >
            {label(t)} (
            {
              rows.filter((r) => (t === "submitted" ? r.report : !r.report))
                .length
            }
            )
          </button>
        ))}
      </div>
      <Table
        rows={search(
          rows.filter((r) => (mode === "submitted" ? r.report : !r.report)),
          query,
        )}
        columns={[
          {
            key: "full_name",
            title: dict.overview.childColTitle,
            render: (r) => (
              <Person name={r.full_name} sub={groupName(data, r.group_id)} />
            ),
          },
          {
            key: "caregiver_id",
            title: dict.portal.pages.caregiverCol,
            render: (r) => userName(data, r.caregiver_id),
          },
          {
            key: "report",
            title: dict.portal.pages.reportCol,
            render: (r) => (
              <Badge
                value={r.report ? "submitted" : "pending"}
                tone={r.report ? "green" : "gold"}
              />
            ),
          },
          {
            key: "actions",
            title: dict.portal.pages.detailsCol,
            render: (r) =>
              r.report ? (
                <Button
                  variant="quiet"
                  onClick={() => open("report-detail", r.report)}
                >
                  {dict.portal.pages.readReportBtn}
                </Button>
              ) : (
                <span className="p-kpi-note">{dict.portal.pages.awaitingCaregiver}</span>
              ),
          },
        ]}
      />
    </Card>
  );
}
export function Monitoring(ctx: PageContext & { page: string }) {
  const { dict, locale } = useLanguage();
  const { page, data, query, date, open } = ctx;
  if (page === "health")
    return (
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.healthRecordsTitle}</h2>
            <p>{dict.portal.pages.healthRecordsSubtitle}</p>
          </div>
        </div>
        <Table
          rows={search(
            data.health.map((h) => ({
              ...h,
              child_name: childName(data, h.child_id),
            })),
            query,
          )}
          columns={[
            {
              key: "child_name",
              title: dict.overview.childColTitle,
              render: (r) => <Person name={r.child_name} />,
            },
            { key: "record_type", title: dict.portal.pages.typeCol },
            {
              key: "severity",
              title: dict.portal.pages.severityCol,
              render: (r) => <Badge value={r.severity} />,
            },
            {
              key: "parent_notified",
              title: dict.portal.pages.parentInformedCol,
              render: (r) => (
                <Badge value={r.parent_notified ? "complete" : "pending"} />
              ),
            },
            {
              key: "actions",
              title: dict.portal.pages.recordCol,
              render: (r) => (
                <Button
                  variant="quiet"
                  onClick={() => open("health-detail", r)}
                >
                  {dict.common.viewDetails}
                </Button>
              ),
            },
          ]}
        />
      </Card>
    );
  if (page === "biometric")
    return (
      <>
        <div className="p-notice">
          {dict.portal.pages.biometricNotice}
        </div>
        <Card>
          <div className="p-card-head">
            <div><h2>{dict.portal.pages.pickupContactsRequestsTitle}</h2><p>{dict.portal.pages.pickupContactsRequestsDesc}</p></div>
            <Button onClick={()=>open("guardian-request-create")}>{dict.portal.pages.addPickupContactBtn}</Button>
          </div>
          <Table rows={search((data.guardianRequests || []).map(g=>({...g,child_name:childName(data,g.child_id)})),query)} columns={[
            {key:"name",title:dict.portal.pages.adultCol,render:r=><Person name={r.name} sub={r.relationship}/>},
            {key:"child_name",title:dict.overview.childColTitle}, {key:"phone",title:dict.portal.pages.phoneCol},
            {key:"status",title:dict.portal.pages.decisionCol,render:r=><Badge value={r.status}/>},
            {key:"review_note",title:dict.portal.pages.reviewReasonCol},
            { key: "actions", title: dict.portal.pages.actionsCol, render: r => {
              if (r.status === "pending") return <span>{dict.portal.pages.pendingReviewBadge}</span>;
              if (r.status === "approved") return <Button variant="quiet" onClick={() => open("guardian-request-review", r)}>{dict.portal.pages.revokePermissionBtn}</Button>;
              if (r.status === "expired") return <Button variant="quiet" onClick={() => open("guardian-request-create", {
                id: 0, child_id: r.child_id, name: r.name, phone: r.phone, relationship: r.relationship, email: r.email,
              })}>{locale === "am" ? "እንደገና ላክ" : "Resend for approval"}</Button>;
              return <span>{dict.portal.pages.decisionRecorded}</span>;
            } },
          ]}/>
        </Card>
        <Card>
          <div className="p-card-head">
            <h2>{dict.portal.pages.guardianAuthEnrollmentTitle}</h2>
          </div>
          <Table
            rows={search(
              data.guardians.map((g) => ({
                ...g,
                name: userName(data, g.user_id),
                child_name: childName(data, g.child_id),
              })),
              query,
            )}
            columns={[
              {
                key: "name",
                title: dict.portal.pages.guardianCol,
                render: (r) => <Person name={r.name} sub={r.relationship} />,
              },
              { key: "child_name", title: dict.overview.childColTitle },
              {
                key: "pickup_authorized",
                title: dict.portal.pages.pickupPermissionCol,
                render: (r) => (
                  <Badge value={r.pickup_authorized ? "approved" : "pending"} />
                ),
              },
              {
                key: "enrolled",
                title: dict.portal.pages.biometricRecordCol,
                render: (r) => (
                  <Badge value={r.enrolled ? "enrolled" : "not_enrolled"} />
                ),
              },
              {
                key: "enrollment_action",
                title: dict.portal.pages.fingerprintCol,
                render: (r) => {
                  const activeGuardian = data.users.some(u => u.id === r.user_id && u.status === "active");
                  const profileBtn = (
                    <Button variant="quiet small" onClick={() => open("parent-profile", { id: r.user_id })}>
                      {dict.overview.profileBtn}
                    </Button>
                  );
                  if (r.enrolled) {
                    return (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {profileBtn}
                        <Badge value={dict.portal.pages.enrolledFingerprintBadge} tone="green" />
                        <Button
                          variant="secondary small"
                          disabled={ctx.staff || ctx.preview}
                          onClick={() => open("enroll-biometric", {
                            id: r.id, guardian_link_id: r.id, child_id: r.child_id,
                            user_id: r.user_id, guardian_name: r.name, child_name: r.child_name,
                            enrolled: true,
                          })}
                        >
                          {dict.portal.pages.reEnrollBtn}
                        </Button>
                      </div>
                    );
                  }
                  if (!r.pickup_authorized || !activeGuardian) return <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{profileBtn}<span>{dict.portal.pages.requiresActiveGuardian}</span></div>;
                  return <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{profileBtn}<Button variant="secondary small" disabled={ctx.staff || ctx.preview}
                    onClick={() => open("enroll-biometric", {
                      id: r.id, guardian_link_id: r.id, child_id: r.child_id,
                      user_id: r.user_id, guardian_name: r.name, child_name: r.child_name,
                    })}>
                    {dict.portal.pages.enrollFingerprintBtn}
                  </Button></div>;
                },
              },
            ]}
          />
        </Card>
        <Card className="">
          <h2>{dict.portal.pages.verificationHistoryTitle}</h2>
          <Table
            rows={search(
              data.verifications.map((v) => ({
                ...v,
                child_name: childName(data, v.child_id),
                name: v.guardian_name || userName(data, v.guardian_user_id),
              })),
              query,
            )}
            columns={[
              { key: "child_name", title: dict.overview.childColTitle },
              { key: "name", title: dict.portal.pages.adultGuardianCol },
              { key: "method", title: dict.portal.pages.methodCol },
              {
                key: "result",
                title: dict.portal.pages.resultCol,
                render: (r) => <Badge value={r.result} />,
              },
              {
                key: "verified_at",
                title: dict.overview.timeCol,
                render: (r) =>
                  localDay(r.verified_at) + " · " + localTime(r.verified_at),
              },
            ]}
          />
        </Card>
      </>
    );
  if (page === "events")
    return (
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.eventsSubtitle}</h2>
          </div>
          <Button icon="plus" onClick={() => open("event")}>
            {dict.portal.pages.createEventBtn}
          </Button>
        </div>
        <Table
          rows={search(data.events, query)}
          columns={[
            { key: "title", title: dict.portal.pages.eventCol },
            {
              key: "event_date",
              title: dict.portal.pages.eventDateCol,
              render: (r) => dayOf(r.event_date),
            },
            {
              key: "event_time",
              title: dict.overview.timeCol,
              render: (r) => r.event_time?.slice(0, 5) || dict.overview.allDay,
            },
            { key: "event_type", title: dict.portal.pages.typeCol },
            {
              key: "cancelled",
              title: dict.overview.statusCol,
              render: (r) => (
                <Badge value={r.cancelled ? "cancelled" : "scheduled"} />
              ),
            },
            {
              key: "actions",
              title: dict.portal.pages.manageCol,
              render: (r) => (
                <><Button variant="quiet" disabled={r.cancelled} onClick={() => open("event", r)}>{dict.portal.pages.editBtn}</Button>
                {!r.cancelled && <Button variant="quiet" onClick={()=>open("cancel-event",r)}>{dict.portal.pages.cancelEventBtn}</Button>}</>
              ),
            },
          ]}
        />
      </Card>
    );
  if (page === "communication")
    return <CommunicationWorkspace ctx={ctx} />;
  if (page === "store")
    return (
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.storeTitle}</h2>
          </div>
          <Button icon="plus" onClick={() => open("product")}>
            {dict.portal.pages.addProductBtn}
          </Button>
        </div>
        <Table
          rows={search(data.products, query)}
          columns={[
            {
              key: "name",
              title: dict.portal.pages.productCol,
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 8,
                      backgroundColor: "#F3F4F6",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      border: "1px solid #E5E7EB",
                      flexShrink: 0,
                    }}
                  >
                    {r.image_url ? (
                      <img
                        src={r.image_url}
                        alt={r.name}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <span style={{ color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="bag" size={18} />
                      </span>
                    )}
                  </div>
                  <div>
                    <strong style={{ color: "var(--navy)", display: "block" }}>{r.name}</strong>
                    {r.description && (
                      <small style={{ color: "var(--muted)", fontSize: 12 }}>
                        {r.description.length > 50 ? r.description.slice(0, 50) + "…" : r.description}
                      </small>
                    )}
                  </div>
                </div>
              ),
            },
            { key: "price", title: dict.portal.pages.priceCol, render: (r) => money(r.price) },
            {
              key: "stock_qty",
              title: dict.portal.pages.stockCol,
              render: (r) => (
                <span
                  className={r.stock_qty <= 5 ? "p-text-warn" : ""}
                  style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}
                >
                  {interpolate(dict.portal.pages.inStockCount, { n: r.stock_qty })}
                </span>
              ),
            },
            {
              key: "available",
              title: dict.portal.pages.availabilityCol,
              render: (r) => (
                <Badge value={r.available ? "available" : "unavailable"} />
              ),
            },
            {
              key: "actions",
              title: dict.portal.pages.manageCol,
              render: (r) => (
                <Button variant="quiet" onClick={() => open("product", r)}>
                  {dict.portal.pages.editBtn}
                </Button>
              ),
            },
          ]}
        />
      </Card>
    );
  if (page === "orders")
    return (
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.ordersTitle}</h2>
          </div>
          {!ctx.preview && <Button variant="secondary" onClick={() => ctx.go("bank-receipts", "shop-orders")}>{dict.portal.pages.bankReceiptsBtn}</Button>}
        </div>
        <Table
          rows={search(
            data.orders.map((o) => ({
              ...o,
              name: userName(data, o.parent_id),
            })),
            query,
          )}
          columns={[
            { key: "id", title: dict.portal.pages.orderIdCol, render: (r) => "#ANK-" + r.id },
            {
              key: "name",
              title: dict.portal.pages.parentCol,
              render: (r) => <Person name={r.name} />,
            },
            {
              key: "items",
              title: locale === "am" ? "እቃዎች" : "Items",
              render: (r) =>
                Array.isArray(r.items) && r.items.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {r.items.map((item: any, idx: number) => (
                      <div key={item.id || idx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {item.product_image_url ? (
                          <img
                            src={item.product_image_url}
                            alt={item.product_name}
                            style={{ width: 26, height: 26, borderRadius: 6, objectFit: "cover", border: "1px solid #E5E7EB", flexShrink: 0 }}
                          />
                        ) : null}
                        <span>{item.product_name} × {item.quantity}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  "—"
                ),
            },
            { key: "note", title: dict.portal.pages.parentNoteCol, render: (r) => r.note || "—" },
            { key: "total", title: dict.portal.pages.totalCol, render: (r) => money(r.total) },
            {
              key: "order_status",
              title: dict.portal.pages.fulfillmentCol,
              render: (r) => <Badge value={r.order_status} />,
            },
            {
              key: "payment_status",
              title: dict.portal.pages.paymentCol,
              render: (r) => <div><Badge value={r.payment_status}/>{r.payment_status==='unpaid'&&(r.receipt_request_status==='review_pending'||r.receipt_request_status==='verified_unapplied')&&<small> {locale==='am'?'የባንክ ደረሰኝ ተልኳል — ግምገማ ይፈልጋል':'Bank proof submitted — review needed'}</small>}{r.payment_method==='demo' && <small> {dict.portal.pages.demoNoMoneyNote}<br/>{r.payment_reference}</small>}{r.payment_method==='no_charge' && <small> {dict.portal.pages.noChargeNote}</small>}{r.payment_method==='pay_at_daycare'&&['paid','refunded'].includes(r.payment_status)&&<small> {paymentProvenanceLabel(r.verification_source, locale)}<br/>{r.payment_reference}</small>}{r.payment_method==='bank_transfer'&&r.payment_status==='paid'&&<small>{paymentProvenanceLabel(r.verification_source, locale)}<br/>{r.payment_reference}<br/>{dict.portal.pages.bankRefundsNote}</small>}{r.refund&&<small> {dict.portal.pages.cashReturnRecorded} {money(r.refund.amount)}<br/>{r.refund.refund_reference}<br/>{localDay(r.refund.refunded_at)} · {localTime(r.refund.refunded_at)}<br/>{dict.portal.pages.noAppTransferNote}</small>}</div>,
            },
            {
              key: "actions",
              title: dict.portal.pages.manageCol,
              render: (r) => (
                <div className="p-row-actions">
                  {r.payment_status==='paid'&&r.order_status==='placed'&&ctx.advanceOrderStatus&&(
                    <Button variant="secondary" onClick={() => void ctx.advanceOrderStatus?.(r, "confirmed")}>
                      {locale === "am" ? "ትዕዛዝ አረጋግጥ" : "Confirm order"}
                    </Button>
                  )}
                  {r.payment_status==='paid'&&r.order_status==='confirmed'&&ctx.advanceOrderStatus&&(
                    <>
                      <Button variant="secondary" onClick={() => void ctx.advanceOrderStatus?.(r, "ready_for_pickup")}>
                        {locale === "am" ? "ለመውሰድ ዝግጁ" : "Ready for pickup"}
                      </Button>
                      <Button onClick={() => void ctx.advanceOrderStatus?.(r, "collected")}>
                        {locale === "am" ? "ተረክቧል / ተሰጥቷል" : "Mark picked up"}
                      </Button>
                    </>
                  )}
                  {r.payment_status==='paid'&&r.order_status==='ready_for_pickup'&&ctx.advanceOrderStatus&&(
                    <Button onClick={() => void ctx.advanceOrderStatus?.(r, "collected")}>
                      {locale === "am" ? "ተረክቧል / ተሰጥቷል" : "Mark picked up"}
                    </Button>
                  )}
                  {r.payment_status!=='refunded'&&!['collected','cancelled'].includes(r.order_status)&&<Button variant="quiet" onClick={() => open("order", r)}>{dict.portal.pages.updateStatusBtn}</Button>}
                  {r.payment_status==='paid'&&r.payment_method==='pay_at_daycare'&&r.order_status!=='cancelled'&&<Button variant="quiet" onClick={()=>open('refund-order',r)}>{dict.portal.pages.recordCashReturnedBtn}</Button>}
                  {r.refund&&<span>{dict.portal.pages.refundEvidencePreserved}</span>}
                </div>
              ),
            },
          ]}
        />
      </Card>
    );
  if (page === "audit")
    return (
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.auditHeading}</h2>
            <p>{dict.portal.pages.auditSubtitle}</p>
          </div>
        </div>
        <Table
          rows={search(
            data.audit.map((a) => ({ ...a, action_label: label(a.action.toLowerCase()), name: a.actor_name || data.users.find(u=>u.id===a.actor_id)?.name || (a.actor_id ? interpolate(dict.portal.pages.accountPrefix, { id: a.actor_id }) : dict.portal.pages.systemActor) })),
            query,
          )}
          columns={[
            {
              key: "created_at",
              title: dict.portal.pages.timestampCol,
              render: (r) =>
                localDay(r.created_at) + " · " + localTime(r.created_at),
            },
            { key: "name", title: dict.portal.pages.actorCol },
            {
              key: "action",
              title: dict.portal.pages.actionCol,
              render: (r) => label(r.action.toLowerCase()),
            },
            {
              key: "target_table",
              title: dict.portal.pages.recordCol,
              render: (r) => formatTargetEntity(r.target_table, r.target_id, locale),
            },
            {
              key: "details",
              title: dict.portal.pages.detailsCol,
              render: (r) => (
                <span style={{ color: "#3B4651", fontSize: 13 }}>
                  {formatAuditDetails(r.action, r.metadata, r.target_table, r.target_id, locale)}
                </span>
              ),
            },
          ]}
        />
      </Card>
    );
  if (page === "settings")
    return <DaycareSettings {...ctx} />;
  return (
    <Empty
      title={dict.portal.pages.pageUnavailableTitle}
      text={dict.portal.pages.pageUnavailableText}
    />
  );
}

export function DaycareSettings(ctx: PageContext) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { data, open, actor, go, preview } = ctx;
  const dc: Row = data.daycare || {
    id: 1,
    name: actor.daycare_name || "Ankelba Daycare Center",
    slug: "ankelba-main",
    license_number: "",
    contact_email: "contact@daycare.com",
    contact_phone: "",
    address: dict.portal.pages.defaultAddress,
    status: "active",
  };
  const activeChildCount = data.children?.filter((c) => c.enrollment_status === "active").length || 0;
  const childCount = activeChildCount || data.children?.length || 0;
  const staffCount = data.users?.filter((u) => ["admin", "caregiver"].includes(u.role)).length || 0;
  const groupCount = data.groups?.length || 0;
  const planName = dc.package_name || (dc.subscription_plan === "premium" ? "Plus" : dc.subscription_plan === "standard" ? dict.portal.pages.standardPlan : dict.portal.pages.subActive);
  const subState = subscriptionDisplayState(dc);
  const stateLabel = {
    trial: dict.portal.pages.subTrial,
    expired_trial: dict.portal.pages.subExpiredTrial,
    active: dict.portal.pages.subActive,
    cancelled: dict.portal.pages.subCancelled,
    expired: dict.portal.pages.subExpired,
    unavailable: dict.portal.pages.subUnavailable,
    unknown: dict.portal.pages.subUnknown,
  }[subState];
  const subStatusLabel = `${stateLabel} · ${planName}`;
  const subStatusTone = subState === "active" ? "green" : subState === "cancelled" ? "gold" : "amber";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, width: "100%" }}>
      {/* Center Operational Status Card */}
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.centerCapacityTitle}</h2>
            <p>{dict.portal.pages.centerCapacityDesc}</p>
          </div>
          <Badge
            value={subStatusLabel}
            tone={subStatusTone}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, margin: "16px 0" }}>
          <div style={{ background: "#fcfaf4", padding: "18px 20px", borderRadius: 14, border: "1px solid #eeece6" }}>
            <small style={{ color: "#76818B", fontWeight: 700, textTransform: "uppercase", fontSize: 11 }}>{dict.portal.pages.enrolledStudentsLabel}</small>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#10263B", margin: "4px 0" }}>
              {dc.max_children ? interpolate(dict.portal.pages.childrenQuotaLabel, { child: childCount, max: dc.max_children }) : interpolate(dict.portal.pages.childrenCountLabel, { n: childCount })}
            </div>
            <div style={{ fontSize: 13, color: "#417B61", fontWeight: 600 }}>
              {dc.max_children ? interpolate(dict.portal.pages.planQuotaNote, { plan: planName }) : dict.portal.pages.activeStudentRoster}
            </div>
          </div>

          <div style={{ background: "#fcfaf4", padding: "18px 20px", borderRadius: 14, border: "1px solid #eeece6" }}>
            <small style={{ color: "#76818B", fontWeight: 700, textTransform: "uppercase", fontSize: 11 }}>{dict.portal.pages.activeStaffTeamLabel}</small>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#10263B", margin: "4px 0" }}>
              {interpolate(dict.portal.pages.staffAccountsCount, { n: staffCount })}
            </div>
            <div style={{ fontSize: 13, color: "#76818B" }}>
              {dict.portal.pages.staffTeamDesc}
            </div>
          </div>

          <div style={{ background: "#fcfaf4", padding: "18px 20px", borderRadius: 14, border: "1px solid #eeece6" }}>
            <small style={{ color: "#76818B", fontWeight: 700, textTransform: "uppercase", fontSize: 11 }}>{dict.portal.pages.classroomGroupsLabel}</small>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#10263B", margin: "4px 0" }}>
              {interpolate(dict.portal.pages.activeClassroomsCount, { n: groupCount })}
            </div>
            <div style={{ fontSize: 13, color: "#76818B" }}>
              {dict.portal.pages.classroomGroupsDesc}
            </div>
          </div>
        </div>
      </Card>

      {/* Daycare Profile & Organization Card */}
      <Card>
        <div className="p-card-head">
          <div>
            <h2>{dict.portal.pages.daycareProfileTitle}</h2>
          </div>
          <Button variant="secondary" icon="pencil" onClick={() => open("edit-settings", dc)}>
            {dict.portal.pages.editCenterProfileBtn}
          </Button>
        </div>

        <div className="p-detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <div>
            <small>{isAm ? "የዴይኬር አርማ (ሎጎ)" : "Daycare Logo"}</small>
            <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 12 }}>
              {dc.logo_url ? (
                <img
                  src={dc.logo_url}
                  alt={`${dc.name} logo`}
                  style={{ width: 52, height: 52, borderRadius: 12, objectFit: "cover", border: "1px solid var(--line)", background: "#ffffff" }}
                />
              ) : (
                <span style={{ fontSize: 13, color: "var(--muted)" }}>
                  {isAm ? "እስካሁን አርማ አልተጫነም" : "No custom logo uploaded yet"}
                </span>
              )}
            </div>
          </div>
          <div>
            <small>{dict.portal.pages.legalNameLabel}</small>
            <p><strong>{dc.name}</strong></p>
          </div>
          <div>
            <small>{dict.portal.pages.tenantIdLabel}</small>
            <p><code>{dc.slug || "ankelba-main"}</code> (#{dc.id || 1})</p>
          </div>
          <div>
            <small>{isAm ? "የተመዘገበ የንግድ ስም" : "Registered Business Name"}</small>
            <p>{dc.business_name || dc.name}</p>
          </div>
          <div>
            <small>{isAm ? "የTIN ቁጥር / ፈቃድ" : "TIN / Registration Number"}</small>
            <p>{dc.tin_number || dc.license_number || dict.portal.pages.pendingVerification}</p>
          </div>
          {dc.operating_hours && (
            <div>
              <small>{isAm ? "የስራ ሰዓት" : "Operating Hours"}</small>
              <p>{dc.operating_hours}</p>
            </div>
          )}
          {dc.planned_capacity && (
            <div>
              <small>{isAm ? "የታቀደ የልጆች አቅም" : "Planned Capacity"}</small>
              <p>{dc.planned_capacity} {dict.desk.childrenWord}</p>
            </div>
          )}
          <div>
            <small>{dict.portal.pages.contactEmailLabel}</small>
            <p>{dc.contact_email || "contact@daycare.com"}</p>
          </div>
          <div>
            <small>{dict.portal.pages.contactPhoneLabel}</small>
            <p>{dc.contact_phone || dict.portal.pages.notConfigured}</p>
          </div>
          <div>
            <small>{dict.portal.pages.physicalAddressLabel}</small>
            <p>{dc.address || dict.portal.pages.defaultAddress}</p>
          </div>
        </div>
      </Card>

      <Card title={dict.portal.navItems.accountSettings}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            <strong style={{ color: "#10263B" }}>{dict.profile.appLanguage}</strong>
            <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--muted)" }}>
              {dict.common.languageHint}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
            <LanguageSwitcher variant="web-pill" />
            {!preview && (
              <Button variant="secondary" icon="lock" onClick={() => go("account-settings")}>
                {dict.profile.changePassword}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
