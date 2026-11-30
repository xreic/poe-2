# 0013. Step writing style

Status: Accepted
Date: 2026-11-28
Updated: 2026-11-29

## Context
Acts 1 and 2 were first written as full sentences. They were slow to read next to the game.

## Decision
- Steps are terse and action-first, with no trailing full stop. Each kind of job has a fixed verb.
- Actions that belong together are chained in one step with ` ➔ `.
- Named things use the in-game name and are marked up. Unnamed loot is lowercase.
- Permanent rewards are inline in the step, and choices go in notes.
- A repeat visit to a town is a step, not a new zone.

The full rules are in the [content guide](../content-guide.md#writing-style).

## Consequences
- Steps scan quickly, and the `➔` shows a sequence without extra bullets.
- The validator checks structure only, so style is checked in review. Older steps that do not follow it remain valid.
- The spelling of general words (such as "towards" and "toward") is not settled.
