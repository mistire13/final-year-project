# Arduino fingerprint reader prototype

This sketch supports the Ankelba web portal's experimental USB scanner connection, including the team's R307S sensor. It enrolls a fingerprint in the sensor's own storage and reports the slot that matches a subsequent scan. The portal uses that slot only to suggest an authorized guardian. Staff must then compare the adult with the registered guardian photo and explicitly confirm identity before pickup; manual ID checkout is also available. The sensor's slot number is not a guardian ID, and a match alone does not establish authorization or prove a fresh scan to the server.

## Hardware assumed

- An Arduino Uno or classic Nano (ATmega328P).
- A UART fingerprint sensor compatible with the **Adafruit Fingerprint Sensor Library**, such as many optical sensors in the R30x/AS608 family. Fingerprint modules are not interchangeable: check the exact model and its documentation before wiring or uploading. USB fingerprint readers and sensors using a different protocol will not work with this sketch without changes.
- A USB cable, suitable jumper wires and a computer with Arduino IDE.

The software serial connection uses these Arduino pins:

| Fingerprint sensor signal | Arduino Uno / classic Nano |
| --- | --- |
| TX (sensor sends) | D2 (Arduino receives) |
| RX (sensor receives) | D3 (Arduino sends) |
| GND | GND |
| Power | A supply appropriate for **your sensor**, with a common ground |

Disconnect power before wiring. Do not rely on wire colors: confirm the pinout from the sensor's own documentation. Verify both its supply voltage **and its UART logic levels**. Some sensors accept a 5 V supply but only tolerate 3.3 V data signals; use a suitable level shifter on the Arduino-to-sensor line if needed. Do not connect 5 V to a 3.3 V-only supply or input. Make sure the supply can provide the sensor's required current. The connections above are not suitable for every Arduino board; other boards may need different serial pins or a hardware serial port.

## Install and upload

1. Install Arduino IDE. In **Library Manager**, install **Adafruit Fingerprint Sensor Library** by Adafruit, and any dependencies the IDE requests.
2. Open `ankelba_fingerprint/ankelba_fingerprint.ino` in Arduino IDE.
3. Select the correct board and processor under **Tools > Board** and, for Nano boards, **Tools > Processor**. Select the Arduino's port under **Tools > Port**.
4. Connect the wired sensor and upload the sketch. Open **Tools > Serial Monitor** at **115200 baud** and set the line ending to **Newline**. Close other programs that may be using the serial port. The sensor-side UART is configured separately at 57600 baud and uses the sensor's default password and address.

## Using the web portal

Close Arduino Serial Monitor and any other program using the port. Open the daycare portal in desktop Chrome or Edge over HTTPS, or use `localhost` for local development. Sign in as daycare staff, select **Connect Scanner**, and choose the Arduino's serial port in the browser dialog. The portal sends `STATUS` at 115200 baud and shows the scanner as ready only after the sensor responds. If more than one previously authorized port is present, choose the scanner explicitly.

An administrator can open **Guardian verification** and select **Enroll fingerprint** for an active, approved guardian. Enrollment asks the adult to place, lift, and place the same finger again. If the sensor reports that a suggested slot is occupied, the portal suggests another slot; it does not delete the existing fingerprint. If a scan may have been stored but the database save did not finish, reconcile the sensor slot before trying again.

To recover a fingerprint already stored on the sensor, an administrator can open the correct guardian's enrollment dialog, choose **Scan existing fingerprint**, have that adult scan the previously enrolled finger, verify the adult's identity, and explicitly confirm **Link scanned fingerprint**. This records the matched slot against the selected account without storing or deleting a sensor template. Recovery refuses to replace a different active slot or assign a slot belonging to a different guardian. Never guess which adult owns an occupied slot.

## Try enrollment and matching

Use a consenting adult's test finger and an unused sensor slot; the project does not enroll children's fingerprints. The sensor stores the reference in its own memory, so record which person and sensor each slot belongs to in a secure administrative process; do not put names, child details, or other personal data into serial commands or logs. The sketch checks for an occupied slot and refuses to overwrite it. Sensors that do not support the required index-table command cannot enroll with this sketch. Only one controller should access the sensor at a time; the slot check and store are not an atomic operation.

Send these commands through Serial Monitor, one line at a time:

| Command | Purpose |
| --- | --- |
| `STATUS` | Check whether the sensor is reachable; `READY <capacity> <count>` reports its capacity and the number of stored templates. |
| `ENROLL 1` | Enroll a finger in slot 1; replace `1` with an unused slot from 1 up to capacity minus 1. Follow the prompts to place the same finger twice, lifting it between captures. Success is `ENROLLED <id>`. |
| `SCAN` | Scan a finger and report a match or no match. |

For a first test, check status, enroll a test finger, scan the same finger, and confirm that `MATCH <id> <confidence>` reports the enrolled slot. Then scan a different, unenrolled finger and confirm it is not reported as the enrolled slot. `NO_MATCH`, `ERROR` responses and timeouts must not be treated as successful verification. If the sensor cannot be reached, recheck model compatibility, power, common ground, crossed TX/RX wiring, logic levels, and baud rates. The confidence number is sensor-specific; it is not a percentage. No images or templates are sent over USB serial.

## Before using this for pickup

This is a hardware prototype, not a completed safety system. Neither the Arduino's serial messages nor the browser's claim are authenticated: someone able to forge a request can supply a slot without scanning. The lookup checks the active guardian, unique slot, child, daycare and staff permissions, but cannot prove a fresh scan or securely identify the particular sensor. The standalone `/biometric/verify` endpoint remains unavailable. `/portal/checkout` allows fingerprint-assisted release only after explicit staff photo confirmation, a current registered-photo revision and unique active guardian-slot ownership. The dialog shows the registered guardian and child photos. Missing guardian photos require manual ID checkout with a written note. Audit metadata distinguishes browser-reported scanner evidence from staff photo confirmation; it does not claim authenticated capture. The server rechecks current authorization and attendance within the release transaction. Existing historical records are retained.

Moving verification to a server requires a trusted acquisition path, not a numeric threshold on browser input. One future design is a managed desk gateway that exclusively controls the R307S connection, holds a device credential outside the browser, accepts a short-lived server challenge bound to the daycare, child and staff session, and sends the scan result over an authenticated channel. The server must check device registration/revocation, challenge expiry and binding, then consume the challenge atomically once with release. This design still trusts the managed host and sensor wiring; it does not create sensor attestation or liveness detection. It is not implemented or hardware-validated in this revision. A true server-side template matcher additionally needs a compatible matcher/SDK and protected biometric storage; uploading the slot or template alone does not prove a fresh capture.

The enrollment API accepts the guardian link and scanner slot metadata; it does not accept fingerprint templates or raw `reference_data`. Existing stored records are retained. The current web workflow supports the existing 1–300 slot range; confirming the scanner's physical capacity or changing devices requires reconciliation of existing slots.

Protect the sensor and its stored templates, restrict enrollment and deletion to authorized staff, and plan for consent, retention, revocation, device replacement and an approved manual identity-check fallback. Validate the complete setup with the actual board and sensor, including false matches, failed scans, disconnection and restarts, before considering any real-world use. No real child should be released on the basis of this prototype alone.
