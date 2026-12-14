# Intent-first video flow

The import UI sends `stage=observe`. Video processing returns a concise description, explicitly uncertain details, internal observations and at most three contextual choices. It does not create tasks.

Users can choose a purpose, enter free text, or combine both. `/api/resolve` uses the observations, previous requests, previous result and latest correction. The video is not re-uploaded during refinement. Corrections clarify the interpretation; the AI is not claiming to have re-watched the video.

Results are answers, web resources, or a short action plan. Informational results force tasks to an empty array. Search results use Gemini's Google Search grounding; URLs are taken only from grounding metadata. If grounding is absent, the UI reports no verified sources rather than showing invented recommendations. Source pages have not been independently watched or pedagogically certified. Google search suggestions are displayed in a script-disabled sandboxed iframe.

Only explicit Save/Add writes results to localStorage. Answers can be saved without choosing a goal or creating tasks. Plans require a goal for selected tasks. Failed save restores the previous state to avoid duplicate additions on retry.

UI stays compact: two-sentence observation, up to three choices, one supplemental field; uncertainty and task evidence are collapsed. Result correction is under “調整する”. The original link/file import remains available. Existing saved videos/tasks are preserved.

Limits: each clarification accepts up to 1000 UI characters; the full clarification history is bounded. Changing purpose resets the draft conversation. Unsaved analysis lives only in the current page session. Video recognition may still be uncertain and should not be treated as guaranteed identification.

Verification: 24 automated checks passed, including legacy uploads, observation-only schema, intent validation, answer/task separation, correction context, grounded-source handling and search quota fallback. Real Instagram video DgktD6FgIgO produced a description and three choices; choosing to identify the dance returned an informational answer without tasks. The account's normal text generation returned 200, while Google Search grounding returned 429 quota exceeded. Until search quota is available, resource requests show an explicit unavailable notice and labelled manual YouTube/Google search links; these are not presented as verified tutorials.
