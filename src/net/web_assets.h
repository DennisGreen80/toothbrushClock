// Web page files compiled into the firmware. The table lives in web_assets.cpp, which
// scripts/gen_web_assets.py generates from web/index.html, preview/sim.js and the face fonts.
#pragma once

#include <stddef.h>
#include <stdint.h>

struct WebAssetFile {
    const char *uri, *content_type;
    const uint8_t *data;
    size_t size;
    bool gzip;  // stored gzipped: sent with Content-Encoding: gzip
    bool cache; // fonts never change between builds of the page
};

extern const WebAssetFile kWebAssets[];
extern const size_t kWebAssetCount;
