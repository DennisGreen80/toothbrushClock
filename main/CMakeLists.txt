# The application sources live in ../src (shared paths with the README and preview/).
idf_component_register(
    SRC_DIRS "../src" "../src/board" "../src/net" "../src/ui" "../src/ui/fonts"
    INCLUDE_DIRS "../src"
    REQUIRES
        app_update
        brush_core
        bt
        esp_driver_gpio
        esp_driver_i2c
        esp_driver_ledc
        esp_driver_spi
        esp_event
        esp_http_server
        esp_lcd
        esp_netif
        esp_timer
        esp_wifi
        nvs_flash
)
