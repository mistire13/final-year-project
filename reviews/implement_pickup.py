from pathlib import Path
root=Path(__file__).resolve().parent.parent
def edit(path,old,new):
 p=root/path; s=p.read_text(encoding='utf-8'); assert old in s,path; p.write_text(s.replace(old,new),encoding='utf-8')
edit('backend/src/modules/portal/portal.routes.js',"identity_confirmed:Joi.boolean().valid(true).when('method',{is:'manual',then:Joi.required(),otherwise:Joi.optional()})", "identity_confirmed:Joi.boolean().valid(true).required(),photo_confirmed:Joi.boolean().valid(true).when('method',{is:'biometric',then:Joi.required(),otherwise:Joi.forbidden()}),photo_revision:Joi.string().pattern(/^[a-f0-9]{64}$/).when('method',{is:'biometric',then:Joi.required(),otherwise:Joi.forbidden()}),id_confirmed:Joi.boolean().valid(true).when('method',{is:'manual',then:Joi.required(),otherwise:Joi.forbidden()})")
edit('backend/src/modules/portal/portal.routes.js',"reason:Joi.string().trim().min(12).max(1000).required()", "reason:Joi.string().trim().min(12).max(1000).when('method',{is:'manual',then:Joi.required(),otherwise:Joi.optional()})")
edit('frontend/src/portal/Portal.web.tsx','if (values.method === "biometric") throw Error(isAm ? "የማንነት ማረጋገጫውን ያጠናቅቁ።" : "Complete the independent identity check before pickup.");\n        {', 'const isBiometric = values.method === "biometric";\n        if (!isBiometric) {')
edit('frontend/src/portal/Portal.web.tsx','method: "manual",\n          identity_confirmed: true,\n          reason: values.reason.trim(),', 'method: isBiometric ? "biometric" : "manual",\n          identity_confirmed: values.identity_confirmed === true,\n          ...(isBiometric ? {slot_id: values.slot_id, photo_confirmed: values.photo_confirmed, photo_revision: values.photo_revision} : {id_confirmed: values.id_confirmed, reason: values.reason.trim()}),')
edit('frontend/src/portal/Portal.web.tsx','result: "manual_fallback",','result: isBiometric ? "success" : "manual_fallback",')
edit('frontend/src/portal/Portal.web.tsx','      setModal(null);\n    } catch (error: any)', '      if (kind !== "pickup") setModal(null);\n    } catch (error: any)')

p=root/'frontend/src/portal/PickupVerification.web.tsx'; s=p.read_text(encoding='utf-8')
s=s.replace('slotId: number } | null','slotId: number; photo_url?: string; photo_revision?: string; relationship?: string } | null')
s=s.replace('  const pending = useRef(false);','  const [photoLoaded, setPhotoLoaded] = useState(false);\n  const [saved, setSaved] = useState(false);\n  const pending = useRef(false);')
s=s.replace('        relationship: g.relationship ||', '        photo_url: data.users.find((u) => u.id === g.user_id)?.photo_url,\n        relationship: g.relationship ||')
s=s.replace('        relationship: g.relationship,','        photo_url: g.photo_url,\n        relationship: g.relationship,')
s=s.replace('      setMatchedGuardian(null);\n      setConfirmed(false);','      setMatchedGuardian(null);\n      setPhotoLoaded(false);\n      setConfirmed(false);')
s=s.replace('setMatchedGuardian({ id: check.candidate.id, name: check.candidate.name, slotId: result.slotId });','setMatchedGuardian({ ...check.candidate, slotId: result.slotId });\n      setGuardianKey(`user:${check.candidate.id}`);')
start=s.index('  const complete = () =>'); s=s[:start]+'''  const photoMode = mode === "fingerprint";
  const adult = photoMode ? matchedGuardian : adults.find(a => a.key === guardianKey);
  const canConfirm = confirmed && (photoMode
    ? !!matchedGuardian && !!matchedGuardian.photo_revision && photoLoaded
    : manualApproved && reason.trim().length >= 12);
  const complete = () => run(async () => {
    if (saved || !canConfirm) throw Error(isAm ? "የማንነት ማረጋገጫውን ያጠናቅቁ።" : "Complete the identity check before pickup.");
    await onSave(photoMode ? {
      method: "biometric", guardian_key: `user:${matchedGuardian!.id}`, slot_id: matchedGuardian!.slotId,
      identity_confirmed: true, photo_confirmed: true, photo_revision: matchedGuardian!.photo_revision,
    } : {method: "manual", guardian_key: guardianKey, identity_confirmed: true, id_confirmed: true, reason: reason.trim()});
    if (mounted.current) setSaved(true);
  });
  const switchMode = (next: "manual" | "fingerprint") => {
    setMode(next); setConfirmed(false); setReason(""); setError("");
    if (next === "fingerprint") { setMatchedGuardian(null); setPhotoLoaded(false); setFingerprintState("idle"); }
  };
  if (saved) return <section className="p-pickup-success" role="status" aria-live="polite">
    <svg className="p-pickup-check" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M17 33l10 10 21-23"/></svg>
    <h2>{preview ? (isAm ? "የቅድመ እይታ ማረጋገጫ" : "Preview checkout") : (isAm ? "መውሰድ ተረጋግጧል" : "Pickup confirmed")}</h2>
    <p>{row.full_name} · {adult?.name}</p>
    <p>{isAm ? "የመውሰድ መዝገቡ ተቀምጧል።" : "The checkout record has been saved."}</p>
    <Button onClick={onClose}>{isAm ? "ተጠናቋል" : "Done"}</Button>
  </section>;
  return <section className="p-pickup-verify" aria-label={isAm ? "መውሰድ ያረጋግጡ" : "Confirm child pickup"}>
    <div className="p-desk-tabs" aria-label="Verification method">
      <Button variant={photoMode ? "primary" : "secondary"} disabled={busy} onClick={() => switchMode("fingerprint")}>{isAm ? "አሻራ እና ፎቶ" : "Fingerprint + photo"}</Button>
      <Button variant={!photoMode ? "primary" : "secondary"} disabled={busy} onClick={() => switchMode("manual")}>{isAm ? "በእጅ የመታወቂያ ፍተሻ" : "Manual ID check"}</Button>
    </div>
    {error && <div className="p-error" role="alert">{error}</div>}
    {!adults.length && <p role="alert">{isAm ? "የተፈቀደ አሳዳጊ የለም።" : "No approved adult. Ask the administrator to review this child's guardians."}</p>}
    {photoMode && !matchedGuardian && <div className="p-verification-state" role="status" aria-live="polite">
      <Icon name="fingerprint" size={40}/><p>{prompt}</p>
      <p>{isAm ? "ስካነር ከሌለ በእጅ የመታወቂያ ፍተሻን ይምረጡ።" : "No scanner? Choose Manual ID check."}</p>
      {status !== "ready" && <Button variant="secondary" disabled={busy || preview} onClick={() => void run(async () => { if (!await biometricSerial.requestPort()) throw Error(isAm ? "ስካነሩን ያገናኙ።" : "Connect the scanner or use Manual ID check."); })}>{isAm ? "ስካነር አገናኝ" : "Connect scanner"}</Button>}
      <Button disabled={busy || preview || status !== "ready" || !adults.length} onClick={scan}>{busy ? (isAm ? "በመቃኘት ላይ…" : "Scanning…") : (isAm ? "አሻራ ቃኝ" : "Scan fingerprint")}</Button>
    </div>}
    {!photoMode && <div className="p-manual-check"><label>{isAm ? "የሚወስደው አሳዳጊ" : "Authorized collecting adult"}
      <select value={guardianKey} disabled={busy} onChange={e => {setGuardianKey(e.target.value); setConfirmed(false); setReason(""); setError("");}}>
        <option value="">{isAm ? "አሳዳጊ ይምረጡ" : "Select an approved adult"}</option>
        {adults.map(a => <option key={a.key} value={a.key}>{a.name} · {a.relationship}</option>)}
      </select></label></div>}
    {adult && <div className="p-pickup-review" aria-label={isAm ? "ማንነትን ይፈትሹ" : "Review guardian and child identity"}>
      <h3>{isAm ? "አሳዳጊውን እና ልጁን ያረጋግጡ" : "Check the guardian and child"}</h3>
      <div className="p-pickup-portraits">
        <PickupPortrait key={`adult-${guardianKey}-${adult.photo_url}`} name={adult.name || ""} photo={adult.photo_url} label={isAm ? "የተፈቀደ አሳዳጊ" : "Authorized guardian"} detail={adult.relationship} isAm={isAm} onReady={setPhotoLoaded}/>
        <PickupPortrait key={`child-${row.id}-${row.photo_url}`} name={row.full_name} photo={row.photo_url} label={isAm ? "ልጅ" : "Child"} detail={data.groups.find(g => g.id === row.group_id)?.name} isAm={isAm}/>
      </div>
      {photoMode && !photoLoaded && <p role="status">{isAm ? "የአሳዳጊው ፎቶ ካልታየ በእጅ የመታወቂያ ፍተሻ ይጠቀሙ።" : "The guardian photo must be visible before confirmation. If missing or unavailable, use Manual ID check."}</p>}
      <label className="p-identity-confirm"><input type="checkbox" checked={confirmed} disabled={busy || (photoMode && !photoLoaded)} onChange={e => setConfirmed(e.target.checked)}/>
        <span>{photoMode
          ? (isAm ? "የመጣው ሰው ከተመዘገበው የአሳዳጊ ፎቶ ጋር መመሳሰሉን አረጋግጫለሁ።" : "I compared the adult at the desk with this registered guardian photo and confirm their identity matches.")
          : (isAm ? "መታወቂያውን፣ ሰውየውን እና የተፈቀደውን መዝገብ አመሳክሬያለሁ።" : "I checked the adult's ID against the approved record and compared their appearance with the ID photo and registered photo, when available.")}</span>
      </label>
      {!photoMode && <div className="p-manual-check"><label>{isAm ? "የማረጋገጫ ማስታወሻ" : "Verification note (required)"}
        <textarea value={reason} disabled={busy} rows={3} maxLength={1000} onChange={e => setReason(e.target.value)} placeholder={isAm ? "የተፈተሸውን መታወቂያ እና ፍተሻ ይግለጹ።" : "Describe the ID and checks performed. Do not enter the full ID number."}/>
        <small>{isAm ? "ቢያንስ 12 ፊደላት።" : "At least 12 characters. If no registered photo is available, record how the ID established identity."}</small>
      </label></div>}
    </div>}
    <footer className="p-desk-action-footer"><Button variant="quiet" disabled={busy} onClick={onClose}>{isAm ? "ተው" : "Cancel"}</Button>
      {photoMode && matchedGuardian && <Button variant="secondary" disabled={busy} onClick={scan}>{isAm ? "እንደገና ቃኝ" : "Scan again"}</Button>}
      <Button disabled={busy || !canConfirm} onClick={complete}>{busy ? (isAm ? "በማስቀመጥ ላይ…" : "Saving checkout…") : (isAm ? "መውሰድ አረጋግጥ" : "Confirm pickup")}</Button>
    </footer>
  </section>;
}

function PickupPortrait({name, photo, label, detail, isAm, onReady}: {name: string; photo?: string; label: string; detail?: string; isAm: boolean; onReady?: (ready: boolean) => void}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { onReady?.(false); }, [photo, onReady]);
  return <figure className="p-pickup-portrait">
    <div className="p-pickup-photo">{photo && !failed
      ? <img src={photo} alt={`${label}: ${name}`} onLoad={() => onReady?.(true)} onError={() => {setFailed(true); onReady?.(false);}}/>
      : <div><Icon name="user" size={42}/><span>{isAm ? "ፎቶ አልተሰጠም" : failed ? "Photo unavailable" : "Photo not provided"}</span></div>}</div>
    <figcaption><small>{label}</small><strong>{name}</strong>{detail && <span>{detail}</span>}</figcaption>
  </figure>;
}
'''
p.write_text(s,encoding='utf-8')

for file in ['reports/ReportsScreen.tsx','reports/ReportsHistoryScreen.tsx']:
 edit('frontend/src/screens/'+file,'source={artwork.reportsChild}', 'source={selectedChild?.photo_url ? {uri: selectedChild.photo_url} : undefined} initials={selectedChild?.full_name?.slice(0, 2)}')
for file in ['profile/ParentProfileScreen.tsx','profile/ProfileScreen.tsx']:
 edit('frontend/src/screens/'+file,'source={artwork.mother}', 'source={user?.photo_url ? {uri: user.photo_url} : undefined} initials={user?.name?.slice(0, 2)}')
edit('frontend/src/screens/messages/MessagesScreen.tsx','photo: isCaregiver ? artwork.caregiver : undefined,','photo: contact.photo_url ? {uri: contact.photo_url} : undefined,')
edit('frontend/src/screens/messages/CaregiverChatScreen.tsx',"source={recipientRole === 'caregiver' ? artwork.caregiver : undefined}", 'source={undefined} initials={recipientName?.slice(0, 2)}')
edit('frontend/src/screens/reports/FullDailyReportScreen.tsx','source={artwork.caregiver}', 'source={undefined} initials={report.caregiver_name?.slice(0, 2)}')
