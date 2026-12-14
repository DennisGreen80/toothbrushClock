# Toothbrush Timer

A sleek bathroom clock and toothbrush timer for the round
[Waveshare ESP32-S3-Touch-LCD-2.8C](https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8C)
(480×480 ST7701 display, GT911 touch, PCF85063 RTC, buzzer).

| Idle clock | One timer | Two timers | Four timers |
| :---: | :---: | :---: | :---: |
| ![Idle clock](docs/screens/1-idle-clock.svg) | ![One timer](docs/screens/2-one-timer.svg) | ![Two timers](docs/screens/3-two-timers.svg) | ![Four timers](docs/screens/5-four-timers.svg) |
| **Three timers + add slot** | **Done (2:00 reached)** | **Count-up mode** | **Settings** |
| ![Three timers](docs/screens/4-three-timers.svg) | ![Done](docs/screens/6-done.svg) | ![Count up](docs/screens/7-count-up-mode.svg) | ![Settings](docs/screens/8-settings.svg) |

### Clock faces

**Classic** keeps the original look. **Synthwave** adds a striped sunset, a perspective grid that
slowly cycles through neon colors, and a seconds ring that reveals a fixed gradient as the minute
progresses. **Flower Power** takes its cue from late-'60s screen prints: a cream dial, bold
daisies, curved stripes, and a rim that lights one dot or daisy per second, then resets each
minute. **Christmas** (Danish: **Jul**) pairs a deep evergreen dial with hanging ornaments,
a little winter forest, and a gold seconds sweep. **90s** uses bright Memphis-inspired shapes,
while **Reindeer** (Danish: **Rensdyr**) has a snowy night and a reindeer. **Woven Heart** (Danish:
**Julehjerte**) is a felt-style Danish braided heart with a red bow, pom-poms and embroidery on a
stitched green dial, and **Candy Cane** (Danish: **Slikstok**) bends two candy canes into a heart above
peppermints and sprinkles, with a red-and-white striped seconds ring. Hold the idle clock (or tap the gear) to open Settings, tap **Themes** (Danish:
**Temaer**) to open the theme list. Tap a name to select it, **✓ / ✕** to enable or disable it,
and **↑ / ↓** to move it earlier or later in the list. Use the page arrows to reach all themes.
At least one theme must stay enabled; disabling the selected theme selects the next enabled one.
Tap **Done** to return to Settings, then **Done** again to save the order, enabled states and selection.
Alternatively, swipe left or right
on the idle clock to change and save the face, following the list order and skipping disabled themes.
The browser simulator also has a **Clock face** selector, showing only enabled themes in list order;
its theme configuration is saved in browser local storage. While timers run, the face is simplified to a plain dial in its colors behind
the rings (light faces like Flower Power and Candy Cane keep their light dial, with timer colors
darkened slightly for contrast); the long-idle screensaver is shared by all faces.

| Synthwave | Flower Power | Christmas |
| :---: | :---: | :---: |
| ![Synthwave clock face](docs/screens/14-synthwave.svg) | ![Flower Power clock face](docs/screens/15-flower-power.svg) | ![Christmas clock face](docs/screens/16-christmas.svg) |

| 90s | Reindeer | Woven Heart | Candy Cane |
| :---: | :---: | :---: | :---: |
| ![90s clock face](docs/screens/17-nineties.svg) | ![Reindeer clock face](docs/screens/18-reindeer.svg) | ![Woven Heart clock face](docs/screens/19-woven-heart.svg) | ![Candy Cane clock face](docs/screens/20-candy-cane.svg) |

![Theme order and enabled states in Settings](docs/screens/da/24-themes.svg)

### Full-scene Christmas and birthday faces

These faces fill the dial with decorations rather than reserving the top corners for
birthday flags:

- **Gingerbread Village / Honningkageby** — icing-covered houses, candy canes and gently falling snow.
- **Santa's Sleigh / Julemandens kane** — Santa and his reindeer glide across a starry sky above snowy rooftops.
- **Christmas Tree / Juletræ** — a large tree, hanging baubles and presents; its 60 lights illuminate
  progressively with the seconds, then reset each minute.
- **Snowy Tree / Sneklædt juletræ** — an outdoor cousin to Christmas Tree, with a blue winter night,
  crescent moon, a snow-laden upright fir with uneven drooping branches, rounded snow clusters, drifting snow and
  scattered silver glints in the branches and sky rather than rows of garland lights. It keeps the
  rounded Fredoka clock/date font and has matching Christmas countdown and shower backgrounds.
- **Space Party / Rumfest** — a blue-and-turquoise birthday party with planets, balloons, confetti,
  a cake and a rocket that travels around the seconds ring.
- **Fairytale Party / Eventyrfest** — a pink, lilac and gold birthday party with a castle, balloons,
  confetti, cake and a sparkling trail around the dial.
- **Jolly Snowman / Glad snemand** — a bright green glow with a cheerful snowman in a green bobble
  hat and golden bow tie, rosy cheeks and an open smile, waving both mittened arms from a snow
  drift; big baubles swing on curly gold ribbons beside a pine bough. Whimsical
  **Mountains of Christmas** font.
- **Snowman Trio / Tre snemænd** — vintage folk-art: sage striped wallpaper, warm red and mustard
  stars and three smiling, rosy-cheeked snowmen cheering with raised twig arms and bobbing in the
  cream snow (the middle one has holly on his hat); hand-lettered **Kalam** font. The snowmen fill
  the space of the "Tap to start brushing" hint, so this face omits it (tapping still starts a timer).
- **Rustic Wood / Rustik jul** — wooden planks with Roman hour numerals, pine garlands, red berries,
  white-edged red stars and an iced gingerbread star; slab-serif **Alfa Slab One** font.
- **Christmas Carol / Julesang** — a sheet-music dial with minute ticks and Roman numerals, staves,
  red quavers, a red treble clef and a pine sprig with baubles and a pinecone; **Playfair Display**
  font.
- **Tree Ornaments / Julekugler** — fir boughs with twinkling warm lights, hung with a playful mix of
  decorations: baubles, gold and silver bells, a padded heart, a red paper star, a candy cane and a
  flickering candle on holly; **Berkshire Swash** font.
- **Presents / Gaver** — a deep burgundy dial with a glowing velvet bow, swags of twinkling fairy
  lights, drifting gold confetti and a stack of striped, dotted and ribboned gifts on fir sprigs;
  rounded **Fredoka** font.
- **Bokeh Lights / Slørede julelys** — softly glowing, out-of-focus colorful lights against a deep
  winter-night background; elegant **Playfair Display** font.

These full-scene Christmas faces hide the standalone birthday flags, even on a listed birthday.
The birthday faces have small Danish flags built into their cake scene instead of flags above the
clock. As with other faces, decorations fade away while brushing or entering the shared screensaver.
Swipe up from any of the new Christmas faces for its matching countdown; birthday faces use the
default Christmas countdown. Custom fonts can still be switched off.

Existing saved theme IDs, order, enabled states and selection are preserved when upgrading;
new faces are appended to the list enabled.

Themes belong to a group — **Everyday / Hverdag** (Classic, Synthwave, Flower Power, 90s),
**Christmas / Jul** (all Christmas faces) or **Birthday / Fødselsdag** (Space Party, Fairytale
Party). On the device's theme screen and on the web page, the group is shown under each theme name,
filter chips narrow the list to one group, and **Enable all / Disable all** switches a whole group
on or off for swiping (it refuses to disable the last enabled themes). Moving a theme up or down in a
filtered list swaps it with its neighbour in that group.

| Gingerbread Village | Santa's Sleigh | Christmas Tree |
| :---: | :---: | :---: |
| ![Gingerbread Village preview](docs/screens/da/25-gingerbread.png) | ![Santa's Sleigh preview](docs/screens/da/26-sleigh.png) | ![Christmas Tree preview](docs/screens/da/27-tree.png) |

| Space Party | Fairytale Party |
| :---: | :---: |
| ![Space Party preview](docs/screens/da/28-space-party.png) | ![Fairytale Party preview](docs/screens/da/29-fairytale.png) |

| Snowy Tree | Matching countdown |
| :---: | :---: |
| ![Snowy Tree preview](docs/screens/da/32-snow-tree.svg) | ![Snowy Tree countdown](docs/screens/da/33-snow-tree-countdown.svg) |

| Jolly Snowman | Snowman Trio | Rustic Wood | Christmas Carol |
| :---: | :---: | :---: | :---: |
| ![Jolly Snowman preview](docs/screens/da/34-snowman.png) | ![Snowman Trio preview](docs/screens/da/35-snowmen.png) | ![Rustic Wood preview](docs/screens/da/36-rustic.png) | ![Christmas Carol preview](docs/screens/da/37-carol.png) |

| Tree Ornaments | Presents | Bokeh Lights |
| :---: | :---: | :---: |
| ![Tree Ornaments preview](docs/screens/da/38-ornaments.svg) | ![Presents preview](docs/screens/da/39-presents.svg) | ![Bokeh Lights preview](docs/screens/da/40-bokeh-lights.svg) |

### Long-idle screensaver

After 15 minutes without touch and with no timer running, the clock settles into a dim screensaver:
the seconds ring fades away and the accent starts cycling through the timer palette. The clock
and date stay centered for the first 5 minutes of screensaver mode, then gently drift.
Use **Exit screensaver** in the browser preview to wake the clock without starting a timer.

![Long-idle screensaver](docs/screens/12-screensaver.svg)

### Birthday flags

On a listed birthday, two Danish flags wave above the idle clock, with soft highlights that follow
the folds. While the screensaver is on, a single bigger flag takes their place and drifts with the
clock. The flags stay out of the way while a timer is visible. To fly them on any other day, switch
them on in settings (the small Dannebrog button, **✓ / ✕**); they switch off by themselves at
midnight.

| Idle clock | Screensaver |
| :---: | :---: |
| ![Birthday flags](docs/screens/13-birthday.svg) | ![Birthday flag on the screensaver](docs/screens/13b-birthday-screensaver.svg) |

Set the recurring dates on the device's [web page](#web-page) (**Birthdays**, up to 8); they are
saved with the other settings.
Entries are `{month, day}` (for example, `{6, 14},` is 14 June); no dates are enabled by default.
To see the animation without changing the date, turn on **Preview birthday flags** in the simulator.
Use **Birthday flag layout** to compare the default with the mirrored version.

### Christmas countdown

Swipe up on the idle clock for a Christmas countdown that matches the selected Christmas,
Reindeer, Woven Heart, Candy Cane, Gingerbread Village, Santa's Sleigh or Christmas Tree face,
including its colors and optional custom font.
Other clock faces use the default Christmas scene, with slowly
twinkling strings of lights, snowflakes and presents; swipe down to go
back (it also returns by itself after 5 minutes without a touch, or when a toothbrush starts a
timer). Until 1 December it counts **days until December** (Danish: *dage til december*), then
**days until Christmas** (*dage til jul*, to Christmas Eve), and 24–26 December shows a gold star
and **Merry Christmas** (*Glædelig jul*). From 27 December it counts to the next December. The
number and text use the matching Christmas face's font (Berkshire Swash on the default scene),
or the standard digits and font with custom fonts switched off.
The simulator's **Date** field previews other days.

| Until December | Until Christmas | 24–26 December |
| :---: | :---: | :---: |
| ![Days until December](docs/screens/da/21-countdown-december.svg) | ![Days until Christmas](docs/screens/da/22-countdown-christmas.svg) | ![Merry Christmas](docs/screens/da/23-countdown-merry.svg) |

### Transitions

Starting the first timer – the date fades, the big clock glides up into a small header and the ring blooms in:

![Start transition](docs/screens/transition-start.svg)

Adding a timer – the "+" morphs into the new ring while the existing ring slides aside:

![Add transition](docs/screens/transition-add.svg)

Last timer removed – the ring shrinks away and the big clock returns:

![Finish transition](docs/screens/transition-finish.svg)

### Oral-B toothbrush timers

| Brushing | Too hard | Mixed with manual timers |
| :---: | :---: | :---: |
| ![Oral-B brushing](docs/screens/9-oralb-brushing.svg) | ![Too hard](docs/screens/10-oralb-too-hard.svg) | ![Mixed](docs/screens/11-oralb-mixed.svg) |

![Oral-B start transition](docs/screens/transition-oralb-start.svg)

## Features

- **Clock** – large segment-style `HH:MM`, date with the full month name (for example,
  *mandag d. 7 december*), and a sweeping seconds ring. Time is kept by the
  on-board PCF85063 RTC (the system clock is re-synced from it every 10 minutes).
- **Brush timers** – tap the clock to start a timer (2:00 by default; 1:40, 1:00 or 0:40 in settings).
  The ring is split into four mouth quadrants (upper right → lower right → lower left → upper left),
  one per quarter of the brushing time (30 s with 2:00).
- **Several timers at once** – up to 4 (one per family member, each in its own color; the first
  timer gets a random color). The layout
  adapts: one big ring, two side by side, or a 2×2 grid with a "+" slot.
- **Countdown or count-up** – selectable in settings. When the time is up the ring morphs into a
  star-eyed smiley; finished timers disappear automatically 6 seconds later.
- **Finish smiley** – when a timer finishes, its digits fade and the ring contracts into a smiley
  in the timer's color that rates the brushing by quarters of the brushing time (with 2:00: under
  30 s a straight mouth, 30–59 s a half smile, 60–89 s a smile, 90–119 s an open grin; only a
  completed timer gets a smile with twinkling gold star eyes). A cancelled timer shows its
  smiley for 6 s before disappearing. Preview: [preview/smileys.html](preview/smileys.html).
- **Smooth transitions** – every layout change is animated (eased moves, springy ring bloom,
  fades); rings "breathe" briefly on each quarter mark and with a bigger pulse when done; the
  settings screen cross-fades; the backlight fades in on boot and fades when dimming/waking.
- **Buzzer cues** – the on-board active buzzer is switched on or off; software can't adjust its volume.
  Short cues mark brushing progress (shown for 2:00; the marks are quarters of the brushing time).
  Power-up, settings, pause/resume and cancelling are silent.
  | Event | Pattern |
  | --- | --- |
  | Timer started | One 45 ms pip |
  | 0:30 / 1:00 / 1:30 | One / two / three 30 ms pips |
  | 2:00 reached | Two longer pips (45 ms and 75 ms) |
- **Auto-dim and screensaver** – the backlight dims after 3 minutes without touches when no timer
  is running, then drops to 8% brightness after 15 minutes. The screensaver keeps a soft, color-cycling
  clock and date on screen, with a slow position shift starting at 20 minutes of total inactivity.
  Touching the screen wakes it smoothly; that first touch only wakes it, so tap again to start a timer.
- **Oral-B toothbrush integration** – switching on an Oral-B Bluetooth brush (iO series tested in
  the protocol fixtures; other Bluetooth models use the same advertisement) automatically starts a
  timer with a toothbrush icon, synced to the brush's own session clock. See
  [Oral-B toothbrushes](#oral-b-toothbrushes).
- **English and Danish** – switch in settings (stored in flash; Danish is the default on first
  boot). Danish screenshots: [docs/screens/da](docs/screens/da).

  | Idle | Timers | Settings |
  | :---: | :---: | :---: |
  | ![Idle (da)](docs/screens/da/1-idle-clock.svg) | ![Timers (da)](docs/screens/da/4-three-timers.svg) | ![Settings (da)](docs/screens/da/8-settings.svg) |

## Using it

| Where | Tap | Hold (0.4 s) |
| --- | --- | --- |
| Idle clock | start a timer | open settings |
| ⚙ gear (right of the idle clock) | open settings (set the date/time, mode, sound, face, language) | – |
| Timer ring | pause / resume (dismiss when done or showing a smiley) | cancel the timer (shows its smiley for 6 s) |
| Toothbrush ring | – while brushing (dismiss when done or showing a smiley) | dismiss the timer (shows its smiley for 6 s) |
| **+** button / empty slot | add another timer | – |
| Shower screen | dismiss | – |

Swipe left or right on the idle clock to cycle clock faces, and up for the
[Christmas countdown](#christmas-countdown) (swipe down to return). Swipe down on the clock for the
[shower screen](#orasamphiro-digital-hand-shower) above it; tap or swipe up to dismiss. A press only counts as a tap if the finger
stays within ~24 px, so a swipe never starts a timer by accident.

**Settings** lets you set the time (hold the arrows to repeat) and date (choose day, month, and year),
switch countdown/count-up,
mute the buzzer, set the screen brightness (25–100 %, applied immediately; dimming and the
screensaver scale with it), turn the Christmas faces' custom font on/off (**Aa ✓ / ✕**), fly the
birthday flags today (Dannebrog **✓ / ✕**, off again at midnight), choose the
brushing time (**🔔 2:00 / 1:40 / 1:00 / 0:40**), manage theme order and enabled states, and change
the language. Settings are stored in flash (NVS); the selected date and time are written to the RTC
when you tap **Done**.

> **Keeping time without power:** the RTC only survives power loss with a rechargeable cell
> connected to the board's *RTC battery header*. Without one, the firmware seeds the
> clock from the firmware build time on first boot – just correct the date and time in settings.

## Oral-B toothbrushes

Oral-B Bluetooth brushes broadcast their status in BLE advertisements (manufacturer data, company
ID `0x00DC`) several times per second. The timer listens **passively** – it never connects or
pairs, so the Oral-B app keeps working normally and nothing needs to be set up.

| Brush | Timer |
| --- | --- |
| Switched on | a toothbrush timer appears ("bi-bi-beeep"), already at the brush's own time |
| Switched off | the timer pauses |
| On again within 30 s | the same timer resumes silently |
| Off for more than 30 s | the timer disappears |
| Out of range / silent for 4 s | treated as switched off |

- Toothbrush timers show a **toothbrush icon** and an **inner pressure ring**: soft white
  normally, **red with "Too hard"** (and a small pulse) while the brush reports too much pressure.
- The 30 s / 2:00 sounds are the same as for manual timers. Several brushes are tracked
  independently (each gets its own ring, up to 4 timers in total).
- Tapping a toothbrush ring does nothing while brushing (use the brush's button); tap a finished
  one to dismiss it. Holding a ring dismisses it – it won't come back until that brush has been
  off for 30 s.
- **Pressure colors:** the passive advertisement only carries a "too hard" flag. The brush's
  white/green distinction (too soft vs. optimal) is only available over an active GATT connection,
  so the ring stays neutral white instead of turning green.
- **Battery warnings (not implemented):** battery level is not available through the current
  passive advertisement integration. A below-20% warning after brushing would require an
  active Bluetooth GATT connection to read the battery level, which may conflict with the Oral-B app.
- BLE scanning uses the NimBLE host built into ESP-IDF. Protocol details are based on the open-source
  [oralb-ble](https://github.com/Bluetooth-Devices/oralb-ble) parser.

## Oras/Amphiro digital hand shower

The shared passive BLE scan also listens for the DHS manufacturer ID `0xFAEE`, using the
19-byte advertisement payload documented by
[hass-amphiro-ble](https://github.com/chkuendig/hass-amphiro-ble). No connection or pairing is needed.
The first compatible shower detected after boot is tracked; other shower addresses are ignored.
Unrecognised payload formats are logged, not guessed.

- Water flow automatically opens a screen **above the clock**, using the selected face's artwork
  and colours. The **shower time** is the large figure; below it are temperature in Celsius,
  estimated flow in L/min (while the water runs) and accumulated litres.
  Flow is calculated from changes in turbine pulses (2560 per litre) and device elapsed seconds;
  it displays `--` until two usable readings arrive.
- The time counts from when the water came on (using the DHS's own elapsed seconds) and stops at
  the moment the water stopped.
- Automatic switching is deferred during brushing or Settings. A brushing timer starting while
  the shower screen is open temporarily returns to the timers; the shower can reopen afterwards.
  Shower activity wakes the display and prevents dimming while its readings are visible.
- Advertisements have no verified explicit end-of-shower flag. **15 seconds without volume
  progress** is treated as stopped, including repeated unchanged broadcasts. Time, temperature and
  total remain for **three minutes** afterwards, or until tapped/swiped away. Temperature is the
  last reported value, not a calculated average.
- Restarting within that hold continues the accumulated litres and the time, which then includes
  the break, even if the DHS increments its
  session number and resets its counters. After expiry or dismissal, a new DHS session starts a
  fresh total and time. Dismissing an ongoing session prevents its advertisements from reopening the screen.
- Swipe down on the idle clock to open it manually; without current readings it shows a waiting
  message. The Christmas countdown remains below the clock.

The decoder is verified against the integration's sample packets, not yet against this Oras unit
or a hardware firmware build. Other Amphiro payload variants may require captured advertisements.

| Live shower | Retained summary |
| :---: | :---: |
| ![Live shower](docs/screens/da/30-shower-live.svg) | ![Shower summary](docs/screens/da/31-shower-finished.svg) |

## Previews

- `docs/screens/*.svg` – static screenshots (regenerate with `node preview/render.js`).
  The five new faces also have captured PNG previews in `docs/screens/da/`; recapture these from
  the corresponding SVGs in a browser after changing their artwork.
- `preview/index.html` – interactive simulator: open it in a browser, click/hold on the screen,
  preview the long-idle screensaver, speed up time, hear the buzzer patterns and switch two virtual
  Oral-B brushes on/off. The Oras DHS controls simulate start/stop, flow and temperature through the
  shower advertisement parser, including resuming within the three-minute hold.

The preview (`preview/sim.js`) is a port of the timer logic, scene animations, layout and drawing
code, so the screenshots match the device geometry. Keep it in sync when changing the UI.
`node preview/render.js` also writes the transition filmstrips.

## Building and flashing

The firmware is an [ESP-IDF](https://docs.espressif.com/projects/esp-idf/en/v6.1.1/esp32s3/)
project (ESP-IDF **6.1.1**, LVGL **9.6**) built with [pioarduino](https://github.com/pioarduino/platform-espressif32),
the community fork of PlatformIO's ESP32 platform (VS Code extension or CLI). `platformio.ini` pins
pioarduino **61.04.00**, which ships ESP-IDF 6.1.1; the toolchain, ESP-IDF and LVGL (from the
component registry) are downloaded on the first build.

```sh
pio run -e waveshare_28c                 # build (the default environment)
pio run -e waveshare_28c -t upload       # flash via the USB-C "UART" port
pio device monitor -e waveshare_28c      # serial log at 115200 baud
pio test -e native                       # unit tests for the timer logic (needs a host C compiler)
node --test test/test_preview.js          # preview themes, date and Christmas countdown tests
```

If the upload doesn't start automatically, hold **BOOT**, tap **RESET**, release **BOOT** and retry.
Settings saved by the earlier Arduino firmware are kept (same NVS partition, namespace and keys).
It is a regular ESP-IDF project, so `idf.py set-target esp32s3` + `idf.py build flash monitor` works too.

#### Version number

The firmware version, e.g. **1.1.202612141644**, is shown at the bottom of the Settings screen and
in the boot log. Edit `version.txt` to set the first two numbers (`<major>.<minor>`, e.g. `1.1`);
`scripts/gen_version.py` appends the local build time (`YYYYMMDDHHMM`) into the git-ignored
`src/build_version.h`. PlatformIO runs it before every build, and only `src/app_version.cpp`
recompiles when the time changes. With `idf.py` the time is refreshed when CMake configures, e.g.
`idf.py reconfigure build`.

#### Running `pio` with only the pioarduino VS Code extension

The extension brings its own copy of the CLI but doesn't put it on `PATH`, so a plain PowerShell
says `pio` is not recognized. Either:

- **VS Code sidebar:** pioarduino (ant) icon → **Project Tasks** → pick the environment
  (`waveshare_28c` or `waveshare_28c_ota`) → **General → Build / Upload / Monitor**.
- **The extension's terminal:** its *New Terminal* button opens a terminal where `pio` works.
- **Any PowerShell**, using the full path (or an alias for the session; add the line to your
  `$PROFILE` to keep it):

  ```powershell
  & "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe" run -e waveshare_28c -t upload
  Set-Alias pio "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe"
  pio run -e waveshare_28c_ota -t upload
  ```

`sdkconfig.defaults` holds the project configuration (flash/PSRAM, NimBLE, LVGL). pioarduino keeps
the resulting configuration in `sdkconfig.waveshare_28c` (idf.py: `sdkconfig`); values already in
that file win over the defaults, so delete it after editing `sdkconfig.defaults`.
`pio run -e waveshare_28c -t menuconfig` (or `idf.py menuconfig`) → **Toothbrush timer** has the display tunables:

| Option | Default | |
| --- | --- | --- |
| LCD pixel clock (MHz) | 18 | ~65 Hz refresh. Below ~12 MHz colored backgrounds pulse in intensity |
| LCD bounce buffer height (lines) | 10 | lines per internal-RAM bounce buffer (4–40, must divide 480) |

The RGB panel scans out a frame buffer in PSRAM. With bounce buffers the LCD DMA reads from two
small internal-RAM buffers that the CPU refills from PSRAM, so heavy PSRAM traffic (LVGL rendering,
flash writes) no longer starves the panel – the cause of the sideways drift seen above 16 MHz in the
Arduino build. If the picture ever shifts or tears, lower the pixel clock or raise the bounce lines.

### Wi-Fi and over-the-air updates

Wi-Fi is optional and only used for pushing new firmware. It is **off by default**: switch it on
with the Wi-Fi button (left of the time) in Settings; the choice is saved and restored after a
restart. The button is dimmed when no SSID is configured. Fill in the git-ignored
`src/wifi_config.h` before building:

| Setting | |
| --- | --- |
| `WIFI_SSID`, `WIFI_PASSWORD` | 2.4 GHz network to join; empty SSID = Wi-Fi unavailable |
| `WIFI_HOSTNAME` | mDNS name, reachable as `<name>.local`; empty = `toothbrush` |
| `OTA_TOKEN` | shared secret for uploads (any random string); empty = OTA disabled |

Both values are compiled into the firmware (so don't share the `.bin`). The partition table has two
6 MB app slots (`ota_0`/`ota_1`), so **the first build with this table must be flashed by USB**;
that also installs the bootloader with rollback support.

Step by step:

1. Fill in `src/wifi_config.h`, then delete `sdkconfig.waveshare_28c` (and
   `sdkconfig.waveshare_28c_ota` if present) so the Wi-Fi/rollback defaults are picked up.
2. Flash once over USB: `pio run -e waveshare_28c -t upload`.
3. On the device: **Settings → Wi-Fi ✓ → Færdig/Done**. The IP address then appears under the
   Wi-Fi button in Settings (`...` while connecting), and the serial log shows
   `connected: 192.168.x.x (toothbrush.local)`.
4. From now on, update over Wi-Fi:

```sh
pio run -e waveshare_28c_ota -t upload                           # build + push to <WIFI_HOSTNAME>.local
pio run -e waveshare_28c_ota -t upload --upload-port 192.168.1.50 # if .local names don't resolve
curl -H "X-OTA-Token: <token>" --data-binary @.pio/build/waveshare_28c/firmware.bin http://toothbrush.local/ota
```

The upload environment reads the token and host name from `src/wifi_config.h`. It builds into its
own folder (`.pio/build/waveshare_28c_ota`), so its first run is a full build. The `curl` line
sends an image you already built with `waveshare_28c`. In VS Code: **Project Tasks →
waveshare_28c_ota → Upload**.

`http://toothbrush.local/info` shows the running version, build time and app slot. During an upload
the screen shows the progress, the BLE scan pauses, and the device restarts into the new image.
A wrong token, an invalid image or an interrupted upload leaves the running firmware untouched
(the screen shows "Update failed" for a few seconds). If a new image crashes or resets before it
has run for 10 seconds, the bootloader rolls back to the previous one. While Wi-Fi is on, the BLE
scan listens 50 % of the time (instead of continuously) to share the radio; switching Wi-Fi off in
Settings restores full-time scanning. Wi-Fi can't be switched off during an upload.

The token protects against accidental or casual uploads on your own network; it is sent in plain
HTTP, which is fine for a hobby device on a home LAN. A USB flash always works as a fallback. If a
USB flash ever seems to have no effect after OTA updates (the bootloader still picks the other
slot), erase the OTA data once: `pio run -e waveshare_28c -t erase` (this also clears settings), or
`esptool.py erase_region 0xc10000 0x2000`.

### Web page

While Wi-Fi is on, `http://toothbrush.local/` (or the IP address) serves a page from the device:

- **Live view** of the screen (drawn with the simulator's renderer from `/api/state`, polled once a
  second). Tap it, or **Start brushing**, to start a timer.
- **Settings**: language, countdown/count up, brushing time, sound, brightness, festive fonts,
  Wi-Fi, birthday flags today, and the device clock (**Use this computer's time**).
- **Birthdays**: up to 8 recurring dates that raise the birthday flags.
- **Themes**: previews of every face; select, enable/disable and reorder them.

Changes are applied when you press **Save**, exactly as if they were made on the device, and are
refused while Settings are open on the device itself. Starting timers and saving require the
`OTA_TOKEN` when one is set: the page asks for it once and remembers it in the browser.

| Endpoint | |
| --- | --- |
| `GET /api/state` | JSON: time, current screen, settings, timers, shower |
| `POST /api/settings` | form fields, all optional: `lang`, `count_up`, `sound`, `face`, `brightness`, `custom_font`, `duration`, `wifi`, `flags_date`, `faces` (`id.enabled_…` in order), `birthdays` (`month-day_…`), `time` (`YYYY-MM-DD-hh-mm-ss`) |
| `POST /api/start` | start a timer |
| `GET /info`, `POST /ota` | version, firmware upload |

The page lives in `web/index.html`. `scripts/gen_web_assets.py` compiles it into the firmware as
`src/net/web_assets.cpp` (generated, git-ignored) together with `preview/sim.js` (both gzipped) and the
face fonts – about 210 KB. It runs before every PlatformIO build and when CMake configures. Opened
straight from the repository (or with
`?mock`), it runs against a built-in demo device, which is handy for working on it.

## Project layout

```
platformio.ini            pioarduino build (ESP-IDF 6.1.1), Wi-Fi OTA upload environment + native unit tests
CMakeLists.txt            ESP-IDF project
sdkconfig.defaults        ESP32-S3, 16 MB flash, 8 MB octal PSRAM, NimBLE, Wi-Fi, rollback, LVGL configuration
partitions.csv            NVS + two 6 MB app slots for OTA (ota_0/ota_1) + otadata
scripts/ota_upload.py     PlatformIO upload over Wi-Fi (reads OTA_TOKEN from src/wifi_config.h)
scripts/gen_web_assets.py web page + sim.js + fonts -> src/net/web_assets.cpp (runs during builds)
scripts/gen_version.py    version.txt + build time -> src/build_version.h (runs during builds)
version.txt               <major>.<minor> of the firmware version shown in Settings
main/                     ESP-IDF component that builds src/ (CMakeLists, idf_component.yml
                          with the LVGL and mDNS dependencies, Kconfig "Toothbrush timer" menu)
lib/brush_core/           platform-independent logic (unit tested; also an ESP-IDF component)
  brush_core.*            timers, 30 s marks, screen layout
  brush_faces.*           ordered theme entries, enabled states and cycling (stable face IDs)
  brush_scene.*           animated scene: tweens/easing between layouts, ring pulses
  brush_i18n.*            English/Danish strings and date format
  brush_oralb.*           Oral-B advertisement parser + brush-to-timer tracking
  brush_shower.*          Oras/Amphiro decoder, flow calculation and retained shower totals
src/main.cpp              app_main + UI task, LVGL glue, timekeeping, settings (NVS), app actions, OTA screen
src/wifi_config.h         local Wi-Fi credentials + OTA token (git-ignored; optional)
src/net/                  net.*: Wi-Fi station, mDNS, HTTP /ota endpoint (esp_ota_*)
                          web.*: web page + /api (state snapshot and command queue to the UI task)
web/index.html            device web page (live view, tap to start, settings, birthdays, themes)
src/board/                hardware drivers
  pins.h                  pin map (from the board schematic)
  hal.h                   millis()/delay_ms()
  i2c_bus.*               shared I2C master bus
  exio.*                  TCA9554 IO expander (LCD/touch reset, LCD CS, buzzer)
  display.*               ST7701 init over 3-wire SPI + RGB565 panel (bounce buffers) + PWM backlight
  touch.*                 GT911 touch controller
  rtc_pcf85063.*          PCF85063 real-time clock
  buzzer.*                buzzer sound patterns (FreeRTOS task)
  oralb_scanner.*         shared passive BLE scan for Oral-B and Oras/Amphiro advertisements
src/ui/                   LVGL user interface
  lv_compat.h             small LVGL 9 helpers
  seg_digits.*            scalable segment-style digits (custom drawn)
  brush_icon.*            scalable toothbrush icon (custom drawn)
  ui.*                    idle clock, adaptive timer rings, settings and Christmas countdown screens
  fonts/                  Montserrat 14/20/28 with ÆØÅæøå + LVGL symbols, Berkshire Swash / Fredoka /
                          Cinzel Decorative / Mountains of Christmas / Kalam / Alfa Slab One /
                          Playfair Display clock + date fonts for the festive faces (generated)
test/test_brush_core/     Unity tests for lib/brush_core
preview/                  browser simulator + SVG screenshot renderer
```
## Hardware notes

| Function | Connection |
| --- | --- |
| I2C (touch, RTC, IMU, expander) | SDA GPIO15, SCL GPIO7 |
| LCD RGB data | B: 5, 45, 48, 47, 21 · G: 14, 13, 12, 11, 10, 9 · R: 46, 3, 8, 18, 17 |
| LCD sync | HSYNC 38, VSYNC 39, DE 40, PCLK 41 |
| LCD init SPI | SDA GPIO1, SCK GPIO2, CS = expander P2 |
| Backlight | GPIO6 (PWM) |
| Touch INT / RST | GPIO16 / expander P1 |
| LCD reset | expander P0 |
| Buzzer | expander P7 (active buzzer, on/off) |

Tunables (durations, brightness, dimming, default language) are at the top of `src/main.cpp`;
colors and layout are in `src/ui/ui.cpp` and `lib/brush_core/src/brush_core.c`.

Montserrat is licensed under the SIL Open Font License 1.1 and FontAwesome Free under the
SIL OFL 1.1 (fonts); both are redistributed by LVGL. Berkshire Swash, Fredoka, Cinzel Decorative,
Mountains of Christmas, Kalam, Alfa Slab One and Playfair Display (SIL OFL 1.1) come
from Google Fonts via [Fontsource](https://fontsource.org/); see `preview/fonts/*-LICENSE.txt`.

## Translations and fonts

All user-visible text lives in `lib/brush_core/src/brush_i18n.c` (mirrored in `preview/sim.js`).
LVGL's built-in fonts are ASCII-only, so `src/ui/fonts/tb_font_*.c` were generated with
[lv_font_conv](https://github.com/lvgl/lv_font_conv) from the Montserrat-Medium and FontAwesome
files in LVGL's `scripts/built_in_font` folder. Text using characters outside the font renders as
boxes – when adding a language or characters, extend the `-r` ranges and regenerate (run in that
folder, once per size 14/20/28):

```sh
npx lv_font_conv@1.5.2 --no-compress --no-prefilter --bpp 4 --size 20 \
  --font Montserrat-Medium.ttf -r 0x20-0x7F,0xB0,0x2022,0xC5,0xC6,0xD8,0xE5,0xE6,0xF8 \
  --font FontAwesome5-Solid+Brands+Regular.woff \
  -r 61441,61448,61451,61452,61453,61457,61459,61461,61465,61468,61473,61478,61479,61480,61502,61507,61512,61515,61516,61517,61521,61522,61523,61524,61543,61544,61550,61552,61553,61556,61559,61560,61561,61563,61587,61589,61636,61637,61639,61641,61664,61671,61674,61683,61724,61732,61787,61931,62016,62017,62018,62019,62020,62087,62099,62212,62189,62810,63426,63650 \
  --format lvgl --force-fast-kern-format --lv-include lvgl.h -o tb_font_20.c
```

The festive faces use **Berkshire Swash** (Christmas, Woven Heart and Tree Ornaments),
**Cinzel Decorative** Bold (Reindeer, Santa's Sleigh and Fairytale Party) and **Fredoka** (Candy Cane,
Gingerbread Village, Christmas Tree, Snowy Tree, Space Party and Presents) for the idle clock and the date;
the card-inspired faces use **Mountains of Christmas** Bold (Jolly Snowman), **Kalam** Bold (Snowman
Trio), **Alfa Slab One** (Rustic Wood) and **Playfair Display** ExtraBold (Christmas Carol and Bokeh Lights);
the countdown uses the matching face's font, and the small hint stays in Montserrat for legibility.
The clock fonts contain only `0-9` and `:`, sized so the widest time clears the settings gear
(`preview/fonts.html` compares other candidates). Regenerate from the Fontsource WOFF files
(`npm pack @fontsource/berkshire-swash @fontsource/fredoka @fontsource/cinzel-decorative`, files in
`package/files/`):

```sh
npx lv_font_conv@1.5.2 --no-compress --no-prefilter --bpp 4 --size 126 \
  --font berkshire-swash-latin-400-normal.woff -r 0x30-0x3A \
  --format lvgl --force-fast-kern-format --lv-include lvgl.h -o tb_font_berkshire_clock.c
npx lv_font_conv@1.5.2 --no-compress --no-prefilter --bpp 4 --size 28 \
  --font berkshire-swash-latin-400-normal.woff -r 0x20-0x7F,0xC5,0xC6,0xD8,0xE5,0xE6,0xF8 \
  --format lvgl --force-fast-kern-format --lv-include lvgl.h -o tb_font_berkshire_28.c
# Fredoka: same with fredoka-latin-600-normal.woff, --size 130 (clock) and 28 (date)
# Cinzel Decorative: same with cinzel-decorative-latin-700-normal.woff, --size 110 (clock) and 28 (date)
# Countdown's bigger "1" on the last day: Berkshire Swash, --size 170 -r 0x31 -o tb_font_berkshire_one.c
# Card-inspired faces (lv_font_conv@1.5.3), clock / date sizes:
#   mountains-of-christmas-latin-700-normal.woff 150 / 28 -> tb_font_mountains_*.c
#   kalam-latin-700-normal.woff                  126 / 28 -> tb_font_kalam_*.c
#   alfa-slab-one-latin-400-normal.woff          104 / 28 -> tb_font_alfa_*.c
#   playfair-display-latin-800-normal.woff       112 / 28 -> tb_font_playfair_*.c
```

lv_font_conv 1.5.2 writes LVGL 8 code: in the generated file, wrap the `cache` declaration and the
`.cache = &cache` member in `#if LVGL_VERSION_MAJOR == 8` (LVGL 9 has no glyph cache there), and make
the `font_dsc` guard `#if LVGL_VERSION_MAJOR >= 8` – compare with an existing `tb_font_*.c`.
Version 1.5.3 already emits these LVGL 9 guards.
