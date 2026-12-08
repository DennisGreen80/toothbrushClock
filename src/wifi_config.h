// Wi-Fi and OTA settings. Fill in before building; this file is git-ignored, so never commit it.
#pragma once

// Network to join (2.4 GHz only; the ESP32-S3 has no 5 GHz radio).
#define WIFI_SSID ""
#define WIFI_PASSWORD ""

// Optional mDNS host name, reachable as <name>.local. Empty = "toothbrush".
#define WIFI_HOSTNAME ""

// Shared secret required by the OTA upload endpoint (sent as the "X-OTA-Token" header).
// Any random string works, e.g. 20+ letters and digits. Empty = OTA disabled.
#define OTA_TOKEN ""
