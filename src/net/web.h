// Web page + JSON API for the device (served by net.cpp's HTTP server while Wi-Fi is on).
//
// The HTTP server runs in its own task, and LVGL/the timer core are owned by the UI task, so the two
// only meet here: the UI task publishes a snapshot a few times per second and drains queued
// commands; the HTTP handlers read the snapshot and queue commands.
#pragma once

#include <stdint.h>
#include <time.h>

#include "brush_core.h"
#include "esp_http_server.h"
#include "ui/ui.h"

struct WebTimer {
    uint32_t elapsed_ms;
    uint8_t state; // brush_state_t
    uint8_t color, source; // color is a timer palette index
    bool paused, finishing, pressure_high;
};

struct WebSnapshot {
    uint32_t now_ms;
    struct tm local;
    const char *screen; // ui_screen_name(); a string literal
    UiSettings settings;
    uint32_t duration_ms;
    uint8_t timer_count;
    WebTimer timers[BRUSH_MAX_TIMERS];
    bool shower_visible, shower_running, flow_valid;
    uint8_t temperature_c;
    float flow_lpm;
    uint32_t total_pulses;
    uint32_t shower_ms;
    bool wifi_available;
};

enum WebCommandType : uint8_t { WEB_CMD_SETTINGS, WEB_CMD_START_TIMER };

struct WebCommand {
    WebCommandType type;
    UiSettings settings;
    bool set_time;
    struct tm time; // local time from the browser, when set_time
};

void web_init();
// UI task: share the current state (cheap; call every few hundred ms).
void web_publish(const WebSnapshot &snapshot);
// UI task: true and fills `out` while commands are queued.
bool web_poll_command(WebCommand *out);
// net.cpp: adds the page, assets and /api/* handlers. Writes need `token` when it is non-empty.
void web_register(httpd_handle_t server, const char *token);
