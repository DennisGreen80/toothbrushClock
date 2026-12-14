// Kept in its own file so only this file recompiles when the build time changes.
#include "app_version.h"

#include "build_version.h"

const char *app_version() { return BUILD_VERSION; }
