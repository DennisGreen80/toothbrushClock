# The application sources live in ../src (shared paths with the README and preview/).

# The web page, sim.js and fonts are compiled in as src/net/web_assets.cpp. Generate it before the
# source directories are scanned, and reconfigure when an input changes (PlatformIO builds also run
# the script from extra_scripts before every build).
set(web_inputs
    "${CMAKE_CURRENT_LIST_DIR}/../web/index.html"
    "${CMAKE_CURRENT_LIST_DIR}/../preview/sim.js"
    "${CMAKE_CURRENT_LIST_DIR}/../scripts/gen_web_assets.py")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${web_inputs})
idf_build_get_property(python PYTHON)
execute_process(
    COMMAND "${python}" "${CMAKE_CURRENT_LIST_DIR}/../scripts/gen_web_assets.py"
    RESULT_VARIABLE web_assets_result)
if(NOT web_assets_result EQUAL 0)
    message(FATAL_ERROR "scripts/gen_web_assets.py failed")
endif()

# src/build_version.h: version.txt + build time. PlatformIO regenerates it before every build; with
# idf.py the time is refreshed whenever CMake configures (e.g. `idf.py reconfigure build`).
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_CURRENT_LIST_DIR}/../version.txt")
execute_process(
    COMMAND "${python}" "${CMAKE_CURRENT_LIST_DIR}/../scripts/gen_version.py"
    RESULT_VARIABLE version_result)
if(NOT version_result EQUAL 0)
    message(FATAL_ERROR "scripts/gen_version.py failed")
endif()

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
