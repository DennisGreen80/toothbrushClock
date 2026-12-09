#include "net/net.h"

#include <algorithm>
#include <atomic>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "esp_app_desc.h"
#include "esp_event.h"
#include "esp_heap_caps.h"
#include "esp_http_server.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "esp_ota_ops.h"
#include "esp_timer.h"
#include "esp_wifi.h"
#include "mdns.h"
#include "net/web.h"

// Local, git-ignored settings; a fresh checkout builds without them (Wi-Fi stays off).
#if __has_include("wifi_config.h")
#include "wifi_config.h"
#endif
#ifndef WIFI_SSID
#define WIFI_SSID ""
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD ""
#endif
#ifndef WIFI_HOSTNAME
#define WIFI_HOSTNAME ""
#endif
#ifndef OTA_TOKEN
#define OTA_TOKEN ""
#endif

static constexpr const char *TAG = "net";
static constexpr const char *DEFAULT_HOSTNAME = "toothbrush";
static constexpr uint64_t RECONNECT_DELAY_US = 5 * 1000 * 1000;
static constexpr size_t OTA_CHUNK = 4096;

static std::atomic<uint8_t> s_state{NET_OTA_IDLE};
static std::atomic<uint8_t> s_percent{0};
static std::atomic<bool> s_busy{false};
static esp_timer_handle_t s_reconnect_timer = nullptr;
static httpd_handle_t s_server = nullptr;
static std::atomic<bool> s_enabled{false};
static std::atomic<uint32_t> s_ip{0}; // lwIP order: first octet in the low byte
static std::atomic<bool> s_failed{false}; // init/start failed
static bool s_initialised = false, s_mdns_ready = false;

static const char *hostname() { return WIFI_HOSTNAME[0] ? WIFI_HOSTNAME : DEFAULT_HOSTNAME; }

static esp_err_t reply(httpd_req_t *req, const char *status, const char *text)
{
    httpd_resp_set_status(req, status);
    httpd_resp_set_type(req, "text/plain");
    return httpd_resp_sendstr(req, text);
}

static esp_err_t info_handler(httpd_req_t *req)
{
    const esp_app_desc_t *app = esp_app_get_description();
    const esp_partition_t *running = esp_ota_get_running_partition();
    char text[192];
    snprintf(text, sizeof(text), "Toothbrush timer\nversion: %s\nbuilt: %s %s\nrunning: %s\nota: %s\n",
             app->version, app->date, app->time, running ? running->label : "?",
             OTA_TOKEN[0] ? "POST /ota with X-OTA-Token" : "disabled (no OTA_TOKEN)");
    return reply(req, "200 OK", text);
}

static esp_err_t fail(httpd_req_t *req, esp_ota_handle_t handle, const char *status, const char *text)
{
    if (handle) {
        esp_ota_abort(handle);
    }
    ESP_LOGW(TAG, "OTA failed: %s", text);
    s_state = NET_OTA_FAILED;
    s_busy = false;
    return reply(req, status, text);
}

static esp_err_t ota_handler(httpd_req_t *req)
{
    if (!OTA_TOKEN[0]) {
        return reply(req, "403 Forbidden", "OTA disabled: set OTA_TOKEN in wifi_config.h\n");
    }
    char token[128];
    if (httpd_req_get_hdr_value_str(req, "X-OTA-Token", token, sizeof(token)) != ESP_OK ||
        strcmp(token, OTA_TOKEN) != 0) {
        ESP_LOGW(TAG, "OTA rejected: missing or wrong token");
        return reply(req, "403 Forbidden", "wrong or missing X-OTA-Token\n");
    }
    bool expected = false;
    if (!s_busy.compare_exchange_strong(expected, true)) {
        return reply(req, "409 Conflict", "an update is already running\n");
    }
    const size_t total = req->content_len;
    const esp_partition_t *target = esp_ota_get_next_update_partition(nullptr);
    if (!target) {
        return fail(req, 0, "500 Internal Server Error", "no OTA partition (flash the new partition table by USB)\n");
    }
    if (total == 0 || total > target->size) {
        return fail(req, 0, "413 Payload Too Large", "image missing or larger than the app partition\n");
    }

    ESP_LOGI(TAG, "OTA: receiving %u bytes into %s", (unsigned)total, target->label);
    s_percent = 0;
    s_state = NET_OTA_RECEIVING;
    esp_ota_handle_t handle = 0;
    esp_err_t err = esp_ota_begin(target, OTA_WITH_SEQUENTIAL_WRITES, &handle);
    if (err != ESP_OK) {
        return fail(req, 0, "500 Internal Server Error", esp_err_to_name(err));
    }
    char *buf = static_cast<char *>(malloc(OTA_CHUNK));
    if (!buf) {
        return fail(req, handle, "500 Internal Server Error", "out of memory\n");
    }
    size_t received = 0;
    while (received < total) {
        const int n = httpd_req_recv(req, buf, std::min(OTA_CHUNK, total - received));
        if (n == HTTPD_SOCK_ERR_TIMEOUT) {
            continue;
        }
        if (n <= 0) {
            free(buf);
            return fail(req, handle, "400 Bad Request", "upload interrupted\n");
        }
        err = esp_ota_write(handle, buf, n);
        if (err != ESP_OK) {
            free(buf);
            return fail(req, handle, "400 Bad Request", "not a valid firmware image\n");
        }
        received += n;
        s_percent = (uint8_t)(received * 100 / total);
    }
    free(buf);
    err = esp_ota_end(handle); // verifies the image (header, checksum, chip)
    if (err != ESP_OK) {
        return fail(req, 0, "400 Bad Request", err == ESP_ERR_OTA_VALIDATE_FAILED ? "image failed validation\n"
                                                                                   : esp_err_to_name(err));
    }
    err = esp_ota_set_boot_partition(target);
    if (err != ESP_OK) {
        return fail(req, 0, "500 Internal Server Error", esp_err_to_name(err));
    }
    ESP_LOGI(TAG, "OTA: done, restarting into %s", target->label);
    reply(req, "200 OK", "OK, restarting\n");
    s_state = NET_OTA_DONE; // the UI task restarts once the reply is out
    return ESP_OK;
}

static void start_services()
{
    if (s_server) {
        return;
    }
    if (!s_mdns_ready && mdns_init() == ESP_OK) {
        s_mdns_ready = true;
        mdns_hostname_set(hostname());
        mdns_instance_name_set("Toothbrush timer");
        mdns_service_add(nullptr, "_http", "_tcp", 80, nullptr, 0);
    } else if (!s_mdns_ready) {
        ESP_LOGW(TAG, "mDNS unavailable; use the IP address");
    }
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.stack_size = 6144; // handlers keep their buffers static, not on the stack
    config.recv_wait_timeout = 15;
    config.lru_purge_enable = true;
    config.max_open_sockets = 4;  // one browser + an upload is plenty
    config.max_uri_handlers = 16; // web page assets + API + /info + /ota
    esp_err_t err = httpd_start(&s_server, &config);
    if (err != ESP_OK) {
        // Task stacks come from internal RAM, which the display and Wi-Fi use heavily. The
        // firmware runs from PSRAM (SPIRAM_XIP_FROM_PSRAM), so a PSRAM stack also survives flash
        // writes during an OTA upload.
        ESP_LOGW(TAG, "HTTP server (internal stack): %s, free internal RAM %u (largest %u); retrying in PSRAM",
                 esp_err_to_name(err), (unsigned)heap_caps_get_free_size(MALLOC_CAP_INTERNAL),
                 (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL));
        s_server = nullptr;
        config.task_caps = MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT;
        err = httpd_start(&s_server, &config);
    }
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "HTTP server failed to start: %s", esp_err_to_name(err));
        s_server = nullptr;
        return;
    }
    const httpd_uri_t info = {.uri = "/info", .method = HTTP_GET, .handler = info_handler, .user_ctx = nullptr};
    const httpd_uri_t ota = {.uri = "/ota", .method = HTTP_POST, .handler = ota_handler, .user_ctx = nullptr};
    httpd_register_uri_handler(s_server, &info);
    httpd_register_uri_handler(s_server, &ota);
    web_register(s_server, OTA_TOKEN);
}

static void reconnect(void *)
{
    if (s_enabled) {
        esp_wifi_connect();
    }
}

static void on_event(void *, esp_event_base_t base, int32_t id, void *data)
{
    if (base == WIFI_EVENT && id == WIFI_EVENT_STA_START) {
        esp_wifi_connect();
    } else if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        // Keep retrying quietly while enabled; the clock works fine offline.
        s_ip = 0;
        esp_timer_stop(s_reconnect_timer);
        if (s_enabled) {
            esp_timer_start_once(s_reconnect_timer, RECONNECT_DELAY_US);
        }
    } else if (base == IP_EVENT && id == IP_EVENT_STA_GOT_IP && s_enabled) {
        const auto *got = static_cast<const ip_event_got_ip_t *>(data);
        ESP_LOGI(TAG, "connected: " IPSTR " (%s.local)", IP2STR(&got->ip_info.ip), hostname());
        s_ip = got->ip_info.ip.addr;
        start_services();
    }
}

// One-time stack setup, done the first time Wi-Fi is switched on. Each step runs once, so switching
// Wi-Fi on again after a failure (e.g. ESP_ERR_NO_MEM) retries only what is missing.
static bool init_stack()
{
    static esp_netif_t *netif = nullptr;
    if (s_initialised) {
        return true;
    }
    ESP_LOGI(TAG, "free internal RAM %u bytes (largest block %u)",
             (unsigned)heap_caps_get_free_size(MALLOC_CAP_INTERNAL),
             (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL));
    if (!netif) {
        ESP_ERROR_CHECK(esp_netif_init());
        const esp_err_t loop_err = esp_event_loop_create_default();
        if (loop_err != ESP_OK && loop_err != ESP_ERR_INVALID_STATE) {
            ESP_LOGE(TAG, "event loop: %s", esp_err_to_name(loop_err));
            return false;
        }
        netif = esp_netif_create_default_wifi_sta();
        esp_netif_set_hostname(netif, hostname());
        const esp_timer_create_args_t timer = {.callback = reconnect, .arg = nullptr,
                                               .dispatch_method = ESP_TIMER_TASK, .name = "wifi_retry",
                                               .skip_unhandled_events = true};
        esp_timer_create(&timer, &s_reconnect_timer);
        esp_event_handler_instance_register(WIFI_EVENT, ESP_EVENT_ANY_ID, on_event, nullptr, nullptr);
        esp_event_handler_instance_register(IP_EVENT, IP_EVENT_STA_GOT_IP, on_event, nullptr, nullptr);
    }

    wifi_init_config_t init = WIFI_INIT_CONFIG_DEFAULT();
    const esp_err_t err = esp_wifi_init(&init);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Wi-Fi init: %s", esp_err_to_name(err));
        return false;
    }

    wifi_config_t config = {};
    strncpy(reinterpret_cast<char *>(config.sta.ssid), WIFI_SSID, sizeof(config.sta.ssid));
    strncpy(reinterpret_cast<char *>(config.sta.password), WIFI_PASSWORD, sizeof(config.sta.password));
    config.sta.threshold.authmode = WIFI_PASSWORD[0] ? WIFI_AUTH_WPA2_PSK : WIFI_AUTH_OPEN;
    esp_wifi_set_storage(WIFI_STORAGE_RAM); // credentials come from the build, not NVS
    esp_wifi_set_mode(WIFI_MODE_STA);
    esp_wifi_set_config(WIFI_IF_STA, &config);
    s_initialised = true;
    return true;
}

bool net_configured() { return WIFI_SSID[0] != '\0'; }

void net_set_enabled(bool enabled)
{
    if (!net_configured() || enabled == s_enabled) {
        return;
    }
    if (!enabled) {
        if (s_busy) {
            return; // never cut off an upload half-way
        }
        s_enabled = false;
        s_failed = false;
        s_ip = 0;
        esp_timer_stop(s_reconnect_timer);
        if (s_server) {
            httpd_stop(s_server);
            s_server = nullptr;
        }
        esp_wifi_stop();
        ESP_LOGI(TAG, "Wi-Fi off");
        return;
    }
    if (!init_stack()) {
        s_failed = true;
        return;
    }
    s_enabled = true;
    const esp_err_t err = esp_wifi_start();
    if (err != ESP_OK) {
        s_enabled = false;
        s_failed = true;
        ESP_LOGE(TAG, "Wi-Fi start: %s", esp_err_to_name(err));
        return;
    }
    s_failed = false;
    ESP_LOGI(TAG, "joining \"%s\"", WIFI_SSID);
}

bool net_enabled() { return s_enabled; }

NetWifiState net_wifi_state(uint32_t *ip)
{
    *ip = s_ip;
    if (!net_configured()) return NET_WIFI_UNCONFIGURED;
    if (s_failed) return NET_WIFI_ERROR;
    if (!s_enabled) return NET_WIFI_OFF;
    return *ip ? NET_WIFI_CONNECTED : NET_WIFI_CONNECTING;
}

NetOtaState net_ota_state() { return static_cast<NetOtaState>(s_state.load()); }

uint8_t net_ota_percent() { return s_percent.load(); }

void net_ota_acknowledge()
{
    uint8_t failed = NET_OTA_FAILED;
    s_state.compare_exchange_strong(failed, NET_OTA_IDLE);
}
