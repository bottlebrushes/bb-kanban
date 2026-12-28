Drag the sidebar past its usual maximum and your threads become a Kanban board. Drag it back and they are a list again. Link a project to a Linear team and the board's columns are that team's workflow states, synced both ways.

## What you get

- A board of every thread and card, with search, filters by assignee, column and Linear project, blockers, sub-items and duplicates.
- Two-way Linear sync: moves, new cards, titles, priorities, assignees and relations go to Linear, and Linear changes arrive within about 20 seconds.
- The Linear card a thread works on in that thread's header.
- A glyph on each card that says whether its idle thread needs you, waits on something else, or has stalled.
- A list with manual or automatic order, and Pinned, Active, Snoozed, Parked and Settled shelves.

## For agents

Agents keep their own cards current with the `board_*` tools or `bb sidebar board`: claim a card, move it, block it on another, or file sub-items. Each project can add its own workflow text. A card can't move to a Done column while a sub-item is still open.

## Requirements

- bb 0.49.0 or later.
- For Linear sync, a Linear account and a personal API key, stored as a secret in bb. Projects without Linear use local columns and need no account.
- BB Kanban is a fork of BB Sidebar and replaces it. Disable BB Sidebar first, because both add the `bb sidebar` command.
