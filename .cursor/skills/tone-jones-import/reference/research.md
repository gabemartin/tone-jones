# Research and writing guide

## Search plan (6 max)

| # | Query shape | Looking for |
| --- | --- | --- |
| 1 | `<bassist> bass <song> <album> <year> recording` | Who played, which bass, studio, producer |
| 2 | `<bassist> bass gear <era>` / `<bassist> interview bass <year>` | Era instruments, strings, amps, technique quotes |
| 3 | `<album> recording sessions bass DI amp <studio>` | Signal chain, engineer notes |
| 4 | `<song> <artist> bass tone` / `<bassist> playing style pick fingers` | How the part is played: attack, muting, pick or fingers |
| 5-6 | Follow the strongest lead | Fill the biggest remaining gap |

No tuning searches. The user checks tuning by ear.

First confirm who played bass on the recording. Session players are common, and the band's live bassist is often wrong for the record.

## Source ranking

1. The player or engineer in an interview, liner notes, or a gear rundown about this song or session
2. Album credits (AllMusic, Discogs, Wikipedia) for who played, where, and who produced
3. Fan archives with dated photos for era instruments
4. Gear aggregators (Equipboard) and AI tone sites: leads only, never the sole source for a documented setting

## Fields

- **tuning**: `"Standard (E A D G)"` unless the song or artist is well known for another tuning (then use note names, e.g. `"Half-step down (Eb Ab Db Gb)"`). Set `tuningSource` only if a tone source you already cite happens to state it. No `Unverified:` prefix.
- **summary**: 1-2 sentences about the recorded sound. No disclaimers.
- **caveat**: one sentence when settings are inferred. Name what's missing ("The bass on this track isn't documented").
- **setup.bestBass**: start with the gear-list number, e.g. `"1 Fender Precision Bass (split-coil P only, flatwounds): ..."`. It must be a bass the user owns. If the record used something they don't own (a Höfner, say), pick the closest one and say what it stands in for. Set `bestBassSource` only if a source ties that kind of bass to this song or era.
- **bassSettings**: one entry per owned bass, best first. Use the control names printed in the brief, exactly. Knobs get `{ unit: "ten", from, to }`; the StingRay `Pickup selector` gets `position` (1 = bridge, 2 = both, 3 = neck). Every control gets a one-sentence `why`.
- **garageband**: `amp`, `cabinet` and `mic` must be the exact enum strings. `why` and `documented` are keyed by control id: `amp`, `cabinet`, `mic`, `channel`, `bright`, `gain`, `eq`, `bass`, `mid`, `treble`, `low`, `midFreq`, `high`, `graphicEq`, `compressor`, `comp`, `compGain`, `compMode`, `master`, `blend`. Use `blend` (not `directBox`) for the blend slider's why, because that's the key the panel reads. Channel II for passive basses; say in `why.channel` to switch to I for the StingRay.
- **quickDial**: only things not on the amp plug-in: Scarlett INST, Scarlett gain (clock knob, e.g. 11-1), pan. Don't repeat amp, EQ or compressor settings. Don't set `value` and `knob` on the same row.
- **altAmp**: include it when the gear lists one. Add a caveat if you couldn't verify its panel.
- **sources**: `{ title, url }`. Put the quoted fact in the title when it helps, e.g. `Beat Instrumental interview, 1973 (Höfner on sessions)`. Indexes are 1-based in the order you list them.

## Refresh mode

The brief prints "A previous answer…" with rules. Keep every setting unless a source you found contradicts it, and cite that source on anything you change. Keep the tuning as it is. Keep the old sources unless they're wrong.

## Worked example

"Witchy Woman" by the Eagles, saved as `eagles--witchy-woman--3bf89146`:

- Player and bass: Randy Meisner. A 1973 Beat Instrumental interview says he played a Höfner on sessions, and a photo from early 1972 shows the Höfner. Nothing names the bass on this track, so `bestBass` is the flatwound P as a Höfner stand-in, with no `bestBassSource`.
- Session: Olympic Studios, Glyn Johns, Feb 1972 (AllMusic). This is context in the summary, not a documented setting.
- Every knob is inferred, so there are no `source` or `documented` indexes.
