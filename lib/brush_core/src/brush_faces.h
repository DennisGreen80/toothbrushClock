#ifndef BRUSH_FACES_H
#define BRUSH_FACES_H

#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

#define BRUSH_FACE_COUNT 21

typedef struct {
    uint8_t id; /* stable ClockFace ID, independent of list position */
    bool enabled;
} brush_face_entry_t;

typedef struct {
    brush_face_entry_t entries[BRUSH_FACE_COUNT];
} brush_faces_t;

typedef enum {
    BRUSH_GROUP_EVERYDAY = 0,
    BRUSH_GROUP_CHRISTMAS,
    BRUSH_GROUP_BIRTHDAY,
    BRUSH_GROUP_COUNT,
} brush_face_group_t;
/* Filter value that matches every group. */
#define BRUSH_GROUP_ALL BRUSH_GROUP_COUNT

brush_face_group_t brush_face_group(uint8_t id);
/* Writes the list positions of faces in `filter` (a group or BRUSH_GROUP_ALL) in list order;
 * `positions` must hold BRUSH_FACE_COUNT entries. Returns how many were written. */
int brush_faces_filter(const brush_faces_t *faces, int filter, int *positions);
/* True if every face in the group is enabled. */
bool brush_faces_group_enabled(const brush_faces_t *faces, int group);
/* Enables or disables every face in a group; refuses to disable the last enabled faces. */
bool brush_faces_set_group(brush_faces_t *faces, int group, bool enabled);
void brush_faces_init(brush_faces_t *faces);
/* Restores an older complete ID prefix, appending newly added faces enabled. */
bool brush_faces_restore(brush_faces_t *faces, const brush_face_entry_t *entries, size_t count);
/* Every ID must occur exactly once, and at least one face must be enabled. */
bool brush_faces_valid(const brush_faces_t *faces);
int brush_faces_enabled_count(const brush_faces_t *faces);
bool brush_faces_is_enabled(const brush_faces_t *faces, uint8_t id);
uint8_t brush_faces_next(const brush_faces_t *faces, uint8_t current, bool forward);
/* Refuses to disable the last enabled face. */
bool brush_faces_toggle(brush_faces_t *faces, int position);
/* Moves one entry a single position; refuses to move past either end. */
bool brush_faces_move(brush_faces_t *faces, int position, bool up);
/* Exchanges two entries, e.g. neighbours in a filtered list. */
bool brush_faces_swap(brush_faces_t *faces, int a, int b);

#ifdef __cplusplus
}
#endif

#endif
