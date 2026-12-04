# pi-mascot

A [pi](https://pi.dev) extension that replaces the startup header with the pi mascot, dressed for the season.

| When | Outfit |
|---|---|
| December | Christmas hat |
| January 1–6 (Epiphany) | The three kings: three pis with Melchior's crown, Caspar's mitre and Balthazar's turban, under the Star of Bethlehem |
| Easter season (two weeks before Easter Sunday through Easter Monday) | Bunny ears |
| May 4 (Star Wars Day) | Jedi hood and a green lightsaber |
| Any other day | Plain mascot |

The rest of the header (version, key hints, expandable startup help) works like pi's built-in header.

## Install

```sh
pi install git:github.com/joshdev-de/pi-mascot
```

Or from a local checkout:

```sh
pi install /path/to/pi-mascot
```

To try it for one session without installing:

```sh
pi -e git:github.com/joshdev-de/pi-mascot
```

## Usage

The outfit follows today's date. Use `/mascot` to check or change it:

| Command | Effect |
|---|---|
| `/mascot` | Show which outfit applies today and the date of Easter this year |
| `/mascot christmas` · `threekings` · `easter` · `starwars` · `plain` | Preview an outfit for the current session |
| `/mascot auto` | Return to the date-based outfit |
| `/mascot fly` | Play the 3D easter egg with the current mascot (fullscreen mode only) |
| `/mascot off` | Restore pi's built-in header for the current session |

In fullscreen mode you can also click the mascot to play the 3D animation.

To pin an outfit across sessions, set an environment variable:

```sh
PI_MASCOT_SEASON=starwars pi
```

Accepted values: `christmas`, `threekings`, `easter`, `starwars`, `plain`.

## Compatibility

- The header only appears in the interactive terminal UI; other modes are unaffected.
- The 3D animation reuses pi's own easter-egg module, which is internal to pi and is located at runtime. If a pi release moves or removes it, `/mascot fly` and clicking do nothing (`/mascot fly` shows a warning), and the static header keeps working.

## License

[MIT](LICENSE)
