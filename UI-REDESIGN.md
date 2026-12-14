# Minimal daily planner redesign — 2026-12-10

Navigation: Today, Calendar, Plans, plus a single creation entry point. Today shows dated actions only. Existing undated/overdue actions remain in a collapsed scheduling section; localStorage key and user records are preserved. New installations start with no demo goals.

Text input uses the existing Gemini intent endpoint. Image input uses Gemini observation; public video links continue through Supadata. Voice uses browser speech recognition when available and offers keyboard dictation fallback otherwise.

Plans are previewed before scheduling. The user chooses an existing/new plan, start date, optional time, and once/daily/weekly repetition with an end date. Repetition repeats selected actions; it is not a generated adaptive 100-day curriculum. Timed proposals are ordered sequentially and checked for conflicts with existing incomplete actions. Actions can be completed, undone and rescheduled. Completion counts measure actions, not goal attainment.

Data is still browser-local. External calendar synchronization, notifications and adaptive long-term curricula are not implemented. Existing Supadata/Gemini production secrets remain server-side.

Validation: 31 automated tests covering prior integrations, image observation and schedule boundaries; browser-tested actual Gemini text proposal, schedule confirmation, completion, rescheduling, and week/month navigation.
