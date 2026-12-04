/**
 * frontend/src/services/biometricSerial.ts
 * Web Serial API Driver for Arduino Uno R3 + R307S Optical Fingerprint Sensor.
 * Zero-install direct USB communication in Chromium browsers (Chrome, Edge).
 * SRS Refs: FR-BIO-01..10, FR-DESK-04
 */

import { getActiveLocale } from "../i18n";

const serialMsg = (en: string, am: string): string => (getActiveLocale() === "am" ? am : en);
class SerialTimeoutError extends Error {}

export type SerialScannerStatus = "unsupported" | "disconnected" | "connecting" | "ready" | "busy" | "error";

export type ScanPrompt = "PLACE_FINGER" | "REMOVE_FINGER" | "PLACE_SAME_FINGER" | "WAITING";

export interface ScanResult {
  match: boolean;
  slotId?: number;
  confidence?: number;
  error?: string;
}

export interface EnrollResult {
  success: boolean;
  slotId: number;
  error?: string;
}

/** Suggest a database-free slot while retaining slots reported occupied by the sensor. */
export function nextAvailableSlot(occupied: Iterable<number>, capacity = 300): number | null {
  const taken = new Set(occupied);
  for (let slot = 1; slot <= Math.min(capacity, 300); slot++) {
    if (!taken.has(slot)) return slot;
  }
  return null;
}

type StatusListener = (status: SerialScannerStatus, detail?: string) => void;

export class BiometricSerialManager {
  private port: any = null;
  private reader: any = null;
  private readTask: Promise<void> | null = null;
  private closing = false;
  private sensorCapacity: number | null = null;
  private templatesUsed: number | null = null;
  private occupiedHardwareSlots: Set<number> = new Set();
  private status: SerialScannerStatus = "disconnected";
  private lastDetail = "";
  private statusListeners: Set<StatusListener> = new Set();
  private lineBuffer: string = "";
  private pendingLineResolvers: Array<{resolve: (line: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>}> = [];
  private queuedLines: string[] = [];
  private isProcessing = false;

  constructor() {
    if (typeof window !== "undefined" && typeof navigator !== "undefined") {
      if (!("serial" in navigator)) {
        this.status = "unsupported";
      } else {
        const serial = (navigator as any).serial;
        serial?.addEventListener?.("disconnect", (event: any) => {
          if (this.port && (!event?.target || event.target === this.port)) {
            void this.disconnect().catch(() => {});
          }
        });
        serial?.addEventListener?.("connect", () => {
          if (!this.port && !this.closing && this.status !== "connecting") {
            void this.autoConnect().catch(() => {});
          }
        });
      }
    } else {
      this.status = "unsupported";
    }
  }

  public isSupported(): boolean {
    return typeof navigator !== "undefined" && "serial" in navigator;
  }

  public getStatus(): SerialScannerStatus {
    return this.status;
  }

  public getDetail(): string {
    return this.lastDetail;
  }

  public getSlotLimit(): number | null {
    // The current Arduino sketch reserves slot zero and rejects id >= capacity.
    return this.sensorCapacity === null ? null : Math.min(300, this.sensorCapacity - 1);
  }

  public getTemplateCount(): number | null {
    return this.templatesUsed;
  }

  public getOccupiedHardwareSlots(): number[] {
    return Array.from(this.occupiedHardwareSlots).sort((a, b) => a - b);
  }

  public markSlotOccupied(slotId: number): void {
    if (Number.isInteger(slotId) && slotId >= 1) this.occupiedHardwareSlots.add(slotId);
  }

  public markSlotCleared(slotId: number): void {
    this.occupiedHardwareSlots.delete(slotId);
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status, this.lastDetail || undefined);
    return () => this.statusListeners.delete(listener);
  }

  private setStatus(status: SerialScannerStatus, detail?: string) {
    this.status = status;
    if (detail !== undefined) this.lastDetail = detail;
    else if (status === "ready" || status === "disconnected") this.lastDetail = "";
    this.statusListeners.forEach((l) => l(status, detail ?? (this.lastDetail || undefined)));
  }

  /**
   * Automatically attempts to reconnect to an already authorized USB serial device (e.g. on page reload).
   */
  public async autoConnect(): Promise<boolean> {
    if (!this.isSupported() || this.status === "connecting" || this.closing) return false;
    if (this.port) return this.status === "ready";
    this.setStatus("connecting");
    try {
      const ports = await (navigator as any).serial.getPorts();
      if (ports?.length === 1) {
        return await this.openPort(ports[0]);
      }
      if (ports?.length > 1) {
        this.setStatus("disconnected", serialMsg("Select the scanner because multiple serial devices are available.", "ብዙ የዩኤስቢ መሳሪያዎች ስላሉ የጣት አሻራ መሳሪያውን ይምረጡ።"));
        return false;
      }
    } catch {
      // User hasn't granted or device not plugged in
    }
    if (!this.port && this.getStatus() === "connecting") this.setStatus("disconnected");
    return false;
  }

  /**
   * Prompts the user with the native browser serial device picker.
   */
  public async requestPort(): Promise<boolean> {
    if (!this.isSupported()) {
      throw new Error(typeof window !== "undefined" && window.isSecureContext === false
        ? serialMsg("USB scanning requires HTTPS or localhost in Chrome or Edge.", "የዩኤስቢ አሻራ መሳሪያው በChrome ወይም Edge ላይ HTTPS ወይም localhost ይፈልጋል።")
        : serialMsg("Web Serial is not supported in this browser. Please use Google Chrome or Microsoft Edge.", "ይህ ብራውዘር Web Serial አይደግፍም፤ እባክዎ Google Chrome ወይም Microsoft Edge ይጠቀሙ።"));
    }
    if (this.closing) throw new Error(serialMsg("The scanner is disconnecting. Please try again.", "መሳሪያው እየተቋረጠ ነው፤ እባክዎ ትንሽ ቆይተው ይሞክሩ።"));
    if (this.port) return this.status === "ready";
    if (this.status === "connecting") throw new Error(serialMsg("Scanner connection is already in progress.", "ከመሳሪያው ጋር በመገናኘት ላይ ነው።"));
    try {
      this.setStatus("connecting");
      const port = await (navigator as any).serial.requestPort();
      return await this.openPort(port);
    } catch (err: any) {
      this.setStatus("disconnected", err?.message);
      if (err?.name === "NotFoundError") {
        return false; // User cancelled the picker dialog
      }
      throw err;
    }
  }

  private async openPort(port: any): Promise<boolean> {
    try {
      this.port = port;
      try {
        await this.port.open({ baudRate: 115200 });
      } catch (openErr: any) {
        if (openErr?.name === "InvalidStateError") {
          if (this.port.readable && this.port.writable) {
            // Port is already open in Chrome/Edge; continue cleanly using its live streams.
          } else {
            await this.port.close?.().catch(() => {});
            await this.port.open({ baudRate: 115200 });
          }
        } else if (openErr?.name === "NetworkError") {
          throw new Error(serialMsg(
            "Could not open the USB serial port. Close Arduino Serial Monitor or any other tab using the scanner, unplug/replug the USB cable if needed, and try again.",
            "የUSB ፖርቱን መክፈት አልተቻለም። Arduino Serial Monitorን ወይም ሌላ ትር ዘግተው ገመዱን ነቅለው መልሰው ይሰኩና እንደገና ይሞክሩ።",
          ));
        } else {
          throw openErr;
        }
      }
      await this.port.setSignals?.({ dataTerminalReady: true, requestToSend: true }).catch(() => {});
      if (!this.port.readable || !this.port.writable) throw new Error(serialMsg("The serial port cannot be read or written.", "የዩኤስቢ መሳሪያው ግንኙነት አይነበብም ወይም አይጻፍበትም።"));

      // Start continuous background read loop
      this.readTask = this.startReading();

      const deadline = Date.now() + 10000;
      let nextProbe = 0;
      while (true) {
        const now = Date.now();
        if (now >= deadline) throw new Error(serialMsg("Scanner did not respond to the status check.", "መሳሪያው ለሁኔታ ፍተሻ ምላሽ አልሰጠም።"));
        if (now >= nextProbe) {
          await this.writeLine("STATUS");
          nextProbe = Date.now() + 1200;
        }
        let line: string;
        try {
          line = await this.nextLine(Math.max(1, Math.min(deadline, nextProbe) - Date.now()));
        } catch (error) {
          if (error instanceof SerialTimeoutError) continue;
          throw error;
        }
        if (line.startsWith("ANKELBA_FINGERPRINT")) {
          nextProbe = 0;
          continue;
        }
        const ready = /^READY (\d+) (\d+)$/.exec(line);
        if (ready) {
          const capacity = Number(ready[1]);
          const used = Number(ready[2]);
          if (!Number.isSafeInteger(capacity) || capacity < 2 || capacity > 65535 || !Number.isSafeInteger(used) || used > capacity) {
            throw new Error(serialMsg("Scanner returned invalid capacity information.", "መሳሪያው ልክ ያልሆነ የማከማቻ መጠን መረጃ ሰጥቷል።"));
          }
          this.sensorCapacity = capacity;
          this.templatesUsed = used;
          this.occupiedHardwareSlots.clear();
          break;
        }
        if (line.startsWith("ERROR ")) throw new Error(serialMsg(`Scanner not ready: ${line.slice(6)}`, `መሳሪያው ዝግጁ አይደለም፦ ${line.slice(6)}`));
      }
      this.setStatus("ready");
      return true;
    } catch (err: any) {
      await this.disconnect().catch(() => {});
      this.setStatus("error", err?.message || serialMsg("Failed to open serial port.", "የዩኤስቢ መሳሪያውን መክፈት አልተቻለም።"));
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    const activePort = this.port;
    const activeReader = this.reader;
    const readTask = this.readTask;
    this.port = null;
    this.sensorCapacity = null;
    this.templatesUsed = null;
    this.occupiedHardwareSlots.clear();
    this.reader = null;
    this.readTask = null;
    this.rejectPendingLines(serialMsg("Scanner disconnected.", "የጣት አሻራ መሳሪያው ተቋርጧል።"));
    this.queuedLines = [];
    this.lineBuffer = "";
    let closeFailed = false;
    try {
      if (activeReader) await activeReader.cancel().catch(() => {});
      if (readTask) await readTask;
      if (activePort) await activePort.close();
    } catch (error) {
      closeFailed = true;
      this.setStatus("error", serialMsg("Could not close the scanner connection. Reconnect the USB device and try again.", "የመሳሪያውን ግንኙነት መዝጋት አልተቻለም። የዩኤስቢ ገመዱን ነቅለው መልሰው ይሰኩት።"));
      throw error;
    } finally {
      this.closing = false;
      if (!closeFailed) this.setStatus("disconnected");
    }
  }

  private async startReading() {
    if (!this.port || !this.port.readable) return;
    const activePort = this.port;
    let activeReader: any = null;
    let pipeTask: Promise<void> | null = null;
    try {
      const textDecoder = new TextDecoderStream();
      pipeTask = activePort.readable.pipeTo(textDecoder.writable).catch(() => {});
      activeReader = textDecoder.readable.getReader();
      this.reader = activeReader;

      while (this.port === activePort && this.reader === activeReader) {
        const { value, done } = await activeReader.read();
        if (done) break;
        if (value) {
          this.handleIncomingChunk(value);
        }
      }
    } catch {
      // Disconnection or stream cancel
    } finally {
      activeReader?.releaseLock();
      if (pipeTask) await pipeTask;
      if (this.port === activePort) {
        this.port = null;
        this.sensorCapacity = null;
        this.templatesUsed = null;
        this.occupiedHardwareSlots.clear();
        this.reader = null;
        this.readTask = null;
        this.rejectPendingLines(serialMsg("Scanner disconnected.", "የጣት አሻራ መሳሪያው ተቋርጧል።"));
        await activePort.close().catch(() => {});
        this.setStatus("disconnected");
      }
    }
  }

  private handleIncomingChunk(chunk: string) {
    this.lineBuffer += chunk;
    const lines = this.lineBuffer.split(/\r?\n/);
    // The last element is whatever incomplete text remains after the last newline
    this.lineBuffer = lines.pop() || "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      // Resolve any pending line listeners
      if (this.pendingLineResolvers.length > 0) {
        const resolver = this.pendingLineResolvers.shift();
        if (resolver) { clearTimeout(resolver.timer); resolver.resolve(line); }
      } else {
        this.queuedLines.push(line);
        if (this.queuedLines.length > 100) this.queuedLines.shift();
      }
    }
  }

  private async writeLine(line: string): Promise<void> {
    if (!this.port || !this.port.writable) {
      throw new Error(serialMsg("Scanner not connected. Please connect the USB device first.", "መሳሪያው አልተገናኘም፤ እባክዎ መጀመሪያ የዩኤስቢ መሳሪያውን ያገናኙ።"));
    }
    const encoder = new TextEncoder();
    const data = encoder.encode(line + "\n");
    const writer = this.port.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  }

  private nextLine(timeoutMs = 35000): Promise<string> {
    if (this.queuedLines.length) return Promise.resolve(this.queuedLines.shift()!);
    return new Promise((resolve, reject) => {
      const pending = { resolve, reject, timer: undefined as unknown as ReturnType<typeof setTimeout> };
      const timer = setTimeout(() => {
        const idx = this.pendingLineResolvers.indexOf(pending);
        if (idx >= 0) this.pendingLineResolvers.splice(idx, 1);
        reject(new SerialTimeoutError(serialMsg("Scanner operation timed out.", "የመሳሪያው ምላሽ ሰዓት አልፏል።")));
      }, timeoutMs);
      pending.timer = timer;
      this.pendingLineResolvers.push(pending);
    });
  }

  private rejectPendingLines(message: string) {
    for (const pending of this.pendingLineResolvers.splice(0)) {
      clearTimeout(pending.timer);
      pending.reject(new Error(message));
    }
  }

  /**
   * Scan a finger on the R307S optical sensor and report whether it matches an enrolled template slot.
   */
  public async scan(onPrompt?: (prompt: ScanPrompt) => void): Promise<ScanResult> {
    if (this.status !== "ready") {
      throw new Error(serialMsg("Scanner is not connected or is currently busy.", "መሳሪያው አልተገናኘም ወይም በስራ ላይ ነው።"));
    }
    if (this.isProcessing) {
      throw new Error(serialMsg("Another scan or enrollment is already in progress.", "ሌላ የአሻራ ፍተሻ ወይም ምዝገባ በሂደት ላይ ነው።"));
    }

    this.isProcessing = true;
    this.setStatus("busy");
    this.queuedLines = [];

    try {
      await this.writeLine("SCAN");

      while (true) {
        const line = await this.nextLine(35000);

        if (line.startsWith("PROMPT PLACE_FINGER")) {
          if (onPrompt) onPrompt("PLACE_FINGER");
          continue;
        }

        if (line.startsWith("MATCH ")) {
          // Format: MATCH <slotId> <confidence>
          const match = /^MATCH (\d+) (\d+)$/.exec(line);
          if (!match) throw new Error(serialMsg("Scanner returned an invalid match response.", "መሳሪያው ትክክለኛ ያልሆነ የማዛመድ ምላሽ ሰጥቷል።"));
          const slotId = Number(match[1]);
          const confidence = Number(match[2]);
          if (!Number.isSafeInteger(slotId) || slotId < 1 || slotId > 300 || !Number.isSafeInteger(confidence)) throw new Error(serialMsg("Scanner returned an invalid match response.", "መሳሪያው ትክክለኛ ያልሆነ የማዛመድ ምላሽ ሰጥቷል።"));
          return { match: true, slotId, confidence };
        }

        if (line === "NO_MATCH") {
          return { match: false, error: serialMsg("Fingerprint does not match any enrolled guardian", "የጣት አሻራው ከተመዘገበ ወላጅ ወይም ተቀባይ ጋር አልተመሳሰለም") };
        }

        if (line === "CANCELLED") {
          return { match: false, error: serialMsg("Scan cancelled", "የአሻራ ፍተሻው ተሰርዟል") };
        }

        if (line.startsWith("ERROR ")) {
          const reason = line.replace("ERROR ", "");
          return { match: false, error: serialMsg(`Scanner error: ${reason}`, `የመሳሪያ ስህተት፦ ${reason}`) };
        }
      }
    } catch (error) {
      await this.disconnect();
      throw error;
    } finally {
      this.isProcessing = false;
      if (this.getStatus() !== "error") this.setStatus(this.port ? "ready" : "disconnected");
    }
  }

  /**
   * Enroll a parent's finger in an optical sensor slot (1..300) with 2-phase verification.
   */
  public async enroll(
    slotId: number,
    onPrompt?: (stage: ScanPrompt) => void
  ): Promise<EnrollResult> {
    if (!Number.isInteger(slotId) || slotId < 1 || slotId > (this.getSlotLimit() ?? 300)) throw new Error(serialMsg("A valid fingerprint sensor slot is required.", "ትክክለኛ የጣት አሻራ ቦታ (slot) ያስፈልጋል።"));
    if (this.status !== "ready") {
      throw new Error(serialMsg("Scanner is not connected or is currently busy.", "መሳሪያው አልተገናኘም ወይም በስራ ላይ ነው።"));
    }
    if (this.isProcessing) {
      throw new Error(serialMsg("Another scan or enrollment is already in progress.", "ሌላ የአሻራ ፍተሻ ወይም ምዝገባ በሂደት ላይ ነው።"));
    }

    this.isProcessing = true;
    this.setStatus("busy");
    this.queuedLines = [];

    try {
      await this.writeLine(`ENROLL ${slotId}`);

      while (true) {
        const line = await this.nextLine(35000);

        if (line === "PROMPT PLACE_FINGER_1") {
          if (onPrompt) onPrompt("PLACE_FINGER");
          continue;
        }

        if (line === "PROMPT REMOVE_FINGER") {
          if (onPrompt) onPrompt("REMOVE_FINGER");
          continue;
        }

        if (line === "PROMPT PLACE_SAME_FINGER") {
          if (onPrompt) onPrompt("PLACE_SAME_FINGER");
          continue;
        }

        if (line.startsWith("ENROLLED ")) {
          if (line !== `ENROLLED ${slotId}`) throw new Error(serialMsg("Scanner confirmed a different enrollment slot.", "መሳሪያው የተለየ የምዝገባ ቦታ አረጋግጧል።"));
          this.occupiedHardwareSlots.add(slotId);
          if (this.templatesUsed !== null) this.templatesUsed += 1;
          return { success: true, slotId };
        }

        if (line === "CANCELLED") {
          return { success: false, slotId, error: serialMsg("Enrollment cancelled", "ምዝገባው ተሰርዟል") };
        }

        if (line.startsWith("ERROR ")) {
          const reason = line.replace("ERROR ", "");
          if (reason.includes("SLOT_OCCUPIED")) {
            this.occupiedHardwareSlots.add(slotId);
          }
          return { success: false, slotId, error: serialMsg(`Enrollment error: ${reason}`, `የምዝገባ ስህተት፦ ${reason}`) };
        }
      }
    } catch (error) {
      await this.disconnect();
      throw error;
    } finally {
      this.isProcessing = false;
      if (this.getStatus() !== "error") this.setStatus(this.port ? "ready" : "disconnected");
    }
  }

  /**
   * Delete an enrolled slot from the sensor.
   */
  public async deleteSlot(slotId: number): Promise<boolean> {
    if (!Number.isInteger(slotId) || slotId < 1 || slotId > (this.getSlotLimit() ?? 300)) {
      throw new Error(serialMsg("A valid fingerprint sensor slot is required.", "ትክክለኛ የጣት አሻራ ቦታ (slot) ያስፈልጋል።"));
    }
    if (this.status !== "ready") {
      throw new Error(serialMsg("Scanner is not connected or is currently busy.", "መሳሪያው አልተገናኘም ወይም በስራ ላይ ነው።"));
    }
    if (this.isProcessing) {
      throw new Error(serialMsg("Another scanner operation is already in progress.", "ሌላ የመሳሪያ ስራ በሂደት ላይ ነው።"));
    }

    this.isProcessing = true;
    this.setStatus("busy");
    this.queuedLines = [];
    try {
      await this.writeLine(`DELETE ${slotId}`);
      while (true) {
        const line = await this.nextLine(5000);
        if (line === `DELETED ${slotId}`) {
          this.occupiedHardwareSlots.delete(slotId);
          return true;
        }
        if (line.startsWith("ERROR ")) {
          throw new Error(serialMsg(`Sensor slot could not be cleared: ${line.replace("ERROR ", "")}`, `የመሳሪያውን ቦታ ማጽዳት አልተቻለም፦ ${line.replace("ERROR ", "")}`));
        }
      }
    } catch (error) {
      await this.disconnect();
      throw error;
    } finally {
      this.isProcessing = false;
      if (this.getStatus() !== "error") this.setStatus(this.port ? "ready" : "disconnected");
    }
  }

  /**
   * Refresh sensor template count & capacity while already connected.
   */
  public async refreshStatus(): Promise<{ capacity: number; used: number }> {
    if (this.status !== "ready") {
      throw new Error(serialMsg("Scanner is not connected or is currently busy.", "መሳሪያው አልተገናኘም ወይም በስራ ላይ ነው።"));
    }
    if (this.isProcessing) {
      throw new Error(serialMsg("Another scanner operation is already in progress.", "ሌላ የመሳሪያ ስራ በሂደት ላይ ነው።"));
    }
    this.isProcessing = true;
    this.setStatus("busy");
    this.queuedLines = [];
    try {
      await this.writeLine("STATUS");
      const deadline = Date.now() + 5000;
      while (true) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error(serialMsg("Scanner did not respond to status check.", "መሳሪያው ለሁኔታ ፍተሻ ምላሽ አልሰጠም።"));
        const line = await this.nextLine(remaining);
        const ready = /^READY (\d+) (\d+)$/.exec(line);
        if (ready) {
          const capacity = Number(ready[1]);
          const used = Number(ready[2]);
          this.sensorCapacity = capacity;
          this.templatesUsed = used;
          return { capacity, used };
        }
        if (line.startsWith("ERROR ")) {
          throw new Error(serialMsg(`Scanner error: ${line.replace("ERROR ", "")}`, `የመሳሪያ ስህተት፦ ${line.replace("ERROR ", "")}`));
        }
      }
    } finally {
      this.isProcessing = false;
      if (this.getStatus() !== "error") this.setStatus(this.port ? "ready" : "disconnected");
    }
  }

  /**
   * Clear a list of slots on the sensor (used when resetting unlinked test slots across daycares).
   */
  public async clearSlots(
    slotIds: number[],
    onProgress?: (completed: number, total: number, slotId: number) => void,
  ): Promise<number[]> {
    const limit = this.getSlotLimit() ?? 300;
    const validSlots = Array.from(
      new Set(slotIds.filter((s) => Number.isInteger(s) && s >= 1 && s <= limit)),
    );
    const cleared: number[] = [];
    for (let i = 0; i < validSlots.length; i++) {
      const slot = validSlots[i];
      await this.deleteSlot(slot);
      cleared.push(slot);
      onProgress?.(i + 1, validSlots.length, slot);
    }
    if (this.status === "ready") {
      await this.refreshStatus().catch(() => {});
    }
    return cleared;
  }

  /**
   * Cancel any active scan or enrollment.
   */
  public async cancel(): Promise<void> {
    try {
      await this.writeLine("CANCEL");
    } catch {
      // Ignore
    }
  }
}

export const biometricSerial = new BiometricSerialManager();

