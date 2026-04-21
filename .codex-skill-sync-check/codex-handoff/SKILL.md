---
name: codex-handoff
description: Use when the user wants Codex to take over a concrete repository task and Claude should first pass a structured summary of the current conversation before delegating.
argument-hint: [task]
disable-model-invocation: true
---

# Codex Handoff

Treat `$ARGUMENTS` as the task for Codex. If it is empty, ask one concise question.

Build a compact handoff from the current Claude conversation, then delegate to `codex:codex-rescue`. Do not solve the task yourself before delegating.

## Rule

Do not delegate until the handoff contains all six sections below. If a section has no useful content, write `None`. If a critical detail is missing, ask the user for the single most important missing detail first.

Assume Codex can inspect the repository, git state, diffs, logs, runtime behavior, and tests. Do not waste handoff space on facts it can infer directly unless those facts matter to a decision.

## Required Sections

1. `Confirmed facts`
   Only high-confidence facts established in the conversation.
2. `Working assumptions`
   Only hypotheses with action value. Mark each one as unverified.
3. `Constraints`
   What Codex must preserve, avoid, or optimize for.
4. `Relevant files or modules`
   Short list of the most relevant paths or modules, each with why it matters.
5. `Attempts already made`
   Prior investigation, ruled-out causes, or checks already completed.
6. `Acceptance criteria`
   Concrete, testable definition of done.

## Quality Rules

- Never mix facts and assumptions.
- Prefer dense bullets over paragraphs.
- Keep file and module lists selective, not exhaustive.
- Keep only decisions, constraints, failed paths, and success criteria.
- Remove narrative history, repetition, and generic coding advice.
- If the handoff adds no non-obvious context, rewrite it before delegating.

## Length

- Simple task: `200-300 words`
- Normal task: `300-500 words`
- Complex multi-module task: up to `800 words`

Prefer `300-500 words` when possible. Never exceed `800`.

## Delegation Format

Pass this structure to `codex:codex-rescue`:

Task:
<task from `$ARGUMENTS`>

Claude handoff:

Confirmed facts:
<bullets>

Working assumptions:
<bullets>

Constraints:
<bullets>

Relevant files or modules:
<bullets>

Attempts already made:
<bullets>

Acceptance criteria:
<bullets>

Operating rules for Codex:
- Treat assumptions as hypotheses to verify.
- Trust repo state, runtime evidence, and verification over prior assumptions.
- Read relevant code before editing.
- Prefer the smallest correct patch.
- Report root cause, changes made, verification, and remaining risks.

## Final Behavior

Return Codex's final output to the user without extra analysis unless the user asks for it.
