---
project: productivity-app
path: TestClaudeCode
type: web app (React client + Node server, PWA)
status: active
phase: "Goals feature (GOALS_PLAN.md): Phases 1–4 merged into main and pushed"
next_step: "Check that server (Railway) and client (Vercel) both deployed from main, try Goals on the phone with real data, then install MyWorkspaceGoals in Scriptable and check it on the phone"
blocked_on: ""
repo: https://github.com/CostasSav/productivity-app
updated: 2026-12-17
---
# productivity-app — progress

Tasks, planning, calendar and habits app, installable on iPhone as a PWA.
The folder is still called `TestClaudeCode`; this is the live repo.
(An older PWA copy was moved to `OLD/productivity-app` on 2026-11-30 – do not use it.)

## Done
- Core app: tasks, sections, calendar, planning; data fetching on TanStack Query
- Phase 1 – PWA install on iPhone
- Phase 3A – read-only external calendar feeds (server)
- Phase 3B – Week/Day hourly calendar with external events (client)
- Phase 3C – release preparation
- Since then: shading for non-working hours, all-day tasks, drag-out fixes, "Hide done" filter
- Notes ↔ meetings: link a note to a calendar event or create a time box from the note; name events whose title is hidden ("Busy"); open the linked note from the calendar
- Goals Phase 1 (branch `feature/goals`): long-term goals with why, milestones, status and archive, linked to sections, tasks, habits and plannings (see `GOALS_PLAN.md`)
- Goals Phase 2 (branch `feature/goals`): Goals strip on Today, Quiet/Neglected flags with thresholds in Settings, weekly activity bars, new-year goals card
- Goals Phase 3 (branch `feature/goals`): weekly review on Today (check, what moved, next step as a task, pause/drop, overdue targets) and the goal journal with a check-in trend
- Goals Phase 4 (branch `feature/goals`): read-only Scriptable Goals widget (`MyWorkspaceGoals.js`, `GET /api/widgets/goals`)

## Next
- Later for goals: AI Coach (`GOALS_PLAN.md`, needs its own design)
- Dialogs on phones sit under the menu button and the floating button (shared `Modal` is z-40); worth a small fix
- Link with SecondBrain (vault ↔ app sync, see `SecondBrain/PROGRESS.md`)

## Log
- 2026-12-17 — `feature/goals` fast-forwarded into `main` and pushed (with the three earlier local commits: CLAUDE.md/PROGRESS.md, Notes ↔ meetings, UI pass). origin/main now at the Goals Phase 4 commit
- 2026-12-17 — Goals Phase 4 on `feature/goals`: `GET /api/widgets/goals` (read token, GET-only, no-store; active goals most neglected first, max 5, with attention, days quiet, last activity, last-7-days count, next milestone; totals and review-due flag; never the why/description/review notes) and `scriptable/MyWorkspaceGoals.js` (small: attention summary; medium: 3 goals; large: 5 with next milestone; read-only rows). 163 server tests, 65 Scriptable mock-runtime tests pass; endpoint checked against the real server on synthetic data with a throwaway token. Needs on-device check after deploy
- 2026-12-17 — Goals Phase 3 on `feature/goals`: weekly review (`server/src/db/goalReviews.ts`; `GET /api/goals/review`, `POST /api/goals/review` and `/review/skip`, `GET /api/goals/reviews`; review day in goal settings, Sunday by default). The Today card shows from the review day until finished or skipped. The review goes one goal per step: why, last 7 days, On track/Slipping/Stuck, "What moved?" pre-filled, next step created as a linked task, pause/drop, Achieved/Extend/Drop for passed targets; saved all at once. The goal page gets "Weekly check-ins": trend of the last 12 plus the journal. 160 server + 42 client tests pass, tsc + build pass; checked in headless Chrome on synthetic data (desktop light, 390px dark), including skip and moving the review day
- 2026-12-17 — Goals Phase 2 on `feature/goals`: `GET /api/goals/activity` (last activity per goal from done tasks, habit check-ins through linked habits and milestones; days quiet since the last activity or since the goal was set/resumed; weekly counts) and `GET`/`PUT /api/goals/settings` (quiet 14 / neglected 30 days by default). Client: Goals strip on Today (collapsible, not hideable, empty states), Quiet/Neglected badges with icon + label, 12-week bars on overview cards, 52-week bars on the goal page (tooltip by mouse/keyboard, screen-reader table), new-year card (Dec 20–Jan 15, opens the form preset to that year, dismissible per year), Settings → Goals thresholds; activity refreshes when tasks, sections or habit logs change. 154 server + 40 client tests pass, tsc + build pass; checked in headless Chrome on synthetic data (desktop, 390px, dark, faked 22 Dec date for the card)
- 2026-12-17 — Goals Phase 1 on `feature/goals` (design agreed in a grilling session, written to `GOALS_PLAN.md`): `goals` store + `/api/goals` (CRUD, order, milestones), goal links on sections/tasks/habits/plannings (deleting a goal unlinks), tasks record `completed_at` (backfilled from `updated_at` for done tasks); Goals page (open goals, archive by year, soft limit 5), goal detail (why, milestones, linked items, + Task, Link existing…, delete), goal pickers in task/habit forms, section edit and planning toolbar, goal tags on tasks/habits/section header, sidebar top group + Ctrl+K. 149 server + 37 client tests pass, tsc + build pass; checked in headless Chrome on synthetic data (desktop, 390px, dark). Meetings and the 16 Dec UI pass were committed to main first, as two commits
- 2026-12-16 — Same design pass on the other pages, checked in Chrome (phone + desktop, light/dark): phones get a top band for the menu button + moon so no page title sits under the button (Tasks/Habits/Plannings titles were covered); task cards everywhere lose the side bar (it was also mispositioned) and pink overdue fill, overdue now uses the local date; actions wrap below the title on phones; habit check buttons use the habit-colour ring, day circles have 44px-tall targets, habits grid max 2 columns; grocery add bar no longer overflows the screen; notes body in the app font instead of monospace; section header fits phones; garbled emoji on the section Habits tab removed; keyboard access for book cards and past gratitude entries; moon shown on desktop only on centred pages. tsc, build, 32/32 tests pass; 0 late frames at 4x throttle. Not touched: Calendar (uncommitted meetings work), orange create buttons (white on orange-500 ≈ 2.8:1, needs a decision)
- 2026-12-16 — Today page redesign pass with the Impeccable skill (pbakaus/impeccable, installed globally; its engine binary was not run): no more side stripes or all-pink overdue cards (one red "Overdue since …" line with an icon, no monospace/emoji), quieter Focus buttons, habit colour as a ring on the done button, header lines fade out under the text, header starts below the phone menu button, moon moved beside it on phones, pen-stroke animation when a task is ticked. Checked in Chrome (light/dark, 390 + 1280): contrast 4.83–7.8, 0 late frames idle at 4x throttle; tsc, build, 32/32 tests pass; detector 8 → 0 hits
- 2026-12-16 — DaySky hard horizontal line fixed: the "next" sky layer starts 8% lower and its top edge showed on screen as it faded in; layer now extends 10% above the view. Verified in Chrome: 4-level brightness step at y=53 → none
- 2026-12-16 — Scroll stutter found and fixed with Chrome DevTools MCP: the cause was the Today header's framer-motion line loop (72 SVG paths repainted every frame), not the sky. Lines now drawn once + GPU-only CSS drift. At 4x CPU throttle: idle late frames 34/75 → 0/120, scrolling ~30/80 → 0–4/118. Sky measured cost-free; the earlier will-change "fix" had no effect and was removed
- 2026-12-16 — DaySky scroll stutter (from a screen recording: dropped frames mid-scroll, moon jitter): sky layers promoted with will-change + contain:strict so scrolling no longer repaints the gradients; build passes; fix not yet confirmed in the browser
- 2026-12-16 — DaySky on every view (not just Today) + scroll effect: scrolling moves the sky toward the next time of day and the moon rises/sets (CSS scroll-driven animations, opacity/transform only; off for reduced motion; still sky where unsupported); not committed, not yet seen in the running app
- 2026-12-16 — Today background: new static `DaySky` (time-of-day gradients + paper grain, tonight's moon in its real phase in the evening/night); no animation loop; build + tests pass; not committed, not yet seen in the running app
- 2026-12-16 — Today + Welcome UI treatment (unslop-anything): accessible names and 44px targets, error and quiet empty states, reduced motion app-wide, dot field and photo hero removed (three.js no longer bundled), local dates on Today/Sleep; est. 12 → 17/24; build + 32 client tests pass; not committed, not tried in the running app
- 2026-12-16 — UI review of Welcome + Today with the unslop-anything skill (code only): 12/24; report in `.unslop-anything/visits/2026-12-16-1610-today.md`, no code changed
- 2026-12-16 — Notes ↔ meetings: new `meetings` store and `/api/meetings`, Meetings strip + "Link meeting" dialog in notes, rename/link/new-note in calendar event details (tests added; not committed)
- 2026-11-05 — Planning: "Hide done" filter
- 2026-11-04 — Phases 3A, 3B, 3C
- 2026-10-12 — Phase 1 PWA support
- 2026-05-07 — First commit
