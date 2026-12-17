# Goals — design and plan

Agreed on 2026-12-17. Goals are long-term objectives ("Become good at robotics") that are easy to set in January and forget by March.

The feature has two jobs:

- **Give goals a home:** one place where long-term goals live, each with why it matters.
- **Show progress:** keep each goal visible as daily life gets busy, and show progress as evidence of what you did.

Linking work to goals supports those two jobs.

## The model

**Goal fields**

| Field | Notes |
|---|---|
| title | |
| why | Why it matters. Asked at creation, not required. |
| description | What "good" looks like. |
| targetDate | Optional. |
| year | Defaults to the target date's year, else the current year. |
| status | `active` / `paused` / `achieved` / `dropped`. |
| color | |
| icon | |
| order | |
| milestones | Each has a title, an optional target date and `completedAt`, set when ticked. Array order is display order. |

**Goals have one level.** There are no sub-goals. Milestones do the breaking down.

**Soft limit.** The app warns above 5 active goals but never blocks.

**Links.** Sections (`goal_id`), tasks (`goal_id`), habits (`goalId`) and plannings (`goalId`) each point to **at most one** goal. A task with no goal of its own counts for its section's goal; this is resolved on the client in `utils/goals.ts`.

**Deleting a goal** unlinks its items and never deletes them. Achieved and dropped goals go to an Archive grouped by year, can be reopened, and stop showing tags.

**Activity**, used from Phase 2, counts these:

- a linked task marked done (tasks now store `completed_at`);
- a linked habit logged;
- a milestone ticked.

Reviews and edits are not activity.

**Progress has no automatic percentage.** It is shown as milestones done plus activity over time.

## Phases

1. **Core** — done on `feature/goals`, 2026-12-17:
   - goal store and `/api/goals`;
   - Goals page with archive;
   - goal detail page: why, milestones, linked items, "+ Task", "Link existing…";
   - goal pickers in the task form, habit form, section edit and planning toolbar;
   - goal tags on tasks, habits and the section header;
   - Goals in the sidebar's top group and in Ctrl+K;
   - task `completed_at`.
2. **Bringing goals back** — done on `feature/goals`, 2026-12-17:
   - Goals strip at the top of Today: collapsible (remembered on the device), cannot be hidden, "Set your first goal" when empty. Each row shows the next open milestone and the last activity;
   - last-activity signal through `GET /api/goals/activity`: amber "Quiet" after 14 days and red "Neglected" after 30, always with an icon and a label. The thresholds are one global setting (`GET`/`PUT /api/goals/settings`, in Settings → Goals). Only active goals are flagged, and the count starts from when the goal was set or resumed;
   - weekly activity bars: 12 weeks on the overview cards, 52 on the goal page with a tooltip per week (mouse or arrow keys) and a screen-reader table;
   - "Set your <year> goals" card on Today from Dec 20 to Jan 15. It opens the new-goal form preset to that year, counts the goals already set for it, and can be dismissed once per year.
3. **Weekly review and goal journal** — done on `feature/goals`, 2026-12-17. A card on Today from the review day (Sunday by default, set in Settings → Goals) until the review is finished or skipped. A missed week is not stacked up: the next review day replaces it. The review goes one active goal per step and shows its why and its last 7 days. For each goal:
   - On track / Slipping / Stuck (required), shown as a trend on the goal page;
   - "What moved?", pre-filled with the last 7 days' activity;
   - an optional next step, which becomes a to-do task linked to the goal;
   - pause or drop;
   - Achieved / Extend the date / Drop / Decide later, for goals past their target date.

   Everything is saved at once (`POST /api/goals/review`, or `/review/skip`), and nothing changes if any answer is invalid. Each finished review is stored with each goal's activity that week (`GET /api/goals/reviews`). The goal page shows these answers as "Weekly check-ins": a trend of the last 12, then the journal, newest first. Writing a review is not activity.
4. **Scriptable widget** — done on `feature/goals`, 2026-12-17. `scriptable/MyWorkspaceGoals.js`, read-only, through `GET /api/widgets/goals` with the existing read token (no new credential):
   - small: "N need attention" (red/amber, or "All moving ✓"), number of active goals, "Weekly review due";
   - medium: the 3 most neglected goals with status in words ("⚠ Neglected 98d", "◷ Quiet 20d", "Active 2d ago"), review-due flag in the header;
   - large: 5 goals, each with its next milestone.

   The endpoint never sends a goal's why, description or review answers. Contract in `WIDGET_API_SETUP.md`, install steps in `scriptable/SCRIPTABLE_SETUP.md`.

## Later: AI Coach

Not part of v1. The goal fields above are kept in text a Coach can read and write.

- **What it would do:** set goals through a conversation that is realistic and relevant, using a "coach context" profile about you.
- **Billing:** the owner's decision is that it runs on the Claude subscription. The existing AI features use `ANTHROPIC_API_KEY` (`server/src/ai/client.ts`), so the Coach needs a different setup.
