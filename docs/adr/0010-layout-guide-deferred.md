# 0010. Layout guide (deferred)

Status: Deferred
Date: 2026-11-25
Updated: 2026-11-29

## Context
Readers can get lost in procedural zones. A first version opened the zone's section of Mobalytics' layout article in a sandboxed iframe.

## Decision
The feature was removed on 2026-11-25 and is not to be rebuilt without a spec. The spec has to decide whether to embed or link, where layouts come from, how anchors stay stable, and how they are licensed and credited.

What the first version showed:
- Mobalytics allowed embedding (`frame-ancestors *`), but some preview hosts refuse other-site iframes, so testing needs a real host.
- Its section anchors (`node-portal-NNNN`) looked auto-generated and may change with any edit.
- It refuses automated fetches (403), so its content cannot be read by script.

## Consequences
- There is no third-party embed. Layout hints are limited to text cues and notes, paraphrased from the sources in [Sources and licensing](../sources-and-licensing.md).
