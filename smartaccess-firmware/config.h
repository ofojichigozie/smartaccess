#pragma once

// ─────────────────────────────────────────────
//  WiFi credentials
// ─────────────────────────────────────────────
#define WIFI_SSID        "Wirespot"
#define WIFI_PASSWORD    "W12345678T"

// ─────────────────────────────────────────────
//  Backend API (Render HTTPS)
// ─────────────────────────────────────────────
#define API_BASE_URL     "smartaccess-be.onrender.com"
#define API_PORT         443
#define API_KEY          "sm_v2n8m9j4w1x7k5b3q8p0z2t6"

// ─────────────────────────────────────────────
//  Hardcoded offline PIN (used when WiFi is unavailable)
//  Must be exactly 6 characters of '0' and '1' only.
// ─────────────────────────────────────────────
#define OFFLINE_PIN      "001100"

// ─────────────────────────────────────────────
//  GPIO pin assignments
//
//  I2C uses hardware defaults — Wire.begin() needs no arguments.
//    SDA = D2 (GPIO4)
//    SCL = D1 (GPIO5)
//
//  Boot-pin caveats:
//    BUTTON_1_PIN     (D3 / GPIO0) — do not hold pressed during power-on
//    BUTTON_ENTER_PIN (D4 / GPIO2) — do not hold pressed during power-on
// ─────────────────────────────────────────────
#define BUTTON_0_PIN     D5   // GPIO14 — digit '0'
#define BUTTON_1_PIN     D3   // GPIO0  — digit '1'
#define BUTTON_ENTER_PIN D4   // GPIO2  — tap: submit | long-press: clear

#define MOTOR_IN1_PIN    D6   // GPIO12 — ULN2003A IN1 (forward = open)
#define MOTOR_IN2_PIN    D7   // GPIO13 — ULN2003A IN2 (reverse = close)

// ─────────────────────────────────────────────
//  I2C LCD
// ─────────────────────────────────────────────
#define LCD_I2C_ADDRESS  0x27
#define LCD_COLUMNS      16
#define LCD_ROWS         2

// ─────────────────────────────────────────────
//  Timing constants (milliseconds)
// ─────────────────────────────────────────────
#define BUTTON_DEBOUNCE_MS       50
#define ENTER_LONG_PRESS_MS      1500    // Hold ENTER this long to clear input buffer
#define MOTOR_OPEN_DURATION_MS   2000    // How long motor runs to eject tray (open)
#define MOTOR_CLOSE_DURATION_MS  2000    // How long motor runs to retract tray (close)
#define DOOR_AUTO_CLOSE_DELAY_MS 5000    // Delay before auto-close after successful open
#define WIFI_CONNECT_TIMEOUT_MS  10000   // Max time to wait for WiFi on boot
#define API_TIMEOUT_MS           8000    // Max time to wait for any API response
#define LCD_MESSAGE_DURATION_MS  2000    // How long status messages stay on screen
#define STATE_POLL_INTERVAL_MS   5000    // How often to poll backend for door state

// ─────────────────────────────────────────────
//  PIN input constraints
// ─────────────────────────────────────────────
#define PIN_LENGTH  6
