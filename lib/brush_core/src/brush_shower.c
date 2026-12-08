#include "brush_shower.h"

#include <string.h>

bool brush_shower_parse(const uint8_t *mfg, size_t len, shower_adv_t *out)
{
    if (!mfg || !out || len != 21 || mfg[0] != 0xEE || mfg[1] != 0xFA ||
        mfg[18] != 0 || mfg[19] != 0 || mfg[20] != 0) {
        return false;
    }
    const uint8_t *p = mfg + 2;
    out->session = ((uint16_t)p[1] << 8) | p[2];
    out->seconds = ((uint16_t)p[3] << 8) | p[4];
    out->pulses = ((uint32_t)p[8] << 16) | ((uint32_t)p[9] << 8) | p[10];
    out->temperature_c = p[11];
    return true;
}

void brush_shower_init(shower_tracker_t *t) { memset(t, 0, sizeof(*t)); }

void brush_shower_on_adv(shower_tracker_t *t, const uint8_t addr[6],
                         const shower_adv_t *adv, uint32_t now_ms)
{
    if (t->seen && memcmp(t->addr, addr, 6) != 0) {
        return; /* The first compatible shower owns this tracker. */
    }
    const bool new_session = !t->seen || adv->session != t->reading.session;
    if (new_session) {
        if (t->seen && (uint32_t)(now_ms - t->last_progress_ms) < SHOWER_STOP_MS + SHOWER_HOLD_MS &&
            (uint16_t)(adv->session - t->reading.session) >= 0x8000) {
            return; /* Delayed packet from an older session. */
        }
        const uint64_t previous_total = brush_shower_visible(t, now_ms) ? t->total_pulses : 0;
        const uint32_t previous_progress = t->last_progress_ms;
        const uint8_t previous_temperature = t->reading.temperature_c;
        brush_shower_init(t);
        t->seen = true;
        memcpy(t->addr, addr, 6);
        t->reading = *adv;
        t->total_pulses = previous_total + adv->pulses;
        t->flow_seconds = adv->seconds;
        t->flow_pulses = adv->pulses;
        t->last_progress_ms = now_ms;
        if (previous_total > 0 && adv->pulses == 0) {
            t->last_progress_ms = previous_progress;
            t->reading.temperature_c = previous_temperature;
        }
        t->running = adv->pulses > 0;
        t->pending = t->running;
        return;
    }
    if (adv->seconds < t->reading.seconds || adv->pulses < t->reading.pulses) {
        return; /* Repeated/out-of-order broadcasts must not roll back totals. */
    }
    if (adv->pulses > t->reading.pulses) {
        if (!t->running && !brush_shower_visible(t, now_ms) && !t->dismissed) {
            t->total_pulses = 0;
        }
        t->total_pulses += adv->pulses - t->reading.pulses;
        if (!t->running && !t->dismissed) {
            t->pending = true;
        }
        t->running = true;
        t->last_progress_ms = now_ms;
    }
    if (adv->seconds > t->flow_seconds) {
        t->flow_lpm = (float)(adv->pulses - t->flow_pulses) * 60.0f /
                      (2560.0f * (adv->seconds - t->flow_seconds));
        t->flow_valid = true;
        t->flow_seconds = adv->seconds;
        t->flow_pulses = adv->pulses;
    }
    const uint8_t previous_temperature = t->reading.temperature_c;
    t->reading = *adv;
    if (adv->pulses == 0 && t->total_pulses > 0) {
        t->reading.temperature_c = previous_temperature;
    }
}

void brush_shower_tick(shower_tracker_t *t, uint32_t now_ms)
{
    if (t->running && (uint32_t)(now_ms - t->last_progress_ms) >= SHOWER_STOP_MS) {
        t->running = false;
        t->flow_lpm = 0;
    }
    if (!brush_shower_visible(t, now_ms)) {
        t->pending = false;
    }
}

bool brush_shower_visible(const shower_tracker_t *t, uint32_t now_ms)
{
    return t->seen && !t->dismissed && t->total_pulses > 0 &&
           (t->running || (uint32_t)(now_ms - t->last_progress_ms) < SHOWER_STOP_MS + SHOWER_HOLD_MS);
}

void brush_shower_dismiss(shower_tracker_t *t)
{
    t->dismissed = true;
    t->pending = false;
}
