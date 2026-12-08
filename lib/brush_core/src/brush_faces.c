#include "brush_faces.h"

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
    const int other = position + (up ? -1 : 1);
    if (position < 0 || position >= BRUSH_FACE_COUNT || other < 0 || other >= BRUSH_FACE_COUNT) {
        return false;
    }
    const brush_face_entry_t entry = faces->entries[position];
    faces->entries[position] = faces->entries[other];
    faces->entries[other] = entry;
    return true;
}
