/*
 * SmartAccess Firmware
 * ESP8266-based electronic door opener with binary PIN input.
 *
 * Keypad — 3 buttons only:
 *   [0]     — appends digit '0' to PIN buffer
 *   [1]     — appends digit '1' to PIN buffer
 *   [ENTER] — tap: submit 6-digit PIN | long-press (1.5 s): clear buffer
 *
 * PIN format: exactly 6 digits composed of '0' and '1' (e.g. 001100, 110101).
 *
 * Flow:
 *   1. User presses [0] / [1] to build a 6-digit binary PIN.
 *   2. Tap [ENTER] to submit. Long-press [ENTER] to clear and start over.
 *   3. PIN verified against backend API (online) or OFFLINE_PIN (no WiFi).
 *   4. On success: motor ejects DVD tray (door opens).
 *   5. After DOOR_AUTO_CLOSE_DELAY_MS: motor retracts tray (door closes)
 *      and backend is notified.
 *
 * Closing is fully automatic — no PIN required.
 */

#include <Arduino.h>
#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include "config.h"

// ─────────────────────────────────────────────
//  Door state
// ─────────────────────────────────────────────
enum class DoorState { CLOSED, OPEN, CLOSING };
DoorState currentDoorState = DoorState::CLOSED;

// ─────────────────────────────────────────────
//  PIN input buffer
// ─────────────────────────────────────────────
char enteredPin[PIN_LENGTH + 1] = {0};
uint8_t enteredPinLength = 0;

// ─────────────────────────────────────────────
//  Button state tracking
// ─────────────────────────────────────────────
struct ButtonState {
  bool wasPressed;
  unsigned long pressStartMs;
};

ButtonState button0State      = {};
ButtonState button1State      = {};
ButtonState enterButtonState  = {};
bool enterLongPressHandled    = false;

// ─────────────────────────────────────────────
//  Motor control
// ─────────────────────────────────────────────
bool motorIsRunning          = false;
unsigned long motorStartedMs = 0;
bool motorIsClosing          = false;

// ─────────────────────────────────────────────
//  Auto-close timer
// ─────────────────────────────────────────────
bool autoClosePending          = false;
unsigned long autoCloseStartMs = 0;

// ─────────────────────────────────────────────
//  LCD message timer
// ─────────────────────────────────────────────
bool lcdTemporaryMessageActive  = false;
unsigned long lcdMessageStartMs = 0;

// ─────────────────────────────────────────────
//  API result
// ─────────────────────────────────────────────
enum class ApiResult { GRANTED, DENIED, ERROR };

// ─────────────────────────────────────────────
//  Hardware
// ─────────────────────────────────────────────
LiquidCrystal_I2C lcd(LCD_I2C_ADDRESS, LCD_COLUMNS, LCD_ROWS);

// ─────────────────────────────────────────────
//  LCD helpers
// ─────────────────────────────────────────────
void lcdPrint(const char* line1, const char* line2 = "", bool temporary = false) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(line1);
  lcd.setCursor(0, 1);
  lcd.print(line2);

  if (temporary) {
    lcdTemporaryMessageActive = true;
    lcdMessageStartMs         = millis();
  }
}

// Shows entered digits as actual 0/1 characters so the user can see what
// they have typed. The last column shows remaining slots as underscores.
void lcdShowPinEntry() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("PIN: ");
  for (uint8_t i = 0; i < PIN_LENGTH; i++) {
    if (i < enteredPinLength) {
      lcd.print(enteredPin[i]);   // show typed digit
    } else {
      lcd.print('_');             // show empty slot
    }
  }
  lcd.setCursor(0, 1);
  lcd.print("ENTER to confirm");
}

void lcdShowIdleScreen() {
  lcdPrint("SmartAccess", "Enter PIN...");
}

// ─────────────────────────────────────────────
//  Motor helpers
// ─────────────────────────────────────────────
void motorRunOpen() {
  digitalWrite(MOTOR_IN1_PIN, HIGH);
  digitalWrite(MOTOR_IN2_PIN, LOW);
  motorIsRunning = true;
  motorIsClosing = false;
  motorStartedMs = millis();
}

void motorRunClose() {
  digitalWrite(MOTOR_IN1_PIN, LOW);
  digitalWrite(MOTOR_IN2_PIN, HIGH);
  motorIsRunning = true;
  motorIsClosing = true;
  motorStartedMs = millis();
}

void motorStop() {
  digitalWrite(MOTOR_IN1_PIN, LOW);
  digitalWrite(MOTOR_IN2_PIN, LOW);
  motorIsRunning = false;
}

// ─────────────────────────────────────────────
//  WiFi
// ─────────────────────────────────────────────
bool isWifiConnected() {
  return WiFi.status() == WL_CONNECTED;
}

void connectToWifi() {
  lcdPrint("Connecting to", "WiFi...");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startMs = millis();
  while (WiFi.status() != WL_CONNECTED) {
    if (millis() - startMs >= WIFI_CONNECT_TIMEOUT_MS) {
      lcdPrint("WiFi Failed", "Offline mode", true);
      return;
    }
    delay(200);
  }

  lcdPrint("WiFi Connected", WiFi.localIP().toString().c_str(), true);
}

// ─────────────────────────────────────────────
//  API communication
// ─────────────────────────────────────────────
ApiResult sendOpenRequestToApi(const char* pin) {
  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  secureClient.setTimeout(API_TIMEOUT_MS / 1000);

  HTTPClient http;
  String endpoint = String(API_BASE_URL) + "/api/door/hardware/open";

  if (!http.begin(secureClient, endpoint)) {
    return ApiResult::ERROR;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", API_KEY);
  http.setTimeout(API_TIMEOUT_MS);

  JsonDocument requestBody;
  requestBody["pin"] = pin;

  String requestBodyString;
  serializeJson(requestBody, requestBodyString);

  int httpStatusCode = http.POST(requestBodyString);
  ApiResult result   = ApiResult::ERROR;

  if (httpStatusCode == 200) {
    result = ApiResult::GRANTED;
  } else if (httpStatusCode == 401) {
    result = ApiResult::DENIED;
  }

  http.end();
  return result;
}

void notifyApiDoorClosed() {
  if (!isWifiConnected()) return;

  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  secureClient.setTimeout(API_TIMEOUT_MS / 1000);

  HTTPClient http;
  String endpoint = String(API_BASE_URL) + "/api/door/hardware/closed";

  if (!http.begin(secureClient, endpoint)) return;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", API_KEY);
  http.setTimeout(API_TIMEOUT_MS);

  http.POST("{}");
  http.end();
}

// ─────────────────────────────────────────────
//  PIN buffer helpers
// ─────────────────────────────────────────────
void clearPinBuffer() {
  memset(enteredPin, 0, sizeof(enteredPin));
  enteredPinLength = 0;
}

void appendDigitToPin(char digit) {
  if (enteredPinLength >= PIN_LENGTH) return;
  enteredPin[enteredPinLength] = digit;
  enteredPinLength++;
  enteredPin[enteredPinLength] = '\0';
  lcdShowPinEntry();
}

// ─────────────────────────────────────────────
//  Door sequences
// ─────────────────────────────────────────────
void triggerDoorOpen() {
  currentDoorState = DoorState::OPEN;
  autoClosePending = true;
  autoCloseStartMs = millis();
  motorRunOpen();
  lcdPrint("Access Granted", "Door Opening...", true);
}

void triggerDoorClose() {
  currentDoorState = DoorState::CLOSING;
  autoClosePending = false;
  motorRunClose();
  lcdPrint("Closing door...", "", true);
}

// ─────────────────────────────────────────────
//  PIN submission
// ─────────────────────────────────────────────
void processSubmittedPin() {
  if (currentDoorState != DoorState::CLOSED) {
    lcdPrint("Door is open", "Please wait...", true);
    clearPinBuffer();
    return;
  }

  if (enteredPinLength < PIN_LENGTH) {
    char msg[17];
    snprintf(msg, sizeof(msg), "Need %d digits", PIN_LENGTH);
    lcdPrint("Incomplete PIN", msg, true);
    clearPinBuffer();
    return;
  }

  if (isWifiConnected()) {
    lcdPrint("Verifying...", "");
    ApiResult result = sendOpenRequestToApi(enteredPin);

    switch (result) {
      case ApiResult::GRANTED:
        triggerDoorOpen();
        break;

      case ApiResult::DENIED:
        lcdPrint("Access Denied", "Wrong PIN", true);
        break;

      case ApiResult::ERROR:
        // API unreachable — fall back to offline PIN
        if (strcmp(enteredPin, OFFLINE_PIN) == 0) {
          triggerDoorOpen();
        } else {
          lcdPrint("API Error", "Wrong PIN", true);
        }
        break;
    }
  } else {
    if (strcmp(enteredPin, OFFLINE_PIN) == 0) {
      triggerDoorOpen();
    } else {
      lcdPrint("Access Denied", "Wrong PIN", true);
    }
  }

  clearPinBuffer();
}

// ─────────────────────────────────────────────
//  Update functions (called every loop)
// ─────────────────────────────────────────────

// Generic debounced tap handler for digit buttons (0 and 1).
// Returns true on the falling edge (button released after a clean tap).
bool readTap(uint8_t pin, ButtonState& state) {
  bool isPressed = (digitalRead(pin) == LOW);

  if (isPressed && !state.wasPressed) {
    delay(BUTTON_DEBOUNCE_MS);
    if (digitalRead(pin) == LOW) {
      state.wasPressed   = true;
      state.pressStartMs = millis();
    }
  } else if (!isPressed && state.wasPressed) {
    state.wasPressed = false;
    return true; // tap detected on release
  }

  return false;
}

void updateDigitButtons() {
  if (readTap(BUTTON_0_PIN, button0State)) appendDigitToPin('0');
  if (readTap(BUTTON_1_PIN, button1State)) appendDigitToPin('1');
}

void updateEnterButton() {
  bool isPressed = (digitalRead(BUTTON_ENTER_PIN) == LOW);

  // Detect press start
  if (isPressed && !enterButtonState.wasPressed) {
    delay(BUTTON_DEBOUNCE_MS);
    if (digitalRead(BUTTON_ENTER_PIN) == LOW) {
      enterButtonState.wasPressed   = true;
      enterButtonState.pressStartMs = millis();
      enterLongPressHandled         = false;
    }
  }

  // Detect long-press while held
  if (isPressed && enterButtonState.wasPressed && !enterLongPressHandled) {
    unsigned long heldMs = millis() - enterButtonState.pressStartMs;
    if (heldMs >= ENTER_LONG_PRESS_MS) {
      clearPinBuffer();
      enterLongPressHandled = true;
      lcdPrint("Input Cleared", "", true);
    }
  }

  // Detect release
  if (!isPressed && enterButtonState.wasPressed) {
    bool wasTap = (millis() - enterButtonState.pressStartMs) < ENTER_LONG_PRESS_MS;
    if (wasTap && !enterLongPressHandled) {
      processSubmittedPin();
    }
    enterButtonState.wasPressed = false;
  }
}

void updateMotor() {
  if (!motorIsRunning) return;

  unsigned long runDuration = motorIsClosing ? MOTOR_CLOSE_DURATION_MS : MOTOR_OPEN_DURATION_MS;

  if (millis() - motorStartedMs >= runDuration) {
    motorStop();

    if (motorIsClosing) {
      currentDoorState = DoorState::CLOSED;
      notifyApiDoorClosed();
      lcdShowIdleScreen();
    }
  }
}

void updateAutoClose() {
  if (autoClosePending && millis() - autoCloseStartMs >= DOOR_AUTO_CLOSE_DELAY_MS) {
    triggerDoorClose();
  }
}

void updateLcdMessage() {
  if (!lcdTemporaryMessageActive) return;
  if (millis() - lcdMessageStartMs >= LCD_MESSAGE_DURATION_MS) {
    lcdTemporaryMessageActive = false;

    if (motorIsRunning) return; // keep motor-related message visible

    if (enteredPinLength > 0) {
      lcdShowPinEntry();
    } else {
      lcdShowIdleScreen();
    }
  }
}

// ─────────────────────────────────────────────
//  Setup
// ─────────────────────────────────────────────
void setup() {
  Serial.begin(9600);

  pinMode(BUTTON_0_PIN,    INPUT_PULLUP);
  pinMode(BUTTON_1_PIN,    INPUT_PULLUP);
  pinMode(BUTTON_ENTER_PIN, INPUT_PULLUP);

  pinMode(MOTOR_IN1_PIN, OUTPUT);
  pinMode(MOTOR_IN2_PIN, OUTPUT);
  motorStop();

  // Wire uses D2 (GPIO4) for SDA and D1 (GPIO5) for SCL by default on NodeMCU
  Wire.begin();
  lcd.init();
  lcd.backlight();
  lcdPrint("SmartAccess", "Starting...");

  connectToWifi();
  lcdShowIdleScreen();
}

// ─────────────────────────────────────────────
//  Main loop
// ─────────────────────────────────────────────
void loop() {
  updateDigitButtons();
  updateEnterButton();
  updateMotor();
  updateAutoClose();
  updateLcdMessage();
}
