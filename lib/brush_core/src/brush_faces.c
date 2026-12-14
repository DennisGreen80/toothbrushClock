#include "brush_faces.h"

/* Indexed by stable face ID (ClockFace in src/ui/ui.h); mirrored by FACE_GROUPS in preview/sim.js. */
static const uint8_t kFaceGroups[BRUSH_FACE_COUNT] = {
    BRUSH_GROUP_EVERYDAY,  /* classic */
    BRUSH_GROUP_EVERYDAY,  /* synthwave */
    BRUSH_GROUP_EVERYDAY,  /* flower power */
    BRUSH_GROUP_CHRISTMAS, /* christmas */
    BRUSH_GROUP_EVERYDAY,  /* 90s */
    BRUSH_GROUP_CHRISTMAS, /* reindeer */
    BRUSH_GROUP_CHRISTMAS, /* woven heart */
    BRUSH_GROUP_CHRISTMAS, /* candy cane */
    BRUSH_GROUP_CHRISTMAS, /* gingerbread */
    BRUSH_GROUP_CHRISTMAS, /* sleigh */
    BRUSH_GROUP_CHRISTMAS, /* tree */
    BRUSH_GROUP_BIRTHDAY,  /* space party */
    BRUSH_GROUP_BIRTHDAY,  /* fairytale */
    BRUSH_GROUP_CHRISTMAS, /* snowy tree */
    BRUSH_GROUP_CHRISTMAS, /* snowman */
    BRUSH_GROUP_CHRISTMAS, /* snowmen */
    BRUSH_GROUP_CHRISTMAS, /* rustic */
    BRUSH_GROUP_CHRISTMAS, /* carol */
    BRUSH_GROUP_CHRISTMAS, /* ornaments */
    BRUSH_GROUP_CHRISTMAS, /* presents */
    BRUSH_GROUP_CHRISTMAS, /* bokeh lights */
};

brush_face_group_t brush_face_group(uint8_t id)
{
    return id < BRUSH_FACE_COUNT ? (brush_face_group_t)kFaceGroups[id] : BRUSH_GROUP_EVERYDAY;
}

int brush_faces_filter(const brush_faces_t *faces, int filter, int *positions)
{
    int n = 0;
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        if (filter == BRUSH_GROUP_ALL || (int)brush_face_group(faces->entries[i].id) == filter) {
            positions[n++] = i;
        }
    }
    return n;
}

bool brush_faces_group_enabled(const brush_faces_t *faces, int group)
{
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        if ((int)brush_face_group(faces->entries[i].id) == group && !faces->entries[i].enabled) {
            return false;
        }
    }
    return true;
}

bool brush_faces_set_group(brush_faces_t *faces, int group, bool enabled)
{
    if (group < 0 || group >= BRUSH_GROUP_COUNT) {
        return false;
    }
    brush_faces_t updated = *faces;
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        if ((int)brush_face_group(updated.entries[i].id) == group) {
            updated.entries[i].enabled = enabled;
        }
    }
    if (brush_faces_enabled_count(&updated) == 0) {
        return false;
    }
    *faces = updated;
    return true;
}

void brush_faces_init(brush_faces_t *faces)
{
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        faces->entries[i] = (brush_face_entry_t){(uint8_t)i, true};
    }
}

bool brush_faces_restore(brush_faces_t *faces, const brush_face_entry_t *entries, size_t count)
{
    if (count == 0 || count > BRUSH_FACE_COUNT) {
        return false;
    }
    brush_faces_t restored;
    brush_faces_init(&restored);
    unsigned seen = 0;
    bool enabled = false;
    for (size_t i = 0; i < count; i++) {
        const uint8_t id = entries[i].id;
        if (id >= count || (seen & (1u << id))) {
            return false;
        }
        seen |= 1u << id;
        enabled = enabled || entries[i].enabled;
        restored.entries[i] = entries[i];
    }
    if (!enabled) {
        return false;
    }
    *faces = restored;
    return true;
}

int brush_faces_enabled_count(const brush_faces_t *faces)
{
    int count = 0;
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        count += faces->entries[i].enabled;
    }
    return count;
}

bool brush_faces_valid(const brush_faces_t *faces)
{
    unsigned seen = 0;
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        const uint8_t id = faces->entries[i].id;
        if (id >= BRUSH_FACE_COUNT || (seen & (1u << id))) {
            return false;
        }
        seen |= 1u << id;
    }
    return brush_faces_enabled_count(faces) > 0;
}

bool brush_faces_is_enabled(const brush_faces_t *faces, uint8_t id)
{
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        if (faces->entries[i].id == id) {
            return faces->entries[i].enabled;
        }
    }
    return false;
}

uint8_t brush_faces_next(const brush_faces_t *faces, uint8_t current, bool forward)
{
    int position = forward ? BRUSH_FACE_COUNT - 1 : 0;
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        if (faces->entries[i].id == current) {
            position = i;
            break;
        }
    }
    for (int i = 0; i < BRUSH_FACE_COUNT; i++) {
        position = (position + (forward ? 1 : BRUSH_FACE_COUNT - 1)) % BRUSH_FACE_COUNT;
        if (faces->entries[position].enabled) {
            return faces->entries[position].id;
        }
    }
    return current; /* caller maintains a valid list */
}

bool brush_faces_toggle(brush_faces_t *faces, int position)
{
    if (position < 0 || position >= BRUSH_FACE_COUNT ||
        (faces->entries[position].enabled && brush_faces_enabled_count(faces) == 1)) {
        return false;
    }
    faces->entries[position].enabled = !faces->entries[position].enabled;
    return true;
}

bool brush_faces_move(brush_faces_t *faces, int position, bool up)
{
    return brush_faces_swap(faces, position, position + (up ? -1 : 1));
}

bool brush_faces_swap(brush_faces_t *faces, int a, int b)
{
    if (a < 0 || a >= BRUSH_FACE_COUNT || b < 0 || b >= BRUSH_FACE_COUNT || a == b) {
        return false;
    }
    const brush_face_entry_t entry = faces->entries[a];
    faces->entries[a] = faces->entries[b];
    faces->entries[b] = entry;
    return true;
}
