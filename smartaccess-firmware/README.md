# SmartAccess Firmware

ESP8266 firmware for the SmartAccess electronic door opener. The user enters a 6-digit binary PIN (composed of `0`s and `1`s) on a 3-button keypad to open the door. The PIN is verified against the backend API over HTTPS when WiFi is available, or against a hardcoded offline PIN when it is not. A DVD tray with a DC motor (driven by a ULN2003A) simulates the door — the tray ejects to open and retracts automatically after a configurable delay. An I2C LCD provides real-time feedback throughout.

Closing is fully automatic. No PIN is required to close the door.

---

## Hardware Components

| Component | Details |
|---|---|
| Microcontroller | ESP8266 NodeMCU |
| Motor driver | ULN2003A |
| Door mechanism | DVD tray DC motor |
| Display | 16×2 I2C LCD (address `0x27`) |
| Input | 3× push buttons |

---

## Button Layout

| Button | GPIO | Function |
|---|---|---|
| Button 0 | D5 | Appends digit `0` to PIN buffer |
| Button 1 | D3 | Appends digit `1` to PIN buffer |
| Button ENTER | D4 | **Tap** → submit PIN · **Hold 1.5 s** → clear input |

> **Boot-pin note:** D3 (GPIO0) and D4 (GPIO2) are used during boot to select the flash mode. Do not hold Button 1 or Button ENTER pressed while powering on the device.

---

## PIN Format

PINs are exactly 6 digits long and may only contain the digits `0` and `1` — for example `001100`, `110101`, or `010010`. The LCD shows each digit as you type it and uses `_` to indicate remaining empty slots (e.g. `PIN: 01____`).

---

## Door Sequence

```
User presses [0]/[1] to build PIN → Tap [ENTER] → PIN verified
  → Motor ejects tray (opens) → 5 s delay → Motor retracts tray (closes)
  → Backend notified → Idle
```

Long-press [ENTER] at any point to clear the buffer and start over.

If WiFi is unavailable the PIN is compared to `OFFLINE_PIN` in `config.h`. The backend notification on close is skipped silently.

---

## Wiring

### Buttons
```
One pin → GPIO as defined in config.h
Other pin → GND
```
Internal pull-up resistors are enabled (`INPUT_PULLUP`), so no external resistors are needed.

### ULN2003A Motor Driver
```
IN1 → D6
IN2 → D7
GND → GND
VCC → 5 V external supply (do not power from NodeMCU 3.3 V)
Motor terminals → DVD tray DC motor
```

Motor runs forward (IN1 HIGH) to open and in reverse (IN2 HIGH) to close.

### I2C LCD
```
SDA → D2 (GPIO4) — NodeMCU default I2C SDA
SCL → D1 (GPIO5) — NodeMCU default I2C SCL
VCC → 5 V
GND → GND
```

D1 and D2 are the `Wire` library defaults on NodeMCU. No arguments are passed to `Wire.begin()` and these pins are not used for anything else.

---

## Configuration

Open `config.h` and update the following before flashing:

```cpp
#define WIFI_SSID        "YOUR_WIFI_SSID"
#define WIFI_PASSWORD    "YOUR_WIFI_PASSWORD"

#define API_BASE_URL     "https://your-app.onrender.com"  // include https://, no trailing slash
#define API_KEY          "your_hardware_api_key"  // matches HARDWARE_API_KEY in backend .env

#define OFFLINE_PIN      "001100"                 // 6 digits, only 0 and 1 allowed
```

Timing values can also be adjusted in `config.h`:

| Constant | Default | Description |
|---|---|---|
| `DOOR_AUTO_CLOSE_DELAY_MS` | `5000` | Milliseconds door stays open before auto-close |
| `MOTOR_OPEN_DURATION_MS` | `2000` | How long motor runs to eject tray |
| `MOTOR_CLOSE_DURATION_MS` | `2000` | How long motor runs to retract tray |
| `ENTER_LONG_PRESS_MS` | `1500` | Hold duration to trigger input clear |

---

## Required Libraries

| Library | Purpose |
|---|---|
| `ESP8266WiFi` | WiFi connectivity (bundled with ESP8266 core) |
| `ESP8266HTTPClient` | HTTP/HTTPS requests (bundled with ESP8266 core) |
| `WiFiClientSecure` | TLS for HTTPS (bundled with ESP8266 core) |
| `ArduinoJson` | JSON serialisation |
| `LiquidCrystal_I2C` | I2C LCD driver |

---

## Setup & Flashing with arduino-cli

### 1. Install arduino-cli

Download the binary from https://arduino.github.io/arduino-cli/latest/installation/ or run the installer:

```powershell
(Invoke-WebRequest -Uri https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh -UseBasicParsing).Content | sh
```

### 2. Add the ESP8266 board package

```powershell
arduino-cli config init
arduino-cli config add board_manager.additional_urls https://arduino.esp8266.com/stable/package_esp8266com_index.json
arduino-cli core update-index
arduino-cli core install esp8266:esp8266
```

### 3. Install required libraries

```powershell
arduino-cli lib install "ArduinoJson"
arduino-cli lib install "LiquidCrystal I2C"
```

### 4. Detect your COM port

```powershell
arduino-cli board list
```

Note the port for your NodeMCU, e.g. `COM3`.

### 5. Change into the firmware folder (if needed)

```powershell
cd smartaccess-firmware
```

If you are already inside the firmware folder, you can skip this step. The commands below use `.` to target the current folder instead of typing the project name.

### 6. Compile

```powershell
arduino-cli compile --fqbn esp8266:esp8266:nodemcuv2 .
```

### 7. Upload

```powershell
arduino-cli upload --fqbn esp8266:esp8266:nodemcuv2 --port COM3 .
```

### 8. Monitor serial output (optional)

```powershell
arduino-cli monitor --port COM3 --config baudrate=9600
```

---

## SSL / HTTPS Note

The firmware uses `setInsecure()` on `WiFiClientSecure`, which skips certificate verification. This is suitable for prototyping. For a production build, embed the server's root CA certificate and call `secureClient.setCACert(caCert)` instead.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| LCD shows nothing | Wrong I2C address | Run an I2C scanner sketch and update `LCD_I2C_ADDRESS` in `config.h` |
| WiFi never connects | Wrong credentials | Verify `WIFI_SSID` and `WIFI_PASSWORD` in `config.h` |
| API always returns error | Wrong host or key | Ensure no `https://` prefix in `API_BASE_URL`; verify `API_KEY` matches backend `.env` |
| Motor does not run | Insufficient current | Power the ULN2003A from an external 5 V supply |
| Button triggers multiple times | Contact bounce | Increase `BUTTON_DEBOUNCE_MS` in `config.h` |
| Device stuck in boot loop | Boot pin held LOW | Ensure Button 1 (D3) and Button ENTER (D4) are not pressed during power-on |
| Door does not auto-close | Timer not elapsing | Increase `DOOR_AUTO_CLOSE_DELAY_MS` or verify `updateAutoClose()` is called in `loop()` |
