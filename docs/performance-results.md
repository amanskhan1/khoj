# KHOJ foreground performance observations

These are individual 30-second runs on 24 December 2026 in the Codex in-app browser, Low graphics, 504 × 624 rendering resolution, reporting ANGLE (Intel, Mesa Intel HD Graphics 520, OpenGL 4.6). They are not standalone Chrome results and should not be attributed to HD Graphics 4400. Frame-time values are mean frame time; 1% low is the reciprocal of the mean of the slowest 1% of frame times. Renderer counts are sampled at the end; cached models can affect geometry and texture counts. A single run is not enough to establish stable frame rate.

| Scenario | Average FPS | Min instantaneous FPS | 1% low FPS | Mean frame ms | Draw calls | Triangles | Geometries | Textures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| One female, idle in studio; ranger clothing and long hair | 56.7 | 12.5 | 19.2 | 17.7 | 9 | 23,774 | 17 | 57 |
| Same character, walk animation in place | 57.4 | 10.2 | 21.0 | 17.4 | 9 | 23,774 | 17 | 57 |
| Same character, sprint animation in place | 54.0 | 12.8 | 16.9 | 18.5 | 9 | 23,774 | 17 | 57 |
| Three characters; one walking in place, others idle; two clothed | 54.2 | 11.4 | 15.5 | 18.5 | 28 | 54,848 | 27 | 67 |
| Five characters; one walking in place, others idle; two clothed | 57.6 | 11.4 | 20.9 | 17.3 | 34 | 84,226 | 27 | 73 |
| Five characters with different selected outfit combinations, idle | 54.3 | 9.5 | 14.8 | 18.4 | 47 | 103,206 | 34 | 100 |

The runs were marked valid by the built-in foreground benchmark. Low percentile readings show frame spikes; none proves stable 30 FPS. These were recorded before the subsequent controller speed and touch-pointer changes; they did not exercise player movement. Five different outfits with player movement, sustained keyboard and mobile input, standalone Chrome, and HD 4400 remain untested. A few outfit switches were exercised, but no long-duration memory-leak test has been completed. The console showed the existing Three.Clock and Rapier initialization deprecation warnings and no errors in the inspected session.
