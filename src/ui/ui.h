// LVGL user interface: idle clock, 1-4 adaptive timer rings, settings screen.
// Elements are persistent and animated between layouts by brush_scene.
#pragma once

#include <time.h>

#include "brush_core.h"
#include "brush_faces.h"
#include "brush_i18n.h"
#include "brush_shower.h"

enum ClockFace : uint8_t {
    CLOCK_FACE_CLASSIC = 0,
    CLOCK_FACE_SYNTHWAVE,
    CLOCK_FACE_FLOWER_POWER,
    CLOCK_FACE_CHRISTMAS,
    CLOCK_FACE_NINETIES,
    CLOCK_FACE_REINDEER,
    CLOCK_FACE_HEART,
    CLOCK_FACE_CANDY,
    CLOCK_FACE_GINGERBREAD,
    CLOCK_FACE_SLEIGH,
    CLOCK_FACE_TREE,
    CLOCK_FACE_SPACE_PARTY,
    CLOCK_FACE_FAIRYTALE,
    CLOCK_FACE_SNOW_TREE,
    CLOCK_FACE_SNOWMAN,
    CLOCK_FACE_SNOWMEN,
    CLOCK_FACE_RUSTIC,
    CLOCK_FACE_CAROL,
    CLOCK_FACE_ORNAMENTS,
    CLOCK_FACE_PRESENTS,
    CLOCK_FACE_BOKEH,
    CLOCK_FACE_COUNT,
};

static_assert(CLOCK_FACE_COUNT == BRUSH_FACE_COUNT, "Update the face list when adding a clock face");

constexpr int UI_MAX_BIRTHDAYS = 8;

struct UiBirthday {
    uint8_t month; // 1-12
    uint8_t day;   // 1-31
};

struct UiSettings {
    bool count_up;
    bool sound;
    brush_lang_t lang;
    ClockFace clock_face;
    uint8_t brightness; // percent of the normal backlight levels: 25, 50, 75 or 100
    bool custom_font;   // festive faces use their own font for the clock and date
    uint16_t duration_s; // brushing time: 120, 100, 60 or 40 seconds
    uint32_t flags_date; // YYYYMMDD the birthday flags were switched on for (only that day), 0 = off
    brush_faces_t faces; // ordered entries, including disabled faces
    bool wifi;           // Wi-Fi (for OTA updates) on; only effective when wifi_config.h has an SSID
    uint8_t birthday_count;                 // recurring dates that raise the birthday flags
    UiBirthday birthdays[UI_MAX_BIRTHDAYS]; // edited from the web page
};

// Calendar date as YYYYMMDD, as stored in UiSettings::flags_date.
inline uint32_t ui_date_key(const struct tm &t)
{
    return (uint32_t)(t.tm_year + 1900) * 10000u + (uint32_t)(t.tm_mon + 1) * 100u + (uint32_t)t.tm_mday;
}

void ui_init(brush_core_t *core, shower_tracker_t *shower, uint32_t now_ms);
// Call from loop(): every frame while ui_animating(), otherwise every ~50 ms.
void ui_update(uint32_t now_ms, const struct tm *local_time, uint16_t millis_in_second,
               const UiSettings &settings, bool screensaver);
bool ui_animating(uint32_t now_ms);
// Visual accent for a timer event (ring "breathes" on 30 s marks, bigger when done).
void ui_timer_event(const brush_event_t &event, uint32_t now_ms);
void ui_open_settings(const struct tm *local_time, const UiSettings &settings);
// Full-screen firmware update overlay on top of everything: percent 0-100, or failed.
void ui_show_update(uint8_t percent, bool failed);
void ui_hide_update();
// Whether the Wi-Fi setting can do anything (an SSID is configured); otherwise its button is dimmed.
void ui_set_wifi_available(bool available);
// Status under the Wi-Fi button in Settings.
enum UiWifiState : uint8_t { UI_WIFI_UNCONFIGURED, UI_WIFI_OFF, UI_WIFI_CONNECTING, UI_WIFI_CONNECTED, UI_WIFI_ERROR };
void ui_set_wifi_status(UiWifiState state, uint32_t ip);
// What the device shows, for the web page: "main", "countdown", "shower", "settings" or "update".
const char *ui_screen_name();

// Implemented by the application (main.cpp). Called from LVGL event handlers.
void app_start_timer();
void app_timer_tapped(int index);
void app_timer_long_pressed(int index);
void app_open_settings();
void app_change_clock_face(bool next);
// Applies a brightness (percent) right away while it is being chosen in settings.
void app_preview_brightness(uint8_t percent);
void app_settings_done(const struct tm &selected_time, bool date_changed, bool time_changed, const UiSettings &settings);
