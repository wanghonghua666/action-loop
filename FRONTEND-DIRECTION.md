# Frontend direction — 2026-12-12

Applied reference: https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md

Brief: a quiet Japanese personal schedule. Preserve the approved Apple-like simplicity and Noto Sans JP / Inter pairing. The memorable element is the aligned time column, not decoration.

Tokens: canvas #F7F8FA; surface #FFFFFF; ink #20212B; secondary #666B78; accent #5262DF; separator #E5E8EF. Noto Sans JP for Japanese, Inter tabular numbers for time. Body 16px, secondary 14px, headings 28–34px. Left-aligned content, consistent 24px page insets, restrained separators.

Today: [time] [action title / duration + plan] [completion]. Empty states offer an immediately visible action. Plans use editorial rows rather than identical cards. Short input opens in a bottom sheet; plan review, scheduling and rescheduling use an expanded screen. User-triggered completion gets immediate feedback and Undo; no decorative entrance animations.

Critique before implementation: preserve the established accent and fonts instead of inventing a new brand. Reduce large empty-state padding, stacked card outlines, unnecessary lead-ins, and small text. Distinguish navigation chrome from primary action. Maintain keyboard focus, reduced motion, and explicit error text.
