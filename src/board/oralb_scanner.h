// Shared passive BLE scanner for Oral-B toothbrushes and Oras/Amphiro showers (ESP-IDF NimBLE).
// Advertisements are parsed on the BLE host task and queued; drain them from the UI loop.
#pragma once

#include <stdint.h>

#include "brush_oralb.h"
#include "brush_shower.h"

struct OralbAdvertisement {
    uint8_t addr[6];
    oralb_adv_t adv;
};

struct ShowerAdvertisement {
    uint8_t addr[6];
    shower_adv_t adv;
};

// `share_radio`: Wi-Fi is on, so scan half the time and leave the radio the rest.
void oralb_scanner_start(bool share_radio);
// Switches between full-time and shared scanning when Wi-Fi is turned on or off.
void oralb_scanner_set_share_radio(bool share_radio);
// Stops scanning while paused (during OTA uploads, so Wi-Fi gets the radio to itself).
void oralb_scanner_set_paused(bool paused);
// Returns true and fills `out` while there are queued advertisements.
bool oralb_scanner_poll(OralbAdvertisement *out);
bool shower_scanner_poll(ShowerAdvertisement *out);
