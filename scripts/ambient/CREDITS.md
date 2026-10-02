# Ambient sounds — credits

Lettera's ambient sounds are field recordings from [Freesound](https://freesound.org),
all released under [Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/)
(public domain). Attribution is not required; it is given here anyway.

| Sound | Recording | Author |
|---|---|---|
| `rain-countryside` | [Rain light 2 (rural)](https://freesound.org/s/200273/) | jmbphilmes |
| `rain-courtyard` | [AMB_M_City_Rain_Light.wav](https://freesound.org/s/171980/) | conleec |
| `storm-balcony` | [Rain and distant thunder 1](https://freesound.org/s/577846/) | vilmuhametshin |
| `storm-distant` | [distant storm 1.WAV](https://freesound.org/s/319568/) | Soojay |
| `fireplace-room` | [Silencyo_CC_Fire in Fireplace_Close Up_Reverberant](https://freesound.org/s/81801/) | silencyo |
| `fireplace-crackle` | [13_Fire in fireplace.wav](https://freesound.org/s/499032/) | 16FThumaF |
| `stream-gentle` | [Relaxing, Mountains, Rivers, Streams, Running Water](https://freesound.org/s/469009/) | INNORECORDS |
| `stream-forest` | [small stream forest](https://freesound.org/s/197023/) | Yuval |
| `waves-steady` | [waves_1.wav](https://freesound.org/s/241824/) | haldigital97 |
| `waves-baltic` | [Big waves hit land.wav](https://freesound.org/s/412308/) | straget |
| `cafe-crowded` | [coffee shop ambience](https://freesound.org/s/370973/) | waweee |
| `cafe-tokyo` | [OimachiExcelsiorCafe120.wav](https://freesound.org/s/42194/) | markystar |

## Processing applied

`scripts/ambient/build.py` cuts the steadiest stretch of each recording,
removes rumble below 25 Hz, brings every sound to -23 LUFS
(fires somewhat less: the limiter may cost at most 3 dB of loudness),
limits peaks to -3 dBFS, keeps the decoded file under 0 dBFS,
bakes a 3 s equal-power crossfade
into the loop seam and encodes to Ogg Vorbis (`oggenc -q 4`).
