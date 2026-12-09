/* Passive Oras/Amphiro DHS advertisements, company 0xFAEE.
 * Protocol reference: chkuendig/hass-amphiro-ble (models.py).
 * Flow is estimated from cumulative turbine pulses and the device's elapsed seconds. */
#ifndef BRUSH_SHOWER_H
#define BRUSH_SHOWER_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define SHOWER_COMPANY_ID 0xFAEE
#define SHOWER_STOP_MS 15000u
#define SHOWER_HOLD_MS 180000u

typedef struct {
    uint16_t session;
    uint16_t seconds;
    uint32_t pulses; /* 2560 pulses per litre */
    uint8_t temperature_c;
} shower_adv_t;

/* Manufacturer data including its two little-endian company ID bytes.
 * Only the verified 19-byte payload with a zero trailer is supported. */
bool brush_shower_parse(const uint8_t *mfg, size_t len, shower_adv_t *out);

typedef struct {
    bool seen, running, dismissed, pending, flow_valid;
    uint8_t addr[6];
    shower_adv_t reading;
    uint64_t total_pulses; /* Includes DHS sessions resumed within the summary window. */
    float flow_lpm;
    uint16_t flow_seconds;
    uint32_t flow_pulses;
    uint32_t last_progress_ms;
    uint32_t start_ms; /* When the (possibly resumed) shower started; breaks within the hold count. */
} shower_tracker_t;

void brush_shower_init(shower_tracker_t *t);
void brush_shower_on_adv(shower_tracker_t *t, const uint8_t addr[6],
                         const shower_adv_t *adv, uint32_t now_ms);
void brush_shower_tick(shower_tracker_t *t, uint32_t now_ms);
bool brush_shower_visible(const shower_tracker_t *t, uint32_t now_ms);
/* Shower length: from the start until now while water runs, until the water stopped afterwards.
 * Breaks that end within the 3-minute hold are included. */
uint32_t brush_shower_duration_ms(const shower_tracker_t *t, uint32_t now_ms);
void brush_shower_dismiss(shower_tracker_t *t);

#ifdef __cplusplus
}
#endif
#endif
