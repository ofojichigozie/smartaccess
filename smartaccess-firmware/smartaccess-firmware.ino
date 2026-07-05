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
 *   1. User presses [0] / [1] to build a 6-digit PIN.
 *   2. Tap [ENTER] to submit. Long-press [ENTER] to clear and start over.
 *   3. PIN verified against backend API (online) or OFFLINE_PIN (no WiFi).
 *   4. On success: motor ejects DVD tray (door opens).
 *   5. After DOOR_AUTO_CLOSE_DELAY_MS: motor retracts tray (door closes)
 *      and backend is notified.
 *
 * While the door is closed, the firmware polls the backend every
 * STATE_POLL_INTERVAL_MS to detect opens triggered from the web app.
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

ButtonState button0State     = {};
ButtonState button1State     = {};
ButtonState enterButtonState = {};
bool enterLongPressHandled   = false;

// ─────────────────────────────────────────────
//  Motor control
// ─────────────────────────────────────────────
bool motorIsRunning          = false;
unsigned long motorStartedMs = 0;
bool motorIsClosing          = false;

// ─────────────────────────────────────────────
//  Timers
// ─────────────────────────────────────────────
bool autoClosePending           = false;
unsigned long autoCloseStartMs  = 0;

bool lcdTemporaryMessageActive  = false;
unsigned long lcdMessageStartMs = 0;

unsigned long lastStatePollMs   = 0;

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

// Prints up to two lines on the LCD.
// Pass temporary = true for status messages that auto-expire after
// LCD_MESSAGE_DURATION_MS, after which the idle screen or PIN entry
// is restored automatically by updateLcdMessage().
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

// Shows the PIN entry screen.
// Typed digits appear as-is; empty slots show as underscores.
void lcdShowPinEntry() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("PIN: ");
  for (uint8_t i = 0; i < PIN_LENGTH; i++) {
    lcd.print(i < enteredPinLength ? enteredPin[i] : '_');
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

// Shared HTTPS POST helper. Returns the HTTP status code, or -1 on
// connection failure. Caller is responsible for building the full endpoint.
int sendHttpPost(const String& endpoint, const String& jsonBody) {
  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  secureClient.setTimeout(API_TIMEOUT_MS / 1000);

  HTTPClient http;
  if (!http.begin(secureClient, endpoint)) return -1;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", API_KEY);
  http.setTimeout(API_TIMEOUT_MS);

  int statusCode = http.POST(jsonBody);
  http.end();
  return statusCode;
}

ApiResult sendOpenRequestToApi(const char* pin) {
  JsonDocument requestBody;
  requestBody["pin"] = pin;
  String jsonBody;
  serializeJson(requestBody, jsonBody);

  String endpoint = String("https://") + API_BASE_URL + "/api/door/hardware/open";
  int statusCode  = sendHttpPost(endpoint, jsonBody);

  if (statusCode == 200) return ApiResult::GRANTED;
  if (statusCode == 401) return ApiResult::DENIED;
  return ApiResult::ERROR;
}

void notifyApiDoorClosed() {
  if (!isWifiConnected()) return;
  String endpoint = String("https://") + API_BASE_URL + "/api/door/hardware/closed";
  sendHttpPost(endpoint, "{}");
}

// Polls the backend for current door state.
// If the backend reports the door is open but firmware thinks it is closed,
// a remote open (e.g. from the web app) has occurred — trigger the open sequence.
void fetchDoorStateFromApi() {
  if (!isWifiConnected()) return;

  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  secureClient.setTimeout(API_TIMEOUT_MS / 1000);

  HTTPClient http;
  String endpoint = String("https://") + API_BASE_URL + "/api/door/hardware/state";

  if (!http.begin(secureClient, endpoint)) return;

  http.addHeader("x-api-key", API_KEY);
  http.setTimeout(API_TIMEOUT_MS);

  int statusCode = http.GET();

  if (statusCode == 200) {
    String responseBody = http.getString();
    JsonDocument responseJson;
    DeserializationError error = deserializeJson(responseJson, responseBody);

    if (!error && responseJson["data"]["state"]["isOpen"].as<bool>()) {
      triggerDoorOpen();
    }
  }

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
  if (currentDoorState != DoorState::CLOSED) return;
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

// Debounced tap detector. Returns true once on button release after a clean tap.
// Ignores input while the door is not fully closed.
bool readTap(uint8_t pin, ButtonState& state) {
  if (currentDoorState != DoorState::CLOSED) return false;

  bool isPressed = (digitalRead(pin) == LOW);

  if (isPressed && !state.wasPressed) {
    delay(BUTTON_DEBOUNCE_MS);
    if (digitalRead(pin) == LOW) {
      state.wasPressed   = true;
      state.pressStartMs = millis();
    }
  } else if (!isPressed && state.wasPressed) {
    state.wasPressed = false;
    return true;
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

// Polls the backend every STATE_POLL_INTERVAL_MS while the door is closed.
// Triggers a local open sequence if the backend reports the door as open,
// meaning it was opened remotely via the web app.
void updateStatePoll() {
  if (currentDoorState != DoorState::CLOSED) return;
  if (millis() - lastStatePollMs < STATE_POLL_INTERVAL_MS) return;

  lastStatePollMs = millis();
  fetchDoorStateFromApi();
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

  pinMode(BUTTON_0_PIN,     INPUT_PULLUP);
  pinMode(BUTTON_1_PIN,     INPUT_PULLUP);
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
  updateStatePoll();
  updateLcdMessage();
}
