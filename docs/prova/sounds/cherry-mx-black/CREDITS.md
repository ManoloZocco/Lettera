# Cherry MX Black ABS — typing samples

Per-key mechanical keyboard recordings, optimized for zero-latency typing in Lettera.

- **Source pack:** Cherry MX Black ABS by mechvibes, distributed through
  [thock-soundpacks](https://github.com/kamillobinski/thock-soundpacks) (Thock folder `DE401889-0CCB-4522-A213-836AAD88C447`)
- **Upstream project:** [Mechvibes](https://github.com/hainguyents13/mechvibes)
- **License:** MIT

## Processing applied

1. **Press and release apart**: each original holds the press and, about 110 ms later, the release click, cut off by the end of the file. Lettera plays the press when a key goes down and the release when it comes up. The press (`N.wav`) starts at the attack of its strike (walking back to 4% of its peak, 2.0 ms pre-roll; a click recorded 20 to 40 ms before the strike, with a dip between, is left out, or the two would sound as one sound twice), keeps its whole natural decay and ends at the quietest point before the release, with a 12 ms cosine fade. The release (`N-up.wav`) starts at its own attack, with the same pre-roll, and runs to the end of the recording, which cuts it off 11 to 144 ms in; its fade takes at most 8.0 ms or 30% of it (0.5 ms fade-in; each at most 200.0 ms). 
2. **Keys**: as the pack maps them, by PC scancode; the ISO key next to Z sounds like the backslash key.
3. **Downmixed to mono and normalized to 0.9 peak**, press and release together, so their balance stays as recorded.

Result: 84 recordings, 168 samples, total size 849.4 KB (reduced from 2801.6 KB).
