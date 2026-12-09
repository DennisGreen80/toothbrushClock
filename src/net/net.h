// Wi-Fi station + mDNS + an HTTP server with the web page (net/web.*) and firmware updates (OTA).
//
//   http://toothbrush.local/        settings page, live view, tap to start
//   http://toothbrush.local/info    version / app slot
//   curl -H "X-OTA-Token: <token>" --data-binary @firmware.bin http://toothbrush.local/ota
//
// Credentials and the token come from src/wifi_config.h. Everything runs in its own tasks; the UI
// task only polls net_ota_state() / net_ota_percent().
#pragma once

#include <stddef.h>
#include <stdint.h>

enum NetOtaState : uint8_t {
    NET_OTA_IDLE,
    NET_OTA_RECEIVING, // an image is being written to the other app slot
    NET_OTA_DONE,      // written and selected for the next boot; restart to apply
    NET_OTA_FAILED,    // aborted; the running firmware stays
};

// Turns Wi-Fi (and with it mDNS and the OTA endpoint) on or off. Initialises the stack on first use.
// Does nothing without an SSID in wifi_config.h, and refuses to switch off during an upload.
void net_set_enabled(bool enabled);
// True when an SSID is configured, so the Wi-Fi setting has any effect.
bool net_configured();
// True while Wi-Fi is switched on.
bool net_enabled();
enum NetWifiState : uint8_t {
    NET_WIFI_UNCONFIGURED, // no WIFI_SSID in wifi_config.h
    NET_WIFI_OFF,
    NET_WIFI_CONNECTING,   // started, no address yet (or reconnecting)
    NET_WIFI_CONNECTED,
    NET_WIFI_ERROR,        // the Wi-Fi driver failed to start (see the serial log)
};
// Current state; `ip` (lwIP order, first octet in the low byte) is set when connected.
NetWifiState net_wifi_state(uint32_t *ip);
NetOtaState net_ota_state();
uint8_t net_ota_percent();
// Clears a NET_OTA_FAILED state once it has been shown.
void net_ota_acknowledge();
