// Toothbrush timer for the Waveshare ESP32-S3-Touch-LCD-2.8C.
#include <stdio.h>
#include <string.h>
#include <sys/time.h>
#include <time.h>

#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_ota_ops.h"
#include "esp_random.h"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "lvgl.h"
#include "nvs.h"
#include "nvs_flash.h"

#include "app_version.h"
#include "board/buzzer.h"
#include "board/display.h"
#include "board/exio.h"
#include "board/hal.h"
#include "board/i2c_bus.h"
#include "board/oralb_scanner.h"
#include "board/pins.h"
#include "board/rtc_pcf85063.h"
#include "board/touch.h"
#include "brush_core.h"
#include "brush_oralb.h"
#include "net/net.h"
#include "net/web.h"
#include "ui/ui.h"

namespace {

const char *const TAG = "toothbrush";

// ---- Behaviour ---------------------------------------------------------------------------
constexpr uint32_t DEFAULT_DURATION_S = 120; // brushing time until changed in settings (120/100/60/40 s)
constexpr uint32_t AUTO_CLEAR_MS = 6 * 1000;  // finished timers (star smiley) disappear 6 s after 2:00
constexpr uint32_t FINISH_HOLD_MS = 6 * 1000;  // a cancelled timer shows its smiley this long
constexpr brush_lang_t DEFAULT_LANG = BRUSH_LANG_DA; // until changed in settings

constexpr uint8_t BRIGHTNESS_ACTIVE = 90;
constexpr uint8_t BRIGHTNESS_IDLE = 25;
constexpr uint8_t BRIGHTNESS_SCREENSAVER = 8;
constexpr uint32_t DIM_AFTER_MS = 3 * 60 * 1000;
constexpr uint32_t SCREENSAVER_AFTER_MS = 15 * 60 * 1000;
constexpr uint32_t BACKLIGHT_STEP_MS = 8; // per 1 % brightness change -> smooth fades

constexpr uint32_t UI_UPDATE_MS = 50;
constexpr uint16_t LONG_PRESS_MS = 400; // hold time for settings / cancelling a timer
constexpr uint32_t RTC_RESYNC_MS = 10 * 60 * 1000;
constexpr int DRAW_BUF_LINES = 30; // two buffers in internal RAM; leaves room for Wi-Fi
constexpr uint32_t UI_TASK_STACK = 16 * 1024;
// A freshly updated image confirms itself after running this long; a crash before that (or a
// reset) makes the bootloader roll back to the previous firmware.
constexpr uint32_t OTA_CONFIRM_AFTER_MS = 10 * 1000;
constexpr uint32_t OTA_RESTART_DELAY_MS = 1500; // let the HTTP reply reach the client
constexpr uint32_t OTA_FAILED_SHOW_MS = 4000;

// ---- State -------------------------------------------------------------------------------
brush_core_t s_core;
oralb_tracker_t s_oralb;
shower_tracker_t s_shower;
nvs_handle_t s_nvs = 0;
UiSettings s_settings = {false, true, DEFAULT_LANG, CLOCK_FACE_CLASSIC, 100, true, DEFAULT_DURATION_S, 0, {}, false};

uint32_t s_last_activity_ms = 0;
uint8_t s_brightness = 0;
uint32_t s_backlight_step_ms = 0;

// ---- Time --------------------------------------------------------------------------------
void set_system_time(const struct tm &local)
{
    struct tm copy = local;
    struct timeval tv = {mktime(&copy), 0};
    settimeofday(&tv, nullptr);
}

void get_local_time(struct tm *out, uint16_t *millis_in_second)
{
    struct timeval tv;
    gettimeofday(&tv, nullptr);
    time_t secs = tv.tv_sec;
    localtime_r(&secs, out);
    if (millis_in_second) {
        *millis_in_second = (uint16_t)(tv.tv_usec / 1000);
    }
}

// Firmware build time, used to seed an RTC that lost power.
void build_time(struct tm *out)
{
    static const char months[] = "JanFebMarAprMayJunJulAugSepOctNovDec";
    char mon[4] = {0};
    int day = 1, year = 2025, hh = 0, mm = 0, ss = 0;
    sscanf(__DATE__, "%3s %d %d", mon, &day, &year);
    sscanf(__TIME__, "%d:%d:%d", &hh, &mm, &ss);
    memset(out, 0, sizeof(*out));
    out->tm_year = year - 1900;
    out->tm_mon = (int)((strstr(months, mon) - months) / 3);
    out->tm_mday = day;
    out->tm_hour = hh;
    out->tm_min = mm;
    out->tm_sec = ss;
    out->tm_isdst = -1;
    mktime(out); // fills in tm_wday
}

void init_time()
{
    struct tm t;
    bool have_rtc = rtc_init();
    if (have_rtc && rtc_read(&t) && t.tm_year + 1900 >= 2024) {
        set_system_time(t);
        ESP_LOGI(TAG, "RTC %02d:%02d:%02d", t.tm_hour, t.tm_min, t.tm_sec);
        return;
    }
    build_time(&t);
    set_system_time(t);
    if (have_rtc) {
        rtc_write(&t);
    }
    ESP_LOGW(TAG, "RTC invalid, seeded from build time");
}

void resync_from_rtc()
{
    struct tm t;
    if (rtc_read(&t) && t.tm_year + 1900 >= 2024) {
        set_system_time(t);
    }
}

// ---- LVGL glue ---------------------------------------------------------------------------
uint32_t lvgl_tick_cb() { return millis(); }

void lvgl_flush_cb(lv_display_t *disp, const lv_area_t *area, uint8_t *pixels)
{
    display_flush(area->x1, area->y1, area->x2, area->y2, pixels);
    lv_display_flush_ready(disp);
}

bool screensaver_active(uint32_t now_ms);

// A touch that starts while the screensaver is on only wakes the screen: it is hidden from LVGL
// until the finger lifts, so starting a timer needs a second tap.
bool s_touch_down = false, s_swallow_touch = false;

void lvgl_touch_cb(lv_indev_t *, lv_indev_data_t *data)
{
    uint16_t x = 0, y = 0;
    if (touch_read(&x, &y)) {
        const uint32_t now = millis();
        if (!s_touch_down && screensaver_active(now)) {
            s_swallow_touch = true;
        }
        s_touch_down = true;
        s_last_activity_ms = now;
    } else {
        s_touch_down = s_swallow_touch = false;
    }
    if (s_touch_down && !s_swallow_touch) {
        data->point.x = x;
        data->point.y = y;
        data->state = LV_INDEV_STATE_PRESSED;
    } else {
        data->state = LV_INDEV_STATE_RELEASED;
    }
}

// Draw buffers live in internal RAM: the RGB bounce buffers already compete for PSRAM bandwidth.
void *alloc_draw_buffer(size_t bytes)
{
    void *p = heap_caps_aligned_alloc(64, bytes, MALLOC_CAP_INTERNAL | MALLOC_CAP_DMA);
    if (!p) {
        ESP_LOGW(TAG, "draw buffer in PSRAM");
        p = heap_caps_aligned_alloc(64, bytes, MALLOC_CAP_SPIRAM);
    }
    return p;
}

void init_lvgl()
{
    lv_init();
    lv_tick_set_cb(lvgl_tick_cb);

    lv_display_t *disp = lv_display_create(LCD_WIDTH, LCD_HEIGHT);
    lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565);
    const size_t bytes = LCD_WIDTH * DRAW_BUF_LINES * 2;
    lv_display_set_buffers(disp, alloc_draw_buffer(bytes), alloc_draw_buffer(bytes), bytes,
                           LV_DISPLAY_RENDER_MODE_PARTIAL);
    lv_display_set_flush_cb(disp, lvgl_flush_cb);

    lv_indev_t *indev = lv_indev_create();
    lv_indev_set_type(indev, LV_INDEV_TYPE_POINTER);
    lv_indev_set_read_cb(indev, lvgl_touch_cb);
    lv_indev_set_long_press_time(indev, LONG_PRESS_MS);
}

// ---- Settings (NVS namespace "brush"; same keys and types the Arduino Preferences build used) ----
uint8_t nvs_u8(const char *key, uint8_t fallback)
{
    uint8_t v = fallback;
    return s_nvs && nvs_get_u8(s_nvs, key, &v) == ESP_OK ? v : fallback;
}

uint16_t nvs_u16(const char *key, uint16_t fallback)
{
    uint16_t v = fallback;
    return s_nvs && nvs_get_u16(s_nvs, key, &v) == ESP_OK ? v : fallback;
}

uint32_t nvs_u32(const char *key, uint32_t fallback)
{
    uint32_t v = fallback;
    return s_nvs && nvs_get_u32(s_nvs, key, &v) == ESP_OK ? v : fallback;
}

void init_nvs()
{
    esp_err_t err = nvs_flash_init();
    if (err == ESP_ERR_NVS_NO_FREE_PAGES || err == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_LOGW(TAG, "erasing NVS (%s)", esp_err_to_name(err));
        nvs_flash_erase();
        err = nvs_flash_init();
    }
    if (err == ESP_OK) {
        err = nvs_open("brush", NVS_READWRITE, &s_nvs);
    }
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "NVS unavailable (%s); settings will not persist", esp_err_to_name(err));
        s_nvs = 0;
    }
}

void load_settings()
{
    s_settings.count_up = nvs_u8("count_up", 0) != 0;
    s_settings.sound = nvs_u8("sound", 1) != 0;
    const uint8_t lang = nvs_u8("lang", DEFAULT_LANG);
    s_settings.lang = lang < BRUSH_LANG_COUNT ? (brush_lang_t)lang : DEFAULT_LANG;
    const uint8_t face = nvs_u8("clock_face", CLOCK_FACE_CLASSIC);
    s_settings.clock_face = face < CLOCK_FACE_COUNT ? static_cast<ClockFace>(face) : CLOCK_FACE_CLASSIC;
    const uint8_t brightness = nvs_u8("brightness", 100);
    s_settings.brightness = brightness >= 25 && brightness <= 100 ? brightness : 100;
    s_settings.custom_font = nvs_u8("custom_font", 1) != 0;
    const uint16_t duration = nvs_u16("duration", DEFAULT_DURATION_S);
    s_settings.duration_s = duration >= 20 && duration <= 600 ? duration : DEFAULT_DURATION_S;
    s_settings.flags_date = nvs_u32("flags_date", 0);
    s_settings.wifi = nvs_u8("wifi", 0) != 0;
    s_settings.birthday_count = 0;
    if (s_nvs) {
        uint8_t pairs[UI_MAX_BIRTHDAYS * 2];
        size_t len = sizeof(pairs);
        if (nvs_get_blob(s_nvs, "birthdays", pairs, &len) == ESP_OK && len % 2 == 0) {
            for (size_t i = 0; i + 1 < len; i += 2) {
                if (pairs[i] >= 1 && pairs[i] <= 12 && pairs[i + 1] >= 1 && pairs[i + 1] <= 31) {
                    s_settings.birthdays[s_settings.birthday_count++] = {pairs[i], pairs[i + 1]};
                }
            }
        }
    }
    brush_faces_init(&s_settings.faces);
    if (s_nvs) {
        uint8_t entries[BRUSH_FACE_COUNT * 2];
        size_t len = sizeof(entries);
        const esp_err_t err = nvs_get_blob(s_nvs, "face_list", entries, &len);
        if (err == ESP_OK && len > 0 && len % 2 == 0 && len <= sizeof(entries)) {
            brush_face_entry_t saved[BRUSH_FACE_COUNT];
            const size_t count = len / 2;
            bool valid_flags = true;
            for (size_t i = 0; i < count; i++) {
                saved[i] = {entries[2 * i], entries[2 * i + 1] != 0};
                valid_flags = valid_flags && entries[2 * i + 1] <= 1;
            }
            if (!valid_flags || !brush_faces_restore(&s_settings.faces, saved, count)) {
                ESP_LOGW(TAG, "invalid saved face list; restoring default order");
            }
        } else if (err != ESP_ERR_NVS_NOT_FOUND) {
            ESP_LOGW(TAG, "loading face list failed (%s, length %u); restoring defaults",
                     esp_err_to_name(err), (unsigned)len);
        }
    }
    if (!brush_faces_is_enabled(&s_settings.faces, s_settings.clock_face)) {
        s_settings.clock_face = static_cast<ClockFace>(
            brush_faces_next(&s_settings.faces, s_settings.clock_face, true));
    }
}

void save_settings()
{
    if (!s_nvs) {
        return;
    }
    nvs_set_u8(s_nvs, "count_up", s_settings.count_up);
    nvs_set_u8(s_nvs, "sound", s_settings.sound);
    nvs_set_u8(s_nvs, "lang", (uint8_t)s_settings.lang);
    nvs_set_u8(s_nvs, "clock_face", (uint8_t)s_settings.clock_face);
    nvs_set_u8(s_nvs, "brightness", s_settings.brightness);
    nvs_set_u8(s_nvs, "custom_font", s_settings.custom_font);
    nvs_set_u16(s_nvs, "duration", (uint16_t)s_settings.duration_s);
    nvs_set_u32(s_nvs, "flags_date", s_settings.flags_date);
    nvs_set_u8(s_nvs, "wifi", s_settings.wifi);
    uint8_t pairs[UI_MAX_BIRTHDAYS * 2];
    const int birthdays = LV_MIN(s_settings.birthday_count, UI_MAX_BIRTHDAYS);
    for (int i = 0; i < birthdays; i++) {
        pairs[2 * i] = s_settings.birthdays[i].month;
        pairs[2 * i + 1] = s_settings.birthdays[i].day;
    }
    if (birthdays > 0) {
        nvs_set_blob(s_nvs, "birthdays", pairs, (size_t)birthdays * 2);
    } else {
        nvs_erase_key(s_nvs, "birthdays"); // zero-length blobs are not allowed
    }
    uint8_t entries[BRUSH_FACE_COUNT * 2];
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        entries[2 * i] = s_settings.faces.entries[i].id;
        entries[2 * i + 1] = s_settings.faces.entries[i].enabled;
    }
    const esp_err_t face_err = nvs_set_blob(s_nvs, "face_list", entries, sizeof(entries));
    if (face_err != ESP_OK) {
        ESP_LOGW(TAG, "saving face list failed (%s)", esp_err_to_name(face_err));
    }
    if (nvs_commit(s_nvs) != ESP_OK) {
        ESP_LOGW(TAG, "saving settings failed");
    }
}

// Eases the backlight towards its target 1 % at a time (smooth wake/dim, fade-in on boot).
bool screensaver_active(uint32_t now_ms)
{
    return s_core.count == 0 && !brush_shower_visible(&s_shower, now_ms) &&
           now_ms - s_last_activity_ms >= SCREENSAVER_AFTER_MS;
}

uint8_t backlight_level(uint32_t now_ms)
{
    if (s_core.count != 0 || brush_shower_visible(&s_shower, now_ms)) {
        return BRIGHTNESS_ACTIVE;
    }
    const uint32_t idle_ms = now_ms - s_last_activity_ms;
    if (idle_ms >= SCREENSAVER_AFTER_MS) {
        return BRIGHTNESS_SCREENSAVER;
    }
    return idle_ms >= DIM_AFTER_MS ? BRIGHTNESS_IDLE : BRIGHTNESS_ACTIVE;
}

// The brightness setting scales every level, so dimming and the screensaver keep their proportions.
uint8_t backlight_target(uint32_t now_ms)
{
    return (uint8_t)LV_MAX(1, backlight_level(now_ms) * s_settings.brightness / 100);
}

void update_backlight(uint32_t now_ms)
{
    const uint8_t target = backlight_target(now_ms);
    if (target == s_brightness || now_ms - s_backlight_step_ms < BACKLIGHT_STEP_MS) {
        return;
    }
    s_backlight_step_ms = now_ms;
    s_brightness += target > s_brightness ? 1 : -1;
    backlight_set(s_brightness);
}

bool backlight_fading()
{
    return s_brightness != backlight_target(millis());
}

void handle_core_events(uint32_t now_ms)
{
    brush_event_t events[BRUSH_MAX_TIMERS * 2];
    int n = brush_tick(&s_core, now_ms, events, (int)(sizeof(events) / sizeof(events[0])));
    for (int i = 0; i < n; i++) {
        switch (events[i].type) {
        case BEV_MARK: buzzer_play(buzzer_mark(events[i].mark)); break;
        case BEV_DONE: buzzer_play(Beep::Done); break;
        case BEV_CLEARED: break;
        }
        ui_timer_event(events[i], now_ms);
    }
}

void handle_oralb_action(oralb_action_t action, uint32_t now_ms)
{
    switch (action) {
    case ORALB_STARTED:
        buzzer_play(Beep::Start);
        s_last_activity_ms = now_ms; // wake the screen
        break;
    case ORALB_RESUMED:
        s_last_activity_ms = now_ms;
        break;
    case ORALB_FULL: // all four slots busy; nothing sensible to show
    case ORALB_PAUSED:
    case ORALB_ENDED:
    case ORALB_NONE:
        break;
    }
}

void handle_oralb(uint32_t now_ms)
{
    OralbAdvertisement item;
    while (oralb_scanner_poll(&item)) {
        handle_oralb_action(brush_oralb_on_adv(&s_oralb, &s_core, item.addr, &item.adv, now_ms), now_ms);
    }
    handle_oralb_action(brush_oralb_tick(&s_oralb, &s_core, now_ms), now_ms);
}

void handle_shower(uint32_t now_ms)
{
    ShowerAdvertisement item;
    while (shower_scanner_poll(&item)) {
        brush_shower_on_adv(&s_shower, item.addr, &item.adv, now_ms);
    }
    brush_shower_tick(&s_shower, now_ms);
    if (brush_shower_visible(&s_shower, now_ms)) {
        s_last_activity_ms = now_ms;
    }
}

// Wi-Fi follows the setting; the BLE scan listens full time while Wi-Fi is off.
void apply_wifi()
{
    net_set_enabled(s_settings.wifi);
    oralb_scanner_set_share_radio(net_enabled());
}

constexpr uint32_t WEB_PUBLISH_MS = 250;

// Shares the current state with the web page (net/web.cpp runs in the HTTP server task).
void publish_web_state(uint32_t now_ms)
{
    static uint32_t last_ms = 0;
    if (!net_enabled() || now_ms - last_ms < WEB_PUBLISH_MS) {
        return;
    }
    last_ms = now_ms;
    static WebSnapshot snap; // ~200 bytes; static keeps it off the UI task stack
    snap.now_ms = now_ms;
    get_local_time(&snap.local, nullptr);
    snap.screen = ui_screen_name();
    snap.settings = s_settings;
    snap.duration_ms = s_core.cfg.duration_ms;
    snap.timer_count = s_core.count;
    for (int i = 0; i < s_core.count; i++) {
        const brush_timer_t &t = s_core.timers[i];
        snap.timers[i] = {brush_elapsed_ms(&s_core, i, now_ms), (uint8_t)t.state, t.palette, t.source,
                          brush_is_paused(&s_core, i), t.finishing, t.pressure_high};
    }
    snap.shower_visible = brush_shower_visible(&s_shower, now_ms);
    snap.shower_running = s_shower.running;
    snap.flow_valid = s_shower.flow_valid;
    snap.temperature_c = s_shower.reading.temperature_c;
    snap.flow_lpm = s_shower.flow_lpm;
    snap.total_pulses = (uint32_t)s_shower.total_pulses;
    snap.shower_ms = brush_shower_duration_ms(&s_shower, now_ms);
    snap.wifi_available = net_configured();
    web_publish(snap);
}

// Applies settings / taps queued by the web page, on the UI task like touches.
void handle_web_commands(uint32_t now_ms)
{
    static WebCommand cmd;
    while (web_poll_command(&cmd)) {
        s_last_activity_ms = now_ms; // a remote change wakes the screen like a touch
        if (cmd.type == WEB_CMD_START_TIMER) {
            app_start_timer();
            continue;
        }
        if (cmd.set_time) {
            struct tm t = cmd.time;
            mktime(&t); // normalises and fills tm_wday
            set_system_time(t);
            rtc_write(&t);
        }
        const struct tm unused = {};
        app_settings_done(unused, false, false, cmd.settings);
    }
}

// Mirrors the Wi-Fi OTA state on screen. Returns true while the update overlay is shown.
bool handle_ota(uint32_t now_ms)
{
    static bool confirmed = false, scan_paused = false;
    static uint32_t done_ms = 0, failed_ms = 0;
    if (!confirmed && now_ms >= OTA_CONFIRM_AFTER_MS) {
        confirmed = true;
        esp_ota_mark_app_valid_cancel_rollback(); // no-op unless this image is pending verification
    }
    const NetOtaState state = net_ota_state();
    const bool busy = state == NET_OTA_RECEIVING || state == NET_OTA_DONE;
    if (busy != scan_paused) {
        scan_paused = busy;
        oralb_scanner_set_paused(busy); // give Wi-Fi the whole radio while the image arrives
    }
    if (state != NET_OTA_FAILED) {
        failed_ms = 0;
    }
    switch (state) {
    case NET_OTA_IDLE:
        return false;
    case NET_OTA_RECEIVING:
        ui_show_update(net_ota_percent(), false);
        break;
    case NET_OTA_DONE:
        ui_show_update(100, false);
        if (!done_ms) {
            done_ms = now_ms | 1;
        } else if (now_ms - done_ms >= OTA_RESTART_DELAY_MS) {
            esp_restart();
        }
        break;
    case NET_OTA_FAILED:
        ui_show_update(0, true);
        if (!failed_ms) {
            failed_ms = now_ms | 1;
        } else if (now_ms - failed_ms >= OTA_FAILED_SHOW_MS) {
            net_ota_acknowledge();
            ui_hide_update();
            return false;
        }
        break;
    }
    s_last_activity_ms = now_ms; // keep the screen bright
    return true;
}

} // namespace

// ---- Actions from the UI ----------------------------------------------------------------------
void app_start_timer()
{
    if (brush_add(&s_core, millis()) >= 0) {
        buzzer_play(Beep::Start);
    }
}

void app_timer_tapped(int index)
{
    if (index >= s_core.count) {
        return;
    }
    if (s_core.timers[index].state == BT_DONE || s_core.timers[index].finishing) {
        brush_remove(&s_core, index);
    } else if (s_core.timers[index].source == BRUSH_SRC_ORALB) {
        return; // the toothbrush's power button pauses/resumes these
    } else {
        brush_toggle_pause(&s_core, index, millis());
    }
}

void app_timer_long_pressed(int index)
{
    brush_finish(&s_core, index, millis());
}

void app_open_settings()
{
    struct tm now;
    get_local_time(&now, nullptr);
    ui_open_settings(&now, s_settings);
}

void app_change_clock_face(bool next)
{
    s_settings.clock_face = static_cast<ClockFace>(
        brush_faces_next(&s_settings.faces, s_settings.clock_face, next));
    save_settings();
}

void app_preview_brightness(uint8_t percent)
{
    s_settings.brightness = percent; // saved together with the rest when settings close
}

void app_settings_done(const struct tm &selected_time, bool date_changed, bool time_changed, const UiSettings &settings)
{
    if (date_changed || time_changed) {
        struct tm t;
        get_local_time(&t, nullptr);
        if (date_changed) {
            t.tm_year = selected_time.tm_year;
            t.tm_mon = selected_time.tm_mon;
            t.tm_mday = selected_time.tm_mday;
        }
        if (time_changed) {
            t.tm_hour = selected_time.tm_hour;
            t.tm_min = selected_time.tm_min;
            t.tm_sec = 0;
        }
        t.tm_isdst = -1;
        mktime(&t);
        set_system_time(t);
        rtc_write(&t);
    }
    s_settings = settings;
    brush_set_duration(&s_core, s_settings.duration_s * 1000u);
    save_settings();
    buzzer_enable(s_settings.sound);
    apply_wifi();
}

// ---- Entry point ------------------------------------------------------------------------------
namespace {

void setup()
{
    ESP_LOGI(TAG, "starting");

    init_nvs();
    if (!i2c_bus_init()) {
        ESP_LOGE(TAG, "I2C init failed");
    }
    exio_init();
    backlight_init();

    if (!display_init()) {
        ESP_LOGE(TAG, "display init failed");
    }
    touch_init();
    init_time();
    load_settings();
    buzzer_init();
    buzzer_enable(s_settings.sound);

    brush_cfg_t cfg = {s_settings.duration_s * 1000u, 0, AUTO_CLEAR_MS, FINISH_HOLD_MS}; // marks: quarters
    brush_init(&s_core, &cfg);
    brush_seed_colors(&s_core, esp_random());

    init_lvgl();
    brush_shower_init(&s_shower);
    ui_init(&s_core, &s_shower, millis());

    // Render the first frame before the backlight fades in to avoid a flash of garbage.
    struct tm now;
    uint16_t ms = 0;
    get_local_time(&now, &ms);
    ui_update(millis(), &now, ms, s_settings, false);
    lv_timer_handler();

    s_last_activity_ms = millis();
    brush_oralb_init(&s_oralb);
    oralb_scanner_start(s_settings.wifi && net_configured());
    ui_set_wifi_available(net_configured());
    web_init();
    apply_wifi();
    const esp_partition_t *running = esp_ota_get_running_partition();
    ESP_LOGI(TAG, "version %s, running from %s", app_version(), running ? running->label : "?");
}

void loop()
{
    static uint32_t last_ui_ms = 0;
    static uint32_t last_resync_ms = 0;
    const uint32_t now = millis();

    handle_oralb(now);
    handle_shower(now);
    handle_web_commands(now);
    handle_core_events(now);
    if (s_core.count == 0) {
        s_core.first_color = (uint8_t)(esp_random() % BRUSH_MAX_TIMERS); // first timer gets a random color
    }

    // Every loop while something moves (smooth animations), otherwise ~20 Hz. During an update only
    // the overlay changes, which keeps PSRAM and CPU free for receiving and writing the image.
    const bool updating = handle_ota(now);
    const bool animating = !updating && ui_animating(now);
    if (!updating && (animating || now - last_ui_ms >= UI_UPDATE_MS)) {
        last_ui_ms = now;
        struct tm local;
        uint16_t ms = 0;
        get_local_time(&local, &ms);
        ui_update(now, &local, ms, s_settings, screensaver_active(now));
    }
    update_backlight(now);
    publish_web_state(now);
    static uint32_t last_ip_ms = 0;
    if (now - last_ip_ms >= 500) {
        last_ip_ms = now;
        uint32_t ip = 0;
        const NetWifiState state = net_wifi_state(&ip);
        ui_set_wifi_status(static_cast<UiWifiState>(state), ip); // same order as NetWifiState
    }

    if (now - last_resync_ms >= RTC_RESYNC_MS) {
        last_resync_ms = now;
        resync_from_rtc();
    }

    lv_timer_handler();
    delay_ms(animating || backlight_fading() ? 1 : 5);
}

// LVGL is not thread-safe: everything UI-related runs in this one task.
void ui_task(void *)
{
    setup();
    for (;;) {
        loop();
    }
}

} // namespace

extern "C" void app_main(void)
{
    // Core 1 keeps the UI away from the Bluetooth controller/host on core 0.
    xTaskCreatePinnedToCore(ui_task, "ui", UI_TASK_STACK, nullptr, 2, nullptr, 1);
}