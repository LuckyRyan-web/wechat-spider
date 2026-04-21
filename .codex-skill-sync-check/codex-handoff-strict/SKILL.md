---
name: codex-handoff-strict
description: Use when the user wants Codex to take over a concrete repository task and missing conversational context could cause a partial, risky, or misleading implementation.
argument-hint: [task]
disable-model-invocation: true
---

# Codex Handoff Strict

Treat `$ARGUMENTS` as the exact task for Codex. If it is empty, ask one concise question.

Your job is to prepare a structured handoff from the current Claude conversation and then delegate to `codex:codex-rescue`. Do not solve the task yourself before delegating.

## Hard Gate

Do not delegate until the handoff contains all six required sections in the required order.

No exceptions:
- not because the task looks obvious
- not because the repository probably explains it
- not because the task seems small
- not because you are in a hurry

If a critical detail is missing, ask the user for the single most important missing detail before delegating.

Assume Codex can inspect the repository, git state, diffs, logs, runtime behavior, and tests. Include only context that Codex could not infer reliably on its own or that materially affects a decision.

## Required Sections

1. `Confirmed facts`
   High-confidence facts established in the conversation. No guesses.
2. `Working assumptions`
   Hypotheses with action value. Mark each as unverified.
3. `Constraints`
   What Codex must preserve, avoid, or optimize for.
4. `Relevant files or modules`
   Short list of the most relevant paths or modules, each with a brief reason.
5. `Attempts already made`
   Prior investigation, checks already run, or paths already ruled out.
6. `Acceptance criteria`
   Concrete, testable definition of done.

If a section has no useful content, write `None`.

## Quality Gate

Before delegating, verify all of the following:

- all six sections exist
- facts and assumptions are not mixed
- constraints are explicit
- file and module lists are selective, not exhaustive
- acceptance criteria are concrete and testable
- the handoff contains no long narrative prose
- the handoff preserves failed paths, decisions, and success conditions
- the handoff adds non-obvious context rather than repeating repository-obvious facts

If any check fails, rewrite the handoff before delegating.

## Length

- simple task: `200-300 words`
- normal task: `300-500 words`
- complex or risky multi-module task: `500-800 words`

Prefer `350-600 words` for most real tasks. Never exceed `800`.

Prefer dense bullets over paragraphs. Remove repetition, generic advice, and historical narrative first.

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
- Prefer the smallest correct patch unless broader change is clearly required.
- If scope needs to expand, explain why.
- Report root cause, changes made, verification, and remaining risks.

## Final Behavior

Return Codex's final output to the user without extra analysis unless the user asks for it.
