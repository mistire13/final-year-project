import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Row, initials, label, exportCsv } from "./model";
import { motion, useReducedMotion, useAnimate } from "motion/react";
import { prepareImageUpload } from "./imageUpload";
import { useLanguage } from "../context/LanguageContext";
const paths: Record<string, string> = {
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  chart: "M4 20V10m8 10V4m8 16v-7",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-7a4 4 0 0 1 0 8m1 3a4 4 0 0 1 4 4v2",
  child: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 9h.01M16 9h.01M8 14q4 5 8 0",
  desk: "M3 10h18v5H3Zm2 5v6m14-6v6M7 10V4h10v6",
  check: "m5 12 4 4 10-10",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v6l4 2",
  shield: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Zm-4 9 3 3 5-6",
  calendar: "M4 5h16v16H4ZM8 2v6m8-6v6M4 11h16",
  file: "M5 3h10l4 4v14H5Zm4 7h6m-6 4h6m-6 4h4",
  heart: "M12 20S1 13 3 7c2-6 8-4 9 0 1-4 7-6 9 0 2 6-9 13-9 13Z",
  message: "M3 4h18v13H9l-6 4Z",
  store: "M4 8h16l-2-5H6ZM5 8v13h14V8M9 21v-8h6v8",
  audit: "M5 3h14v18H5Zm4 5h6m-6 4h6m-6 4h6",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  close: "m6 6 12 12M6 18 18 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  logout: "M9 4H4v16h5m4-8h8m-4-4 4 4-4 4",
  download: "M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5",
  refresh: "M20 7V3m0 4h-4M4 17v4m0-4h4M4 9a8 8 0 0 1 14-4m2 10a8 8 0 0 1-14 4",
  bell: "M5 17h14l-2-4V9a5 5 0 0 0-10 0v4Zm5 3h4",
  leaf: "M20 3C7 1 1 11 8 17 14 22 22 15 20 3ZM5 21l10-12",
  phone: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
  building: "M3 21h18M3 7v14M21 7v14M6 7V3h12v4M9 7v2m0 4v2m0 4v2m6-12v2m0 4v2m0 4v2",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  briefcase: "M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2",
  award: "M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm0 0v7l3.5-2 3.5 2V15m-14 0v7l3.5-2 3.5 2V15",
  smartphone: "M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 16h.01",
  alert: "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4m0 4h.01",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 0c-2.5 3-4 7-4 10s1.5 7 4 10m0-20c2.5 3 4 7 4 10s-1.5 7-4 10M2 12h20",
  sparkles: "m12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1z",
  rocket: "M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09zM12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-3.05 11a22.77 22.77 0 0 1-3.95 2z",
  bot: "M12 8V4H8m4 0h4m-4 4a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5a4 4 0 0 1 4-4zm-6 6h2m12 0h2M9 13v2m6-2v2",
  lock: "M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-12 0V7a5 5 0 0 1 10 0v4",
  key: "m21 2-2 2m-1.5 1.5L14 9l-1.5-1.5-2 2 1.5 1.5L9 14l-1.5-1.5-2 2 1.5 1.5-3.5 3.5a2.12 2.12 0 0 0 3 3L10 19l1.5 1.5 2-2-1.5-1.5 3-3 1.5 1.5 2-2-1.5-1.5 3.5-3.5a2.12 2.12 0 0 0 0-3z",
  fingerprint: "M12 2A10 10 0 0 0 2 12c0 3.5 1.8 6.6 4.6 8.4M12 6a6 6 0 0 0-6 6c0 2.1 1.1 3.9 2.7 5M12 10a2 2 0 0 0-2 2c0 .7.4 1.3.9 1.7M12 14v7M16 10a4 4 0 0 1 4 4c0 2.4-1.2 4.6-3.1 6M19.5 7.5A8 8 0 0 1 20 12",
  zap: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zm11-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22",
  bag: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18m-5 4a4 4 0 0 1-8 0",
  edit: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
  clipboard: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2m2-2h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z",
  checkCircle: "m9 12 2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m14-7-5-5-5 5m5-5v12",
  image: "M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm12.5 9-6-6-8 8",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.file} />
    </svg>
  );
}
export function Button({
  children,
  icon,
  onClick,
  variant = "",
  disabled = false,
  type = "button",
  style,
  className = "",
  title,
}: {
  children: ReactNode;
  icon?: string;
  onClick?: () => void;
  variant?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  style?: React.CSSProperties;
  className?: string;
  title?: string;
}) {
  return (
    <motion.button whileHover={disabled ? undefined : { y: -1 }} whileTap={disabled ? undefined : { scale: .98 }}
      type={type}
      className={`p-button ${variant} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled}
      style={style}
      title={title}
    >
      {icon && <Icon name={icon} size={17} />} {children}
    </motion.button>
  );
}
export function PasswordInput({ style, className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const { dict } = useLanguage();
  const [visible, setVisible] = useState(false);
  return (
    <div
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        width: "100%",
        minWidth: 0,
        marginBottom: style?.marginBottom,
      }}
    >
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={className}
        style={{
          ...style,
          width: "100%",
          minWidth: 0,
          flex: 1,
          paddingRight: 42,
          marginBottom: 0,
          boxSizing: "border-box",
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={props.disabled}
        aria-label={visible ? dict.portal.ui.hidePassword : dict.portal.ui.showPassword}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
        style={{
          position: "absolute",
          right: 10,
          top: "50%",
          transform: "translateY(-50%)",
          background: "transparent",
          border: "none",
          padding: 6,
          cursor: "pointer",
          color: visible ? "#1e293b" : "#8a94a0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 6,
          zIndex: 2,
        }}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={19} />
      </button>
    </div>
  );
}

const BADGE_TONE_ALIASES: Record<string, string> = {
  success: "green",
  warning: "gold",
  amber: "gold",
  danger: "red",
  error: "red",
  info: "blue",
};

export function Badge({ value, tone }: { value: unknown; tone?: string }) {
  const text = String(value ?? "unknown");
  const resolvedTone = tone ? BADGE_TONE_ALIASES[tone] || tone : undefined;
  return (
    <span
      className={
        "p-badge " +
        (resolvedTone ||
          ([
            "active",
            "checkin",
            "paid",
            "complete",
            "success",
            "on_duty",
            "approved",
          ].includes(text)
            ? "green"
            : ["absent", "high", "failed", "inactive", "revoked"].includes(text)
              ? "red"
              : [
                "pending",
                "placed",
                "waitlist",
                "scheduled",
                "unpaid",
                "manual_fallback",
              ].includes(text)
                ? "gold"
                : "neutral"))
      }
    >
      {label(
        text === "checkin"
          ? "present"
          : text === "checkout"
            ? "collected"
            : text,
      )}
    </span>
  );
}
export function Person({ name, sub, photo }: { name: string; sub?: string; photo?: string }) {
  const { dict } = useLanguage();
  return (
    <div className="p-person">
      <span className={`p-avatar${photo ? " p-avatar-photo" : ""}`}>
        {initials(name || "?")}
        {photo && <img src={photo} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
      </span>
      <span>
        <strong>{name || dict.portal.pages.unassigned}</strong>
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}
export function Card({
  children,
  className = "",
  title,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  action?: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section initial={reduce ? false : { opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className={"p-card " + className}>
      {(title || action) && (
        <div className="p-card-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </motion.section>
  );
}
export function Empty({
  title,
  text,
}: {
  title?: string;
  text?: string;
}) {
  const { dict } = useLanguage();
  return (
    <div className="p-empty">
      <Icon name="leaf" size={32} />
      <h3>{title ?? dict.portal.ui.emptyTitle}</h3>
      <p>{text ?? dict.portal.ui.emptyText}</p>
    </div>
  );
}
export type Column = {
  key: string;
  title: string;
  render?: (row: Row) => ReactNode;
};
export function Table({
  rows,
  columns,
  pageSize = 8,
}: {
  rows: Row[];
  columns: Column[];
  pageSize?: number;
}) {
  const { dict } = useLanguage();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: "", direction: 1 });
  useEffect(() => setPage(1), [rows.length]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const sorted = [...rows].sort((a, b) =>
    sort.key
      ? String(a[sort.key] ?? "").localeCompare(
        String(b[sort.key] ?? ""),
        undefined,
        { numeric: true },
      ) * sort.direction
      : 0,
  );
  return (
    <>
      <div className="p-table-wrap" style={{ width: "100%", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <table className="p-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={
                    sort.key === c.key
                      ? sort.direction === 1
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    onClick={() =>
                      setSort({
                        key: c.key,
                        direction: sort.key === c.key ? -sort.direction : 1,
                      })
                    }
                  >
                    {c.title}
                    {sort.key === c.key
                      ? sort.direction === 1
                        ? " ↑"
                        : " ↓"
                      : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted
              .slice((current - 1) * pageSize, current * pageSize)
              .map((row) => (
                <tr key={row.id}>
                  {columns.map((c) => (
                    <td key={c.key}>
                      {c.render ? c.render(row) : label(row[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!rows.length ? (
        <Empty title={dict.portal.ui.noMatchesTitle} text={dict.portal.ui.noMatchesText} />
      ) : (
        <div className="p-pagination">
          <span>
            {(current - 1) * pageSize + 1}–
            {Math.min(current * pageSize, rows.length)} {dict.portal.ui.ofCount} {rows.length}
            <Button variant="quiet" icon="download" onClick={() => downloadRecords(sorted)}>{dict.portal.ui.exportResults}</Button>
          </span>
          <div>
            <Button
              variant="quiet"
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
            >
              {dict.portal.ui.previous}
            </Button>
            <span>
              {current} / {pages}
            </span>
            <Button
              variant="quiet"
              disabled={current >= pages}
              onClick={() => setPage(current + 1)}
            >
              {dict.portal.ui.next}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
export function Modal({
  title,
  children,
  onClose,
  closeDisabled = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  closeDisabled?: boolean;
}) {
  const { dict } = useLanguage();
  const [ref, animate] = useAnimate<HTMLDialogElement>();
  const reduce = useReducedMotion();
  const closing = useRef(false);
  const close = async () => {
    if (closing.current || closeDisabled) return;
    closing.current = true;
    if (!reduce && ref.current) await animate(ref.current, { opacity: 0, transform: "translateY(8px) scale(.99)" }, { duration: .14 });
    onClose();
  };
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    if (!reduce && el) void animate(el, { opacity: [0, 1], transform: ["translateY(12px) scale(.98)", "translateY(0) scale(1)"] }, { duration: .22 });
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="p-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        void close();
      }}
    >
      <div className="p-dialog-head">
        <div>
          <h2>{title}</h2>
        </div>
        <button
          className="p-icon-button"
          aria-label={dict.portal.ui.closeDialog}
          disabled={closeDisabled}
          onClick={() => void close()}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export type FieldSpec = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  wide?: boolean;
  hint?: string;
  min?: string;
  max?: string;
  step?: string;
  allowUrl?: boolean;
};
export function openDataUrlSafe(dataUrl?: string | null, fileName = "document") {
  if (!dataUrl) return;
  try {
    if (dataUrl.startsWith("data:")) {
      const parts = dataUrl.split(",");
      const mime = parts[0].match(/:(.*?);/)?.[1] || "application/octet-stream";
      const bstr = atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, "_blank");
      if (!win) {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.target = "_blank";
        a.download = fileName;
        a.click();
      }
      return;
    }
    window.open(dataUrl, "_blank");
  } catch {
    window.open(dataUrl, "_blank");
  }
}

export function ImageDropzone({
  value,
  onChange,
  disabled,
  hint,
  promptTitle,
  promptSubtitle,
  icon = "upload",
  circlePreview = false,
  allowPdf = false,
  label = "",
  allowUrl = false,
  onProcessingChange,
}: {
  value?: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  hint?: string;
  promptTitle?: string;
  promptSubtitle?: string;
  icon?: string;
  circlePreview?: boolean;
  allowPdf?: boolean;
  label?: string;
  allowUrl?: boolean;
  onProcessingChange?: (processing: boolean) => void;
}) {
  const { dict } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [optimizing, setOptimizing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const processingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    if (!file || disabled || processingRef.current) return;
    processingRef.current = true;
    setUploadError("");
    setOptimizing(true);
    onProcessingChange?.(true);
    try {
      onChange(await prepareImageUpload(file, allowPdf));
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : dict.portal.ui.processFileError);
    } finally {
      processingRef.current = false;
      setOptimizing(false);
      onProcessingChange?.(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || optimizing) return;
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (disabled || optimizing) return;
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/") || (allowPdf && items[i].type === "application/pdf")) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            processFile(file);
            return;
          }
        }
      }
    }
  };

  const isPdf = !!value && (value.startsWith("data:application/pdf") || value.toLowerCase().endsWith(".pdf"));

  return (
    <div className="p-image-upload-wrapper" onPaste={handlePaste}>
      {label && <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--navy)", marginBottom: 4 }}>{label}</label>}
      <input
        ref={fileInputRef}
        type="file"
        aria-label={label || dict.portal.ui.uploadAria}
        accept={allowPdf ? "image/png,image/jpeg,image/webp,image/gif,application/pdf" : "image/png,image/jpeg,image/webp,image/gif"}
        style={{ display: "none" }}
        disabled={disabled || optimizing}
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            processFile(e.target.files[0]);
            e.target.value = "";
          }
        }}
      />
      {value ? (
        <div className="p-image-preview-card">
          <div
            className="p-image-thumb"
            style={circlePreview ? { borderRadius: "50%", width: 68, height: 68 } : {}}
          >
            {isPdf ? (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: "#EFF6FF",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#1D4ED8",
                  fontWeight: 700,
                  fontSize: 11,
                  gap: 2,
                }}
              >
                <Icon name="file" size={24} />
                <span>{dict.portal.ui.pdfDocBadge}</span>
              </div>
            ) : (
              <img src={value} alt="Preview" style={circlePreview ? { borderRadius: "50%" } : {}} />
            )}
          </div>
          <div className="p-image-preview-info">
            <div className="p-image-ready-badge">
              <Icon name="checkCircle" size={15} />
              <span>{isPdf ? dict.portal.ui.docAttached : dict.portal.ui.imgAttached}</span>
            </div>
            <div className="p-image-actions">
              <button
                type="button"
                className="p-btn-sm p-btn-secondary"
                disabled={disabled || optimizing}
                onClick={() => fileInputRef.current?.click()}
              >
                {isPdf ? dict.portal.ui.changeDoc : dict.portal.ui.changePhoto}
              </button>
              <button
                type="button"
                className="p-btn-sm p-btn-secondary"
                onClick={() => openDataUrlSafe(value, isPdf ? "document.pdf" : "document_image.jpg")}
              >
                {dict.portal.ui.viewFile}
              </button>
              <button
                type="button"
                className="p-btn-sm p-btn-danger"
                disabled={disabled || optimizing}
                onClick={() => {
                  onChange("");
                  setUrlDraft("");
                  setUploadError("");
                }}
              >
                {dict.portal.ui.remove}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`p-dropzone ${isDragging ? "p-dropzone-active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => !disabled && !optimizing && fileInputRef.current?.click()}
          role="button"
          aria-disabled={disabled || optimizing}
          tabIndex={disabled || optimizing ? -1 : 0}
          onKeyDown={(e) => {
            if (!disabled && !optimizing && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <div className="p-dropzone-icon">
            <Icon name={optimizing ? "refresh" : icon} size={24} />
          </div>
          <div className="p-dropzone-prompt">
            {optimizing ? (
              <strong>{dict.portal.ui.optimizingFile}</strong>
            ) : (
              <>
                <strong>
                  {promptTitle || (
                    <>{dict.portal.ui.dropImagePrefix} <span>{dict.portal.ui.browseFiles}</span></>
                  )}
                </strong>
                <p>{promptSubtitle || (allowPdf ? dict.portal.ui.dropSubPdf : dict.portal.ui.dropSubImg)}</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Optional fallback link to paste URL */}
      {allowUrl && (
        <div className="p-url-toggle-bar">
          {!showUrlInput && !value && (
            <button
              type="button"
              className="p-link-btn"
              onClick={() => setShowUrlInput(true)}
            >
              {dict.portal.ui.pasteWebLink}
            </button>
          )}
          {showUrlInput && (
            <div className="p-url-input-row">
              <input
                type="url"
                placeholder="https://example.com/product.jpg"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (urlDraft.trim()) {
                      onChange(urlDraft.trim());
                      setShowUrlInput(false);
                    }
                  }
                }}
              />
              <button
                type="button"
                className="p-btn-sm"
                onClick={() => {
                  if (urlDraft.trim()) {
                    onChange(urlDraft.trim());
                    setShowUrlInput(false);
                  }
                }}
              >
                {dict.portal.ui.apply}
              </button>
              <button
                type="button"
                className="p-btn-sm p-btn-secondary"
                onClick={() => setShowUrlInput(false)}
              >
                {dict.portal.ui.cancel}
              </button>
            </div>
          )}
        </div>
      )}
      {optimizing && <small role="status" className="p-field-hint">{dict.portal.ui.preparingFileWait}</small>}
      {uploadError && <div role="alert" className="p-error">{uploadError}</div>}
      {hint && <small className="p-field-hint">{hint}</small>}
    </div>
  );
}

export function RecordForm({
  fields,
  initial = {},
  onSave,
  onCancel,
  busy,
  error,
  submit,
}: {
  fields: FieldSpec[];
  initial?: Record<string, any>;
  onSave: (values: Record<string, any>) => void;
  onCancel: () => void;
  busy: boolean;
  error: string;
  submit?: string;
}) {
  const { dict } = useLanguage();
  const [values, setValues] = useState(initial);
  const processingFields = useRef(new Set<string>());
  const [processing, setProcessing] = useState(false);
  const trackProcessing = (key: string, pending: boolean) => {
    if (pending) processingFields.current.add(key);
    else processingFields.current.delete(key);
    setProcessing(processingFields.current.size > 0);
  };
  const change = (key: string, value: any) =>
    setValues((old) => ({ ...old, [key]: value }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || processingFields.current.size > 0) return;
        const submitted = new FormData(e.currentTarget);
        void Promise.resolve(
          onSave(
            Object.fromEntries(
              fields.map((field) => [
                field.key,
                field.type === "image" || field.type === "document"
                  ? values[field.key] ?? ""
                  : field.type === "checkbox"
                    ? submitted.has(field.key)
                    : submitted.get(field.key) ?? values[field.key] ?? "",
              ]),
            ),
          ),
        ).catch(() => {});
      }}
    >
      <div className="p-form-grid">
        {fields.map((field) => (
          <label
            key={field.key}
            className={
              (field.wide ? "wide " : "") +
              (field.type === "checkbox" ? "p-check-field" : "")
            }
          >
            <span>
              {field.label}
              {field.required ? " *" : ""}
            </span>
            {field.type === "image" || field.type === "document" ? (
              <ImageDropzone
                value={values[field.key]}
                onChange={(val) => change(field.key, val)}
                disabled={busy}
                onProcessingChange={(pending) => trackProcessing(field.key, pending)}
                hint={field.hint}
                allowPdf={field.type === "document"}
                allowUrl={field.type !== "document" && field.allowUrl !== false}
                promptTitle={field.type === "document" ? dict.portal.ui.choosePdfOrImg : undefined}
              />
            ) : field.type === "select" ? (
              <select
                name={field.key}
                required={field.required}
                value={values[field.key] ?? ""}
                onChange={(e) => change(field.key, e.target.value)}
              >
                <option value="">{dict.portal.ui.selectOption}</option>
                {field.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea
                name={field.key}
                required={field.required}
                rows={4}
                value={values[field.key] ?? ""}
                onInput={(e) => change(field.key, e.currentTarget.value)}
                onChange={(e) => change(field.key, e.target.value)}
              />
            ) : field.type === "checkbox" ? (
              <input
                type="checkbox"
                name={field.key}
                checked={!!values[field.key]}
                onChange={(e) => change(field.key, e.target.checked)}
              />
            ) : field.type === "password" ? (
              <PasswordInput name={field.key} required={field.required} disabled={busy}
                autoComplete="new-password" value={values[field.key] ?? ""}
                onInput={e => change(field.key, e.currentTarget.value)}
                onChange={e => change(field.key, e.target.value)} />
            ) : (
              <input
                type={field.type || "text"}
                name={field.key}
                onInput={(e) => change(field.key, e.currentTarget.value)}
                autoComplete={
                  field.type === "password" ? "new-password" : "off"
                }
                required={field.required}
                min={field.min}
                max={field.max}
                step={field.step ?? (field.type === "number" ? "any" : undefined)}
                value={values[field.key] ?? ""}
                onChange={(e) => change(field.key, e.target.value)}
              />
            )}{" "}
            {field.type !== "image" && field.hint && <small>{field.hint}</small>}
          </label>
        ))}
      </div>
      {error && (
        <div role="alert" className="p-error">
          {error}
        </div>
      )}
      <div className="p-dialog-footer">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {dict.portal.ui.cancel}
        </Button>
        <Button type="submit" disabled={busy || processing}>
          {busy ? dict.portal.ui.saving : processing ? dict.portal.ui.preparingFileShort : (submit ?? dict.portal.ui.saveChanges)}
        </Button>
      </div>
    </form>
  );
}

export function downloadRecords(rows: Row[], filename = 'ankelba-records') {
  if (!rows || rows.length === 0) return;
  const excludeKeys = new Set(['password', 'password_hash', 'token', 'secret', 'auth_state']);
  const keys = [...new Set(rows.flatMap(row => Object.keys(row)))].filter(k => !excludeKeys.has(k));
  const formatCell = (val: unknown) => {
    if (val == null) return '';
    if (typeof val === 'string' && val.startsWith('data:') && val.length > 500) {
      return val.startsWith('data:application/pdf') ? '[Attached PDF]' : '[Attached document]';
    }
    if (Array.isArray(val)) {
      return val.map(item => (typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item))).join('; ');
    }
    if (typeof val === 'object') {
      return JSON.stringify(val);
    }
    return String(val);
  };
  const blob = new Blob(['\uFEFF' + exportCsv(keys, rows.map(row => keys.map(key => formatCell(row[key]))))], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
