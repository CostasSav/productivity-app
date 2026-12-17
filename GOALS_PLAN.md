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
2. **Bringing goals back:**
   - Goals strip at the top of Today: collapsible, cannot be hidden, "Set your first goal" when empty;
   - last-activity signal, amber after 14 days and red after 30 (one global setting);
   - weekly activity bars on the overview and goal page;
   - "Set your <year> goals" card on Today from Dec 20 to Jan 15.
3. **Weekly review and goal journal.** From Sunday (day configurable), until done or skipped, each active goal gets:
   - On track / Slipping / Stuck, shown as a trend on the goal page;
   - "What moved?", pre-filled with the week's activity count;
   - an optional next step, which creates a linked task;
   - pause or drop actions;
   - Achieved / Extend / Drop for goals past their target date.
4. **Scriptable widget.** `MyWorkspaceGoals`, read-only, through a new `GET /api/widgets/goals` with the existing read token:
   - medium size shows 3 goals, large shows 5, most neglected first;
   - small shows "N goals need attention".

## Later: AI Coach

Not part of v1. The goal fields above are kept in text a Coach can read and write.

- **What it would do:** set goals through a conversation that is realistic and relevant, using a "coach context" profile about you.
- **Billing:** the owner's decision is that it runs on the Claude subscription. The existing AI features use `ANTHROPIC_API_KEY` (`server/src/ai/client.ts`), so the Coach needs a different setup.
