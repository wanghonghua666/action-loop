# Completion feedback — 2026-12-12

Daily progress is computed from tasks dated today, not all saved tasks. SVG ring remains visible when that date has tasks. On a successful saved completion, the check draws with a spring response; a plan-colored point travels to the current daily ring and advances it. Undo reverses progress.

The final daily action triggers a brief halo, 16 small particles and a nonblocking acknowledgement. A persisted celebratedDays list prevents repeated celebrations on rechecking, including after reload. Rendering/navigation cancels outstanding animations and timers. Reduced-motion users receive static progress plus a short acknowledgement, without flight/particles. No sound, API usage or new dependencies.

Verification: 34 automated checks, live browser completion and quick undo, no console errors. Daily-trigger tests cover future/undated tasks, no-ops, empty days and repeat completion.
