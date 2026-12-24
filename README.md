# Skyloong SK61 / GK61 for SignalRGB

Experimental community plugin providing live RGB control for one tested
Skyloong SK61/GK61 variant. Uses the stock firmware's Driver mode; no firmware
flashing or GK6+ background application is required.

**This is an early hardware-specific release, not official SignalRGB or
Skyloong support.** Other keyboards sold as “GK61” may use different hardware.

## Supported unit

| Field | Tested value |
| --- | --- |
| USB VID:PID | `1EA7:0907` |
| Internal model ID | `656801884` / `0x2726005C` |
| Internal model name | SK61 RGB |
| Firmware ID | `0x90219022` |
| Firmware version | 1.15 |
| Environment | Windows, SignalRGB 2.5.86 |

The plugin checks the internal model ID and refuses to configure other models.
The shared USB ID alone does not establish compatibility. Firmware ID is
documented above but is not currently enforced by the plugin.

## Install

1. Download `Skyloong_SK61_GK61_Experimental.js` from this repository.
2. Copy it into your Windows Documents folder under `WhirlwindFX\Plugins`.
   Use the actual Documents location if it is redirected to OneDrive.
3. Exit GK6+ completely. Disable **GK6+** in Windows Startup Apps if you want
   SignalRGB to control the keyboard automatically after signing in.
4. Restart SignalRGB. Look for **Skyloong SK61 / GK61 (Experimental)** in Devices.
5. Enable the device and position it in your lighting layout.

`Canvas` follows the active SignalRGB effect. `Forced` uses a fixed color.
`Startup Color` (soft white by default) lights the keyboard while the effect
has not supplied its first non-black Canvas frame. After that first frame,
normal black scenes and fades are respected.
The public version uses a generic SignalRGB keyboard icon. No manufacturer
image, driver package, firmware binary or original profile files are included.

## Fn keys and startup

SignalRGB initializes the normal key map and Fn map in keyboard RAM on each
initialization, so no manual selection of a GK6+ profile is needed.

| Combination | Function |
| --- | --- |
| Fn + `/` | Up |
| Fn + Right Shift | Up (additional shortcut) |
| Fn + Right Alt | Left |
| Fn + Menu | Down |
| Fn + Right Ctrl | Right |
| Fn + `1` … `0`, `-`, `=` | F1 … F12 |
| Fn + I / O / P | Print Screen / Scroll Lock / Pause |
| Fn + J / K / L | Insert / Home / Page Up |
| Fn + M / `,` / `.` | Delete / Page Down / End |
| Fn + A / S / D | Play/Pause / Previous track / Next track |
| Fn + F / G / H | Mute / Volume down / Volume up |
| Fn + Esc | Grave/backtick key |
| Fn + Windows | Toggle Windows-key lock |
| Fn + Backspace | Toggle keyboard lighting |
| Fn + `;` / `'` | Dim / brighten keyboard lighting (10% steps) |
| Fn + `\` | Pause/resume keyboard lighting |
| Fn + `[` / `]` | Previous/next keyboard lighting mode |
| Fn + Q | Return keyboard lighting to SignalRGB |
| Fn + W / E / R | Fixed color / Breathing / Rainbow lighting preset |

Navigation and media shortcuts follow the tested keyboard's photographed
legends. Some stock GK6X revisions put Print Screen on U or exchange End and
Page Down; this plugin deliberately uses I/O/P and M/comma/period as above.
Key names refer to physical ANSI positions, so moving keycaps does not remap
the underlying switches.

The light-icon shortcuts and Q/W/E/R are handled by this plugin using the
keyboard's Fn reports. Their modes are keyboard-local lighting presets; the
ordinary typing map stays the same. The fixed/breathing presets use the
plugin's Forced Color. Fn+Q restores the configured Canvas/Forced mode.
All lighting state starts enabled, synchronized and at full keyboard brightness
on initialization. A temporary USB recovery retains the chosen lighting state.

The normal map is initialized to this model's standard keys. Existing custom
Driver-mode mappings are replaced in RAM while this plugin is active.
GK6+ is not needed at startup; enable SignalRGB's own start-with-Windows option.
On shutdown, the plugin requests the keyboard's base mode.

## Reconnection and recovery

After detection the plugin waits two seconds before configuring the keyboard,
matching the startup delay used by the manufacturer's driver. Initialization
performs the USB setup and sends the first RGB frame directly, without waiting
for the effect's `Render()` callback or a keypress. Commands are
sent again once if their replies are missing, malformed or fail CRC validation.
Rejected RGB updates also trigger recovery. If communication still fails,
initialization is scheduled again after one second rather than leaving RGB
permanently stopped. Shutdown disables these retries.

Configuration in RAM is lost when the USB cable is disconnected. SignalRGB
must be running and detect the keyboard again to reapply it.

## Validation and current limits

- Confirmed on the tested unit: live color changes, full-keyboard solid RGB
  output, correct brightness, successful plugin initialization in SignalRGB.
- Included simulated tests cover startup without Render, an initial black Canvas,
  missing or rejected USB replies,
  corrupt and truncated reports, retry backoff, reinitialization, report-ID
  formats, key tables, brightness, shutdown and a new connection.
- **The latest reconnect fix still needs physical unplug/replug confirmation.**
- The Driver-mode Fn table is implemented. Fn+M (Delete) is confirmed on the
  tested unit; the remaining new navigation/media shortcuts and software
  lighting controls still need physical confirmation.
- The 61-key LED positions are included; individual per-key correspondence has
  not been visually calibrated key by key.
- Full PC cold-start behavior has not been tested. Bluetooth is not supported.
- If a keyboard remains powered while the PC is off and its firmware has put
  the LEDs to sleep, the latest plugin changes still need validation on that
  resume path. No device restart or synthetic keystroke is used.
- LEDs going dark after prolonged inactivity is still under investigation;
  this release does not claim to disable the keyboard's internal idle timer.

If reporting a problem, include the internal model and firmware version,
SignalRGB version, the relevant device-console error and what happened. Avoid
posting complete system logs or unrelated personal information.

## Development

No dependencies are required. With Node.js installed:

```sh
npm run check
npm test
```

The protocol uses 64-byte HID packets plus report ID zero and
CRC16/CCITT-FALSE. Driver-mode key tables use `0x16`; live-lighting setup uses
`0x17`; RGB-with-brightness updates use `0x1A`. Every response is consumed to
avoid filling the keyboard's small USB response queue. Rendering is limited
to 20 updates per second. Global brightness uses the native 0–20 range and
per-key brightness uses percentages (0–100).
Keyboard reports are enabled with `0x15:03`; valid `0x15:04` physical-key
bitmaps are consumed while awaiting command acknowledgements. Lighting
shortcuts act on Fn-modified key-down edges, without injecting OS keystrokes.

## Screen Ambience placement

The keyboard samples the pixels beneath it in SignalRGB's layout. If a row
repeats a taskbar or browser-border color, move the keyboard inward or adjust
the screen-capture area. A fixed-color test can distinguish this from a device
communication problem.

## Credits and license

Built from protocol research by [pixeltris](https://github.com/pixeltris/GK6X),
[David Konsumer](https://github.com/konsumer/node-gk6x) and
[Will Woods](https://github.com/wgwoods/gk64-python), with the
[SignalRGB plugin documentation](https://docs.signalrgb.com/developer/plugins/).
See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [LICENSE](LICENSE).

## Resumen en español

Plugin experimental para el modelo interno **656801884**, USB **1EA7:0907**.
Controla las luces con SignalRGB y aplica las flechas de Fn automáticamente,
sin abrir GK6+ ni elegir perfiles. Copia el archivo `.js` en
`Documentos\WhirlwindFX\Plugins`, cierra GK6+ y reinicia SignalRGB.
La última corrección de reconexión está probada con respuestas USB simuladas;
todavía falta confirmar físicamente la desconexión y reconexión.
