#include "net/web.h"

#include <algorithm>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "brush_faces.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "freertos/semphr.h"

// Files embedded by main/CMakeLists.txt (EMBED_FILES): web/index.html, preview/sim.js, face fonts.
#define EMBEDDED(name)                                                   \
    extern const uint8_t name##_start[] asm("_binary_" #name "_start"); \
    extern const uint8_t name##_end[] asm("_binary_" #name "_end");
EMBEDDED(index_html)
EMBEDDED(sim_js)
EMBEDDED(berkshire_swash_woff2)
EMBEDDED(fredoka_woff2)
EMBEDDED(cinzel_decorative_woff2)
EMBEDDED(mountains_of_christmas_woff2)
EMBEDDED(kalam_woff2)
EMBEDDED(alfa_slab_one_woff2)
EMBEDDED(playfair_display_woff2)

static constexpr const char *TAG = "web";
static constexpr size_t BODY_MAX = 1024;

struct WebAsset {
    const char *uri, *type;
    const uint8_t *start, *end;
    bool cache;
};

static const WebAsset kAssets[] = {
    {"/", "text/html; charset=utf-8", index_html_start, index_html_end, false},
    {"/sim.js", "text/javascript; charset=utf-8", sim_js_start, sim_js_end, false},
    {"/fonts/berkshire-swash.woff2", "font/woff2", berkshire_swash_woff2_start, berkshire_swash_woff2_end, true},
    {"/fonts/fredoka.woff2", "font/woff2", fredoka_woff2_start, fredoka_woff2_end, true},
    {"/fonts/cinzel-decorative.woff2", "font/woff2", cinzel_decorative_woff2_start, cinzel_decorative_woff2_end, true},
    {"/fonts/mountains-of-christmas.woff2", "font/woff2", mountains_of_christmas_woff2_start,
     mountains_of_christmas_woff2_end, true},
    {"/fonts/kalam.woff2", "font/woff2", kalam_woff2_start, kalam_woff2_end, true},
    {"/fonts/alfa-slab-one.woff2", "font/woff2", alfa_slab_one_woff2_start, alfa_slab_one_woff2_end, true},
    {"/fonts/playfair-display.woff2", "font/woff2", playfair_display_woff2_start, playfair_display_woff2_end, true},
};

static SemaphoreHandle_t s_lock = nullptr;
static QueueHandle_t s_commands = nullptr;
static WebSnapshot s_snapshot = {};
static bool s_has_snapshot = false;
static const char *s_token = "";

static bool snapshot(WebSnapshot *out)
{
    if (!s_lock || xSemaphoreTake(s_lock, pdMS_TO_TICKS(200)) != pdTRUE) {
        return false;
    }
    const bool ok = s_has_snapshot;
    *out = s_snapshot;
    xSemaphoreGive(s_lock);
    return ok;
}

static esp_err_t send_text(httpd_req_t *req, const char *status, const char *text)
{
    httpd_resp_set_status(req, status);
    httpd_resp_set_type(req, "text/plain");
    return httpd_resp_sendstr(req, text);
}

static esp_err_t asset_handler(httpd_req_t *req)
{
    for (const WebAsset &asset : kAssets) {
        if (strcmp(req->uri, asset.uri) == 0) {
            httpd_resp_set_type(req, asset.type);
            httpd_resp_set_hdr(req, "Cache-Control", asset.cache ? "max-age=604800" : "no-cache");
            return httpd_resp_send(req, reinterpret_cast<const char *>(asset.start), asset.end - asset.start);
        }
    }
    return send_text(req, "404 Not Found", "not found\n");
}

// Appends printf output to a fixed buffer; the snapshot JSON is small and bounded.
struct WebJson {
    char buf[2048];
    size_t len = 0;
    __attribute__((format(printf, 2, 3))) void add(const char *fmt, ...)
    {
        va_list args;
        va_start(args, fmt);
        const int n = vsnprintf(buf + len, sizeof(buf) - len, fmt, args);
        va_end(args);
        if (n > 0) {
            len = std::min(len + (size_t)n, sizeof(buf) - 1);
        }
    }
};

static esp_err_t state_handler(httpd_req_t *req)
{
    WebSnapshot s;
    if (!snapshot(&s)) {
        return send_text(req, "503 Service Unavailable", "starting\n");
    }
    static WebJson json; // one request at a time (httpd is single-threaded); keeps 2 KB off the stack
    json.len = 0;
    const UiSettings &st = s.settings;
    json.add("{\"now_ms\":%lu,\"time\":[%d,%d,%d,%d,%d,%d],\"screen\":\"%s\",", (unsigned long)s.now_ms,
             s.local.tm_year + 1900, s.local.tm_mon + 1, s.local.tm_mday, s.local.tm_hour, s.local.tm_min,
             s.local.tm_sec, s.screen ? s.screen : "main");
    json.add("\"settings\":{\"lang\":%d,\"count_up\":%d,\"sound\":%d,\"face\":%d,\"brightness\":%d,"
             "\"custom_font\":%d,\"duration\":%d,\"flags_date\":%lu,\"wifi\":%d,\"wifi_available\":%d,\"faces\":[",
             (int)st.lang, st.count_up, st.sound, (int)st.clock_face, st.brightness, st.custom_font,
             st.duration_s, (unsigned long)st.flags_date, st.wifi, s.wifi_available);
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        json.add("%s[%d,%d]", i ? "," : "", st.faces.entries[i].id, st.faces.entries[i].enabled);
    }
    json.add("],\"birthdays\":[");
    for (int i = 0; i < st.birthday_count && i < UI_MAX_BIRTHDAYS; i++) {
        json.add("%s[%d,%d]", i ? "," : "", st.birthdays[i].month, st.birthdays[i].day);
    }
    json.add("]},\"duration_ms\":%lu,\"timers\":[", (unsigned long)s.duration_ms);
    for (int i = 0; i < s.timer_count && i < BRUSH_MAX_TIMERS; i++) {
        const WebTimer &t = s.timers[i];
        json.add("%s{\"elapsed_ms\":%lu,\"state\":%d,\"paused\":%d,\"color\":%d,\"oralb\":%d,\"finishing\":%d,"
                 "\"too_hard\":%d}",
                 i ? "," : "", (unsigned long)t.elapsed_ms, t.state, t.paused, t.color, t.source == BRUSH_SRC_ORALB,
                 t.finishing, t.pressure_high);
    }
    json.add("],\"shower\":{\"visible\":%d,\"running\":%d,\"temperature\":%d,\"flow_valid\":%d,\"flow_lpm\":%.2f,"
             "\"total_pulses\":%lu,\"duration_ms\":%lu}}",
             s.shower_visible, s.shower_running, s.temperature_c, s.flow_valid, (double)s.flow_lpm,
             (unsigned long)s.total_pulses, (unsigned long)s.shower_ms);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    return httpd_resp_send(req, json.buf, json.len);
}

static bool authorized(httpd_req_t *req)
{
    if (!s_token[0]) {
        return true;
    }
    char token[128];
    return httpd_req_get_hdr_value_str(req, "X-OTA-Token", token, sizeof(token)) == ESP_OK &&
           strcmp(token, s_token) == 0;
}

// Reads a form-encoded body ("a=1&b=2"); values only use characters that need no URL decoding.
static bool read_body(httpd_req_t *req, char *body, size_t size)
{
    if (req->content_len >= size) {
        return false;
    }
    size_t received = 0;
    while (received < req->content_len) {
        const int n = httpd_req_recv(req, body + received, req->content_len - received);
        if (n == HTTPD_SOCK_ERR_TIMEOUT) {
            continue;
        }
        if (n <= 0) {
            return false;
        }
        received += n;
    }
    body[received] = '\0';
    return true;
}

static bool field(const char *body, const char *key, char *value, size_t size)
{
    return httpd_query_key_value(body, key, value, size) == ESP_OK;
}

static bool number(const char *body, const char *key, long lo, long hi, long *out)
{
    char value[16];
    if (!field(body, key, value, sizeof(value))) {
        return false;
    }
    char *end = nullptr;
    const long v = strtol(value, &end, 10);
    if (end == value || *end || v < lo || v > hi) {
        return false;
    }
    *out = v;
    return true;
}

// Applies the fields present in `body` onto `st`. Returns an error message, or nullptr.
static const char *parse_settings(const char *body, UiSettings *st, WebCommand *cmd)
{
    long v = 0;
    if (number(body, "lang", 0, BRUSH_LANG_COUNT - 1, &v)) st->lang = (brush_lang_t)v;
    if (number(body, "count_up", 0, 1, &v)) st->count_up = v;
    if (number(body, "sound", 0, 1, &v)) st->sound = v;
    if (number(body, "custom_font", 0, 1, &v)) st->custom_font = v;
    if (number(body, "wifi", 0, 1, &v)) st->wifi = v;
    if (number(body, "flags_date", 0, 99991231, &v)) st->flags_date = (uint32_t)v;
    if (number(body, "brightness", 25, 100, &v)) {
        if (v % 25) return "brightness must be 25, 50, 75 or 100";
        st->brightness = (uint8_t)v;
    }
    if (number(body, "duration", 20, 600, &v)) st->duration_s = (uint16_t)v;

    char list[256];
    if (field(body, "faces", list, sizeof(list))) {
        // "id.enabled_id.enabled_..." in display order.
        brush_face_entry_t entries[BRUSH_FACE_COUNT];
        size_t count = 0;
        char *saveptr = nullptr;
        for (char *item = strtok_r(list, "_", &saveptr); item; item = strtok_r(nullptr, "_", &saveptr)) {
            int id = -1, enabled = -1;
            if (count >= BRUSH_FACE_COUNT || sscanf(item, "%d.%d", &id, &enabled) != 2 || id < 0 ||
                id >= BRUSH_FACE_COUNT || enabled < 0 || enabled > 1) {
                return "invalid theme list";
            }
            entries[count++] = {(uint8_t)id, enabled == 1};
        }
        brush_faces_t faces;
        if (count != BRUSH_FACE_COUNT || !brush_faces_restore(&faces, entries, count)) {
            return "the theme list must contain every theme once, with at least one enabled";
        }
        st->faces = faces;
    }
    if (number(body, "face", 0, BRUSH_FACE_COUNT - 1, &v)) st->clock_face = (ClockFace)v;
    if (!brush_faces_is_enabled(&st->faces, st->clock_face)) {
        st->clock_face = (ClockFace)brush_faces_next(&st->faces, st->clock_face, true);
    }
    if (field(body, "birthdays", list, sizeof(list))) {
        // "month-day_month-day_..."; an empty value clears the list.
        st->birthday_count = 0;
        char *saveptr = nullptr;
        for (char *item = strtok_r(list, "_", &saveptr); item; item = strtok_r(nullptr, "_", &saveptr)) {
            int month = 0, day = 0;
            if (st->birthday_count >= UI_MAX_BIRTHDAYS || sscanf(item, "%d-%d", &month, &day) != 2 || month < 1 ||
                month > 12 || day < 1 || day > 31) {
                return "invalid birthdays (up to 8, as month-day)";
            }
            st->birthdays[st->birthday_count++] = {(uint8_t)month, (uint8_t)day};
        }
    }
    char time[32];
    if (field(body, "time", time, sizeof(time))) {
        // "YYYY-MM-DD-hh-mm-ss" local time.
        struct tm t = {};
        if (sscanf(time, "%d-%d-%d-%d-%d-%d", &t.tm_year, &t.tm_mon, &t.tm_mday, &t.tm_hour, &t.tm_min,
                   &t.tm_sec) != 6 || t.tm_year < 2024 || t.tm_year > 2099 || t.tm_mon < 1 || t.tm_mon > 12 ||
            t.tm_mday < 1 || t.tm_mday > 31 || t.tm_hour > 23 || t.tm_min > 59 || t.tm_sec > 59) {
            return "invalid time";
        }
        t.tm_year -= 1900;
        t.tm_mon -= 1;
        t.tm_isdst = -1;
        cmd->set_time = true;
        cmd->time = t;
    }
    return nullptr;
}

static esp_err_t settings_handler(httpd_req_t *req)
{
    if (!authorized(req)) {
        return send_text(req, "403 Forbidden", "wrong or missing X-OTA-Token\n");
    }
    static char body[BODY_MAX];
    if (!read_body(req, body, sizeof(body))) {
        return send_text(req, "400 Bad Request", "body missing or too large\n");
    }
    WebSnapshot s;
    if (!snapshot(&s)) {
        return send_text(req, "503 Service Unavailable", "starting\n");
    }
    if (strcmp(s.screen, "settings") == 0 || strcmp(s.screen, "update") == 0) {
        return send_text(req, "409 Conflict", "Settings are open on the device\n");
    }
    WebCommand cmd = {};
    cmd.type = WEB_CMD_SETTINGS;
    cmd.settings = s.settings;
    if (const char *error = parse_settings(body, &cmd.settings, &cmd)) {
        return send_text(req, "400 Bad Request", error);
    }
    if (xQueueSend(s_commands, &cmd, pdMS_TO_TICKS(200)) != pdTRUE) {
        return send_text(req, "503 Service Unavailable", "busy\n");
    }
    ESP_LOGI(TAG, "settings received");
    return send_text(req, "200 OK", "OK\n");
}

static esp_err_t start_handler(httpd_req_t *req)
{
    if (!authorized(req)) {
        return send_text(req, "403 Forbidden", "wrong or missing X-OTA-Token\n");
    }
    WebSnapshot s;
    if (snapshot(&s) && (strcmp(s.screen, "settings") == 0 || strcmp(s.screen, "update") == 0)) {
        return send_text(req, "409 Conflict", "Settings are open on the device\n");
    }
    WebCommand cmd = {};
    cmd.type = WEB_CMD_START_TIMER;
    if (xQueueSend(s_commands, &cmd, pdMS_TO_TICKS(200)) != pdTRUE) {
        return send_text(req, "503 Service Unavailable", "busy\n");
    }
    return send_text(req, "200 OK", "OK\n");
}


void web_init()
{
    if (!s_lock) {
        s_lock = xSemaphoreCreateMutex();
        s_commands = xQueueCreate(4, sizeof(WebCommand));
    }
}

void web_publish(const WebSnapshot &snapshot)
{
    if (s_lock && xSemaphoreTake(s_lock, 0) == pdTRUE) { // never block the UI; skip a beat instead
        s_snapshot = snapshot;
        s_has_snapshot = true;
        xSemaphoreGive(s_lock);
    }
}

bool web_poll_command(WebCommand *out)
{
    return s_commands && xQueueReceive(s_commands, out, 0) == pdTRUE;
}

void web_register(httpd_handle_t server, const char *token)
{
    s_token = token ? token : "";
    for (const WebAsset &asset : kAssets) {
        const httpd_uri_t uri = {.uri = asset.uri, .method = HTTP_GET, .handler = asset_handler, .user_ctx = nullptr};
        httpd_register_uri_handler(server, &uri);
    }
    const httpd_uri_t api[] = {
        {.uri = "/api/state", .method = HTTP_GET, .handler = state_handler, .user_ctx = nullptr},
        {.uri = "/api/settings", .method = HTTP_POST, .handler = settings_handler, .user_ctx = nullptr},
        {.uri = "/api/start", .method = HTTP_POST, .handler = start_handler, .user_ctx = nullptr},
    };
    for (const httpd_uri_t &uri : api) {
        httpd_register_uri_handler(server, &uri);
    }
}
