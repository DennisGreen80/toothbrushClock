#include "board/oralb_scanner.h"

#include <atomic>
#include <string.h>

#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "host/ble_gap.h"
#include "host/ble_hs.h"
#include "nimble/nimble_port.h"
#include "nimble/nimble_port_freertos.h"

namespace {

constexpr const char *TAG = "oralb";
// Interval == window: listen continuously. The brush advertises several times per second
// while brushing, so even a 50 % duty cycle would do; full duty keeps state changes snappy.
// With Wi-Fi on, the window is halved so the two share the radio.
constexpr uint16_t SCAN_INTERVAL_MS = 100;
constexpr uint16_t SCAN_WINDOW_MS = 100;
constexpr uint16_t SHARED_SCAN_WINDOW_MS = 50;
constexpr int QUEUE_LEN = 16;

QueueHandle_t s_queue = nullptr;
QueueHandle_t s_shower_queue = nullptr;
std::atomic<bool> s_share_radio{false};
std::atomic<bool> s_paused{false};
std::atomic<bool> s_synced{false};

void start_scan();

int gap_event(struct ble_gap_event *event, void *)
{
    if (event->type == BLE_GAP_EVENT_DISC_COMPLETE) {
        if (!s_paused) {
            start_scan(); // scanning runs forever; restart if the stack ever stops it
        }
        return 0;
    }
    if (event->type != BLE_GAP_EVENT_DISC) {
        return 0;
    }
    struct ble_hs_adv_fields fields;
    if (ble_hs_adv_parse_fields(&fields, event->disc.data, event->disc.length_data) != 0 || !fields.mfg_data) {
        return 0;
    }
    if (fields.mfg_data_len >= 2 && fields.mfg_data[0] == 0xEE && fields.mfg_data[1] == 0xFA) {
        ShowerAdvertisement shower;
        if (!brush_shower_parse(fields.mfg_data, fields.mfg_data_len, &shower.adv)) {
            ESP_LOGW(TAG, "unsupported Amphiro manufacturer payload (%u bytes)", fields.mfg_data_len);
            return 0;
        }
        memcpy(shower.addr, event->disc.addr.val, 6);
        xQueueSend(s_shower_queue, &shower, 0);
        return 0;
    }
    OralbAdvertisement item;
    // Manufacturer data starts with the little-endian company id, as brush_oralb_parse() expects.
    if (!brush_oralb_parse(fields.mfg_data, fields.mfg_data_len, &item.adv)) {
        return 0;
    }
    // NimBLE stores the address little-endian; the order only has to be consistent.
    memcpy(item.addr, event->disc.addr.val, 6);
    // Drop when full: a newer advertisement follows within milliseconds anyway.
    xQueueSend(s_queue, &item, 0);
    return 0;
}

void start_scan()
{
    struct ble_gap_disc_params params;
    memset(&params, 0, sizeof(params));
    params.itvl = BLE_GAP_SCAN_ITVL_MS(SCAN_INTERVAL_MS);
    params.window = BLE_GAP_SCAN_WIN_MS(s_share_radio ? SHARED_SCAN_WINDOW_MS : SCAN_WINDOW_MS);
    params.passive = 1;           // never sends anything to the brush
    params.filter_duplicates = 0; // every advertisement matters, the state changes while brushing
    const int rc = ble_gap_disc(BLE_OWN_ADDR_PUBLIC, BLE_HS_FOREVER, &params, gap_event, nullptr);
    if (rc != 0) {
        ESP_LOGE(TAG, "scan start failed: %d", rc);
    }
}

void on_sync()
{
    s_synced = true;
    if (!s_paused) {
        start_scan();
    }
}

void host_task(void *)
{
    nimble_port_run(); // returns only when nimble_port_stop() is called
    nimble_port_freertos_deinit();
}

} // namespace

void oralb_scanner_start(bool share_radio)
{
    s_share_radio = share_radio;
    s_queue = xQueueCreate(QUEUE_LEN, sizeof(OralbAdvertisement));
    s_shower_queue = xQueueCreate(QUEUE_LEN, sizeof(ShowerAdvertisement));
    if (!s_queue || !s_shower_queue) {
        ESP_LOGE(TAG, "BLE advertisement queue allocation failed");
        return;
    }
    if (nimble_port_init() != ESP_OK) {
        ESP_LOGE(TAG, "NimBLE init failed");
        return;
    }
    ble_hs_cfg.sync_cb = on_sync;
    nimble_port_freertos_init(host_task);
    ESP_LOGI(TAG, "passive BLE scan starting");
}

bool oralb_scanner_poll(OralbAdvertisement *out)
{
    return s_queue && xQueueReceive(s_queue, out, 0) == pdTRUE;
}

void oralb_scanner_set_share_radio(bool share_radio)
{
    if (s_share_radio.exchange(share_radio) == share_radio) {
        return;
    }
    if (s_synced && !s_paused) {
        ble_gap_disc_cancel(); // restart with the new scan window
        start_scan();
    }
}

void oralb_scanner_set_paused(bool paused)
{
    if (s_paused.exchange(paused) == paused || !s_synced) {
        return;
    }
    // NimBLE host calls are serialised internally, so this is safe from the UI task.
    if (paused) {
        ble_gap_disc_cancel();
    } else {
        start_scan();
    }
}

bool shower_scanner_poll(ShowerAdvertisement *out)
{
    return s_shower_queue && xQueueReceive(s_shower_queue, out, 0) == pdTRUE;
}
