# Task 03–04 baseline

The existing runnable project is `/mnt/ssd-storage/khoj`; `/home/aman/Documents/khoj/frontend` was not found. This workspace has no usable Git repository (`git status` reports not a repository), so changes cannot be distinguished with Git. Existing files have been preserved.

The app has React 19, Three 0.184, R3F 9, Drei 10, Rapier 2 and Ecctrl 2 installed. Male and female Quaternius models, optional hairstyles, ten individually prepared clips, player movement, camera and experimental fantasy clothing are present. Models have 65 named joints; bone rest transforms and inverse binds differ across source assets. Body position, UVs, normals, skin indices and weights are available. Existing fantasy clothing uses an approximate bounds mask and is not a modern Indian outfit. Female model already exists. The original archives remain in `assets/`.

Baseline `npm run build`: passed. `node scripts/check-outfit-compatibility.mjs`: 16 parts mapped, finite matrices. `node --experimental-strip-types scripts/check-animation-retargeting.mjs`: 20 model/clip combinations produced finite tracks. These are structural tests, not full browser or animation correctness tests. No 37-test smoke suite or npm test script was found in this checkout; historical 37/37 claims cannot be independently verified.

Previously recorded 30-second in-app browser measurements on Intel HD 520 at 504×624 are in `docs/performance-results.md`. They are not production 1280×720 tests, not HD 4400 results, and cannot establish sustained 30 FPS. Current CPU identified as i5-6200U and RAM approximately 19 GiB; do not attribute this run to the i3/HD 4400 machine. Indian police garments, civilian garments, proximity interaction and physical Android validation are absent at baseline.
