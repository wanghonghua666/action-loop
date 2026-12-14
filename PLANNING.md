# Goal planning and review

- `/api/planner` first extracts a single-action/long-term choice and editable profile from user intent. Existing single-action scheduling remains available.
- Confirmed profile includes current level, success criterion, deadline, weekdays, daily minutes and optional start time. New plans and reviews send these to Gemini with reference material and relevant task completion/feedback records.
- Gemini proposes 1–6 phases and at most 21 actions across a selected seven-day window. Client and server check calendar dates, weekday availability, deadline, phase membership, daily budget and time overlaps. Retained manual/completed tasks for the same goal count towards the budget.
- Nothing is scheduled until explicit confirmation. Reviews replace only unfinished `managedBy: planner` tasks in the selected window for that goal. Completed, manual, overdue/out-of-window and unrelated tasks remain.
- Optional task reflection stores difficulty and free text; review is user-triggered. No forced reflection, automatic rescheduling, scheduled notifications, cross-device sync or guaranteed outcome.
- Last plan adjustment can be undone, including after reload, while the goal and its task records remain unchanged. A stale proposal or undo refuses to overwrite newer changes. New-plan creation is not offered as an undo action.
- Records remain in the existing browser localStorage. API credentials remain server-side. No schema reset or data migration is needed for older goals; their detail page offers the new planning flow.

Verification: planning tests cover invalid dates/availability, daily limits, conflicts, preserved records, persisted undo, stale proposals, API origin/key checks and profile/progress/feedback forwarded to the model. Existing completion, intent, import and scheduling suites remain included.
