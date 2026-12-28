# Task 06 performance

No Task 06 performance measurements were obtained. In particular no FPS, GPU, draw call or triangle results are claimed for Intel HD 520, Intel HD 4400, or Android.

A foreground manual benchmark is available from the game pause menu. It uses the existing frame sampler, waits five seconds and measures 30 seconds, records renderer, resolution, FPS, frame time, draw calls, triangles and memory object counts, and flags hidden or stalled samples. Select the scenario and perform it manually; the runner does not automate the scenario or enforce 1280 × 720. It cannot independently count console errors or report total system memory. The empty station scenario is not available in the game runner. Compare only samples with the same resolution, scene, device and foreground conditions.

Low uses DPR 1 and no shadows. Many station objects currently use separate meshes and materials; instancing, merging, room culling and draw-call budget validation remain outstanding. Vite reports an existing large runtime chunk, and loading performance is not yet measured in standalone Chrome.
