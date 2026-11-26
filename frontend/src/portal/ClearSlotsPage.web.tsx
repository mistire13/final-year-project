import React, { useCallback, useEffect, useState } from "react";
import "./portal.css";
import { biometricSerial, SerialScannerStatus } from "../services/biometricSerial";
import { apiError, portalApi, portalTokenStorage } from "./api";
import { Badge, Button, Card, PasswordInput } from "./ui.web";

type EnrollmentSlot = {
  guardian_link_id: number;
  user_id: number;
  guardian_name: string;
  child_id: number | null;
  child_name: string | null;
  slot_id: number;
  enrolled_at: string | null;
};

export default function ClearSlotsPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [scannerStatus, setScannerStatus] = useState<SerialScannerStatus>(biometricSerial.getStatus());
  const [templateCount, setTemplateCount] = useState<number | null>(biometricSerial.getTemplateCount());
  const [occupiedSlots, setOccupiedSlots] = useState<number[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentSlot[]>([]);
  const [nextSlot, setNextSlot] = useState<number | null>(1);
  const [capacity, setCapacity] = useState<number>(300);
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [targetSlotInput, setTargetSlotInput] = useState("1");
  const [adminPassword, setAdminPassword] = useState("");
  const [scannedSlot, setScannedSlot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const loadSlotData = useCallback(async () => {
    try {
      const res = await portalApi.getBiometricSlots();
      setOccupiedSlots(res.occupied_slots || []);
      setEnrollments(res.enrollments || []);
      setNextSlot(res.next_slot ?? null);
      setCapacity(res.capacity || 300);
    } catch (e: any) {
      setError(apiError(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    setAuthLoading(true);
    portalApi
      .session()
      .then((sessionUser) => {
        if (!active) return;
        setUser(sessionUser);
        if (sessionUser?.role === "admin") {
          void loadSlotData();
          void biometricSerial.autoConnect().catch(() => {});
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsub = biometricSerial.subscribeStatus((st) => {
      if (!active) return;
      setScannerStatus(st);
      setTemplateCount(biometricSerial.getTemplateCount());
    });

    return () => {
      active = false;
      unsub();
    };
  }, [loadSlotData]);

  const handleConnect = async () => {
    setError("");
    setStatusMessage("");
    setBusy(true);
    try {
      if (scannerStatus === "ready" || scannerStatus === "busy") {
        await biometricSerial.disconnect();
        setTemplateCount(null);
      } else {
        const ok = await biometricSerial.requestPort();
        if (!ok && biometricSerial.getStatus() === "error") {
          setError("The scanner did not respond. Check the USB connection and Arduino sketch.");
        } else {
          setTemplateCount(biometricSerial.getTemplateCount());
        }
      }
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshHardware = async () => {
    setError("");
    setStatusMessage("");
    setBusy(true);
    try {
      const info = await biometricSerial.refreshStatus();
      setTemplateCount(info.used);
      await loadSlotData();
      setStatusMessage(`Hardware checked: ${info.used} templates stored across ${info.capacity} sensor slots.`);
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleScanCheck = async () => {
    setError("");
    setScannedSlot(null);
    setBusy(true);
    try {
      setStatusMessage("Place any finger on the R307S sensor to inspect its hardware slot...");
      const result = await biometricSerial.scan();
      if (!result.match || result.slotId == null) {
        setStatusMessage(result.error || "No enrolled fingerprint matched on this sensor.");
        return;
      }
      setScannedSlot(result.slotId);
      setTargetSlotInput(String(result.slotId));
      const matchedDb = enrollments.find((e) => e.slot_id === result.slotId);
      if (matchedDb) {
        setStatusMessage(
          `Finger matched Slot #${result.slotId} — Linked in this daycare to ${matchedDb.guardian_name}${matchedDb.child_name ? ` (Child: ${matchedDb.child_name})` : ""}.`,
        );
      } else {
        setStatusMessage(
          `Finger matched Slot #${result.slotId} — NOT linked in this daycare (stored from another daycare or previous test).`,
        );
      }
    } catch (e: any) {
      setError(apiError(e));
      setStatusMessage("");
    } finally {
      setBusy(false);
    }
  };

  const clearHardwareSlot = async (slotNum: number, alsoRevokeDb = false) => {
    setError("");
    setStatusMessage("");
    if (!Number.isInteger(slotNum) || slotNum < 1 || slotNum > capacity) {
      setError(`Enter a valid slot number between 1 and ${capacity}.`);
      return;
    }
    const existing = enrollments.find((e) => e.slot_id === slotNum);
    if (existing && !alsoRevokeDb) {
      if (!adminPassword) {
        setError("Enter your administrator password below before resetting an active guardian enrollment.");
        return;
      }
      const proceedWithRevoke = window.confirm(
        `Slot #${slotNum} is linked in this daycare to ${existing.guardian_name}. Reset their database enrollment too AND clear hardware slot #${slotNum}?`,
      );
      if (!proceedWithRevoke) return;
      alsoRevokeDb = true;
    } else {
      if (alsoRevokeDb && existing && !adminPassword) {
        setError("Enter your administrator password below before resetting an active guardian enrollment.");
        return;
      }
      const confirmed = window.confirm(
        existing
          ? `Reset ${existing.guardian_name}'s database fingerprint record AND erase hardware slot #${slotNum} from the sensor?`
          : `Erase hardware slot #${slotNum} from the connected R307S sensor?`,
      );
      if (!confirmed) return;
    }

    setBusy(true);
    try {
      if (alsoRevokeDb && existing) {
        await portalApi.revokeGuardianBiometric(existing.guardian_link_id, adminPassword);
      }
      if (scannerStatus === "ready") {
        await biometricSerial.deleteSlot(slotNum);
        await biometricSerial.refreshStatus().catch(() => {});
        setTemplateCount(biometricSerial.getTemplateCount());
      } else if (!alsoRevokeDb) {
        throw Error("Connect the USB scanner before clearing a hardware slot.");
      }
      if (scannedSlot === slotNum) setScannedSlot(null);
      await loadSlotData();
      setStatusMessage(
        alsoRevokeDb
          ? `Cleared hardware slot #${slotNum} and reset database link.`
          : `Cleared hardware slot #${slotNum} on the R307S sensor.`,
      );
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const revokeDbOnly = async (entry: EnrollmentSlot) => {
    setError("");
    setStatusMessage("");
    if (!adminPassword) {
      setError("Enter your administrator password in the controls bar to reset an enrolled guardian's fingerprint.");
      return;
    }
    const confirmed = window.confirm(
      `Reset database biometric enrollment for ${entry.guardian_name} (Slot #${entry.slot_id}) in this daycare?`,
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      await portalApi.revokeGuardianBiometric(entry.guardian_link_id, adminPassword);
      await loadSlotData();
      setStatusMessage(`Database link for ${entry.guardian_name} (Slot #${entry.slot_id}) has been reset.`);
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const clearUnlinkedSlots = async () => {
    setError("");
    setStatusMessage("");
    if (scannerStatus !== "ready") {
      setError("Connect the USB scanner first.");
      return;
    }
    const targets = Array.from({ length: 20 }, (_, i) => i + 1).filter(
      (s) => !occupiedSlots.includes(s),
    );
    if (!targets.length) {
      setStatusMessage("All slots 1–20 are currently assigned in this daycare.");
      return;
    }
    const confirmed = window.confirm(
      `Clear ${targets.length} unlinked slots (1–20, keeping this daycare's linked slots: ${occupiedSlots.join(", ") || "none"}) from the connected sensor?`,
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      await biometricSerial.clearSlots(targets, (done, total, s) => {
        setStatusMessage(`Clearing unlinked slot #${s} (${done}/${total})...`);
      });
      setTemplateCount(biometricSerial.getTemplateCount());
      setScannedSlot(null);
      await loadSlotData();
      setStatusMessage(`Cleared ${targets.length} unlinked slots (1–20) on the hardware sensor.`);
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const resetAllTestSlots = async () => {
    setError("");
    setStatusMessage("");
    if (enrollments.length > 0 && !adminPassword) {
      setError("Enter your administrator password before resetting active database enrollments.");
      return;
    }
    const confirmed = window.confirm(
      "FULL RESET: Revoke ALL active guardian fingerprint links in THIS daycare AND clear slots 1–20 on the connected sensor? Both database and sensor will restart cleanly from Slot #1.",
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      for (const entry of enrollments) {
        await portalApi.revokeGuardianBiometric(entry.guardian_link_id, adminPassword);
      }
      if (scannerStatus === "ready") {
        const allFirst20 = Array.from({ length: 20 }, (_, i) => i + 1);
        await biometricSerial.clearSlots(allFirst20, (done, total, s) => {
          setStatusMessage(`Clearing slot #${s} (${done}/${total})...`);
        });
        setTemplateCount(biometricSerial.getTemplateCount());
      }
      setScannedSlot(null);
      await loadSlotData();
      setStatusMessage("Reset complete. Both this daycare's database links and sensor slots 1–20 are clear.");
    } catch (e: any) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="ankelba-portal" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fffcf7" }}>
        <p style={{ color: "#475569", fontSize: 15 }}>Checking administrator session...</p>
      </div>
    );
  }

  if (!user || !portalTokenStorage.getToken()) {
    return (
      <div className="ankelba-portal" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fffcf7", padding: 24 }}>
        <div style={{ maxWidth: 460, width: "100%", textAlign: "center" }}>
          <Card className="">
            <h1 style={{ fontSize: 22, color: "#0f2438", margin: "0 0 8px" }}>Admin Sign-In Required</h1>
            <p style={{ color: "#475569", fontSize: 14, lineHeight: 1.5, margin: "0 0 20px" }}>
              Fingerprint slot management is restricted to an authenticated daycare administrator.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <Button onClick={() => { window.location.assign("/admin/login"); }}>
                Sign in as Daycare Admin
              </Button>
              <Button variant="quiet" onClick={() => { window.location.assign("/"); }}>
                Home
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="ankelba-portal" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fffcf7", padding: 24 }}>
        <div style={{ maxWidth: 460, width: "100%", textAlign: "center" }}>
          <Card className="">
            <h1 style={{ fontSize: 22, color: "#0f2438", margin: "0 0 8px" }}>Administrator Access Only</h1>
            <p style={{ color: "#475569", fontSize: 14, lineHeight: 1.5, margin: "0 0 20px" }}>
              Your current account role ({user.role}) does not have permission to manage fingerprint slots.
            </p>
            <Button variant="secondary" onClick={() => { window.location.assign("/admin/dashboard"); }}>
              Return to Portal
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const ready = scannerStatus === "ready";
  const hardwareOccupied = new Set(biometricSerial.getOccupiedHardwareSlots());
  const visibleCount = showAllSlots ? capacity : 30;
  const freeCount = capacity - occupiedSlots.length;
  const occupiedSet = new Set(occupiedSlots);

  return (
    <div className="ankelba-portal" style={{ minHeight: "100vh", background: "#fffcf7", padding: "28px 20px" }}>
      <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ margin: 0, fontSize: 24, color: "#0f2438" }}>Fingerprint Slot Management</h1>
              <Badge value="Admin Tool" tone="neutral" />
            </div>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#475569" }}>
              Signed in as <strong>{user.name}</strong> ({user.email}) · Daycare #{user.daycare_id}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {biometricSerial.isSupported() ? (
              <Button variant={ready ? "secondary small" : "primary small"} disabled={busy} onClick={handleConnect}>
                {ready ? "Disconnect R307S" : scannerStatus === "connecting" ? "Connecting..." : "Connect USB Scanner"}
              </Button>
            ) : (
              <Badge value="Web Serial requires Chrome/Edge on localhost/HTTPS" tone="neutral" />
            )}
            <Button variant="quiet small" onClick={() => { window.location.assign("/admin/biometric"); }}>
              Back to Admin Portal
            </Button>
          </div>
        </div>

        {/* Metrics Summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
          <Card className="">
            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>Existing DB Slots</span>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#0f2438", marginTop: 4 }}>{occupiedSlots.length}</div>
            <span style={{ fontSize: 12.5, color: "#475569" }}>
              {occupiedSlots.length ? occupiedSlots.map((s) => `#${s}`).join(", ") : "None linked"}
            </span>
          </Card>
          <Card className="">
            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>Free DB Slots</span>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#047857", marginTop: 4 }}>{freeCount}</div>
            <span style={{ fontSize: 12.5, color: "#475569" }}>Out of {capacity} capacity</span>
          </Card>
          <Card className="">
            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>Next Free Slot</span>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#0f2438", marginTop: 4 }}>{nextSlot ? `#${nextSlot}` : "Full"}</div>
            <span style={{ fontSize: 12.5, color: "#475569" }}>Suggested on next enroll</span>
          </Card>
          <Card className="">
            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>Physical Sensor</span>
            <div style={{ fontSize: 26, fontWeight: 700, color: ready ? "#047857" : "#64748B", marginTop: 4 }}>
              {ready ? (templateCount ?? "0") : "Offline"}
            </div>
            <span style={{ fontSize: 12.5, color: "#475569" }}>
              {ready ? "Templates on R307S flash" : "Connect scanner to inspect"}
            </span>
          </Card>
        </div>

        {error && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", padding: "12px 14px", borderRadius: 10, fontSize: 13.5 }}>
            <strong>Error: </strong>{error}
          </div>
        )}
        {statusMessage && (
          <div style={{ background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46", padding: "12px 14px", borderRadius: 10, fontSize: 13.5 }}>
            {statusMessage}
          </div>
        )}

        {/* Controls Card */}
        <Card className="">
          <h2 style={{ margin: "0 0 12px", fontSize: 17, color: "#0f2438" }}>Sensor &amp; Slot Reset Controls</h2>
          <div style={{ marginBottom: 12, maxWidth: 340 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, fontWeight: 600, color: "#0f2438" }}>
              Administrator password (required when resetting DB links)
              <PasswordInput
                value={adminPassword}
                disabled={busy}
                placeholder="Enter admin password"
                onChange={(e) => setAdminPassword(e.target.value)}
                style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13.5, background: "#ffffff" }}
              />
            </label>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 600, color: "#0f2438" }}>
              Slot #
              <input
                type="number"
                min={1}
                max={capacity}
                value={targetSlotInput}
                disabled={busy}
                onChange={(e) => setTargetSlotInput(e.target.value)}
                style={{ width: 76, padding: "6px 8px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
              />
            </label>
            <Button
              variant="danger small"
              disabled={busy || (!ready && !occupiedSet.has(Number(targetSlotInput)))}
              onClick={() => void clearHardwareSlot(Number(targetSlotInput))}
            >
              Clear Slot #{targetSlotInput || "?"}
            </Button>
            <Button variant="secondary small" disabled={busy || !ready} onClick={() => void handleScanCheck()}>
              Scan Finger to Find Slot
            </Button>
            <Button variant="quiet small" disabled={busy || !ready} onClick={() => void handleRefreshHardware()}>
              Refresh Hardware Status
            </Button>
            <Button variant="secondary small" disabled={busy || !ready} onClick={() => void clearUnlinkedSlots()}>
              Clear Unlinked Hardware Slots (1–20)
            </Button>
            <Button variant="danger small" disabled={busy} onClick={() => void resetAllTestSlots()}>
              Reset All (DB + Slots 1–20)
            </Button>
          </div>

          {scannedSlot !== null && (
            <div style={{ marginTop: 12, padding: "10px 12px", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13.5 }}>
              <span>Scanned finger resides on hardware slot <strong>#{scannedSlot}</strong>.</span>
              <Button variant="danger small" disabled={busy || !ready} onClick={() => void clearHardwareSlot(scannedSlot)}>
                Clear Slot #{scannedSlot}
              </Button>
            </div>
          )}
        </Card>

        {/* Slot Map Grid */}
        <Card className="">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, color: "#0f2438" }}>Slot Map (Existing &amp; Free Slots)</h2>
              <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748B" }}>
                Click any slot number to select it for clearing. Showing slots 1–{visibleCount}.
              </p>
            </div>
            <Button variant="quiet small" onClick={() => setShowAllSlots((v) => !v)}>
              {showAllSlots ? "Show First 30 Slots" : `Show All ${capacity} Slots`}
            </Button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(115px, 1fr))", gap: 8 }}>
            {Array.from({ length: visibleCount }, (_, idx) => idx + 1).map((slot) => {
              const linked = enrollments.find((e) => e.slot_id === slot);
              const hwOnly = !linked && hardwareOccupied.has(slot);
              const selected = Number(targetSlotInput) === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setTargetSlotInput(String(slot))}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: 8,
                    cursor: "pointer",
                    border: selected
                      ? "2px solid #0f2438"
                      : linked
                      ? "1px solid #93C5FD"
                      : hwOnly
                      ? "1px solid #FCD34D"
                      : "1px solid #BBF7D0",
                    background: linked ? "#EFF6FF" : hwOnly ? "#FFFBEB" : "#F0FDF4",
                    color: "#0f2438",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                    <span>#{slot}</span>
                    <span style={{ fontSize: 11, color: linked ? "#1D4ED8" : hwOnly ? "#B45309" : "#047857" }}>
                      {linked ? "Existing" : hwOnly ? "Hardware" : "Free"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "#475569", marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {linked ? linked.guardian_name : hwOnly ? "Unlinked on sensor" : "Available"}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Active DB Enrollments Table */}
        <Card className="">
          <h2 style={{ margin: "0 0 12px", fontSize: 17, color: "#0f2438" }}>Existing Biometric Enrollments (This Daycare)</h2>
          {enrollments.length === 0 ? (
            <p style={{ margin: 0, color: "#64748B", fontSize: 14 }}>No active guardian fingerprint enrollments in this daycare database.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #eae6dc", textAlign: "left", color: "#64748B" }}>
                    <th style={{ padding: "8px 10px" }}>Slot #</th>
                    <th style={{ padding: "8px 10px" }}>Guardian</th>
                    <th style={{ padding: "8px 10px" }}>Child</th>
                    <th style={{ padding: "8px 10px" }}>Enrolled At</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((entry) => (
                    <tr key={`${entry.guardian_link_id}-${entry.slot_id}`} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px", fontWeight: 700, color: "#0f2438" }}>#{entry.slot_id}</td>
                      <td style={{ padding: "10px" }}>{entry.guardian_name}</td>
                      <td style={{ padding: "10px", color: "#475569" }}>{entry.child_name || "—"}</td>
                      <td style={{ padding: "10px", color: "#64748B" }}>
                        {entry.enrolled_at ? new Date(entry.enrolled_at).toLocaleString() : "—"}
                      </td>
                      <td style={{ padding: "10px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <Button variant="quiet small" disabled={busy} onClick={() => void revokeDbOnly(entry)}>
                            Reset DB Link
                          </Button>
                          {ready && (
                            <Button variant="danger small" disabled={busy} onClick={() => void clearHardwareSlot(entry.slot_id, true)}>
                              Reset DB + Hardware #{entry.slot_id}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
