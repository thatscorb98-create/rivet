# Rivet roadmap (from Corbin's Google Doc)

RIVET — PINO-STYLE AUTONOMOUS MIND INTEGRATION

Full architecture upgrade — preserve existing work

Repository: https://github.com/thatscorb98-create/rivet

Reference implementation: https://github.com/frommybrain/pino-agent-loop

Your task is to deeply inspect both repositories and upgrade Rivet's existing architecture to behave more like Pino: continuously observant, independently decision-making, responsive to its environment, and capable of developing an ongoing life.

This is NOT a rewrite.

Preserve Rivet's existing identity, 3D island, house, robot, animations, artwork generation, journal, memories, requests, personality, model routing, and GitHub deployment architecture.

Fix the actual causes of inactivity rather than hiding them with faster UI animations.

PART 1 — AUDIT BEFORE CODING

Read the complete contents of these Rivet files:

- scripts/tick.ts
- scripts/mind/manifest.ts
- scripts/mind/brief.ts
- scripts/mind/model.ts
- scripts/mind/step.ts
- scripts/mind/apply.ts
- scripts/mind/judge.ts
- scripts/mind/soul.ts
- shared/types.ts
- state/creature.json
- src/enclosure.ts
- src/main.ts
- src/robot.ts
- src/paths.ts
- .github/workflows/tick.yml
- .github/workflows/talk.yml

Also inspect the remaining files and any dependencies that affect these systems.

Read Pino's:

- groq.mjs
- prompt.mjs
- town.mjs
- 04-the-loop.mjs
- agent-brief.md

Produce an internal architecture map before changing code.

Identify:

1. What is already implemented.
2. What is currently unused.
3. What is duplicated.
4. Why the world clock stops advancing.
5. Why Rivet gets so few independent decisions.
6. Whether the Supabase timer is actually triggering workflows.
7. Whether model requests are being delayed by unnecessary sequential work.
8. Whether state updates or GitHub concurrency cause missed cycles.

Do not assume README documentation accurately describes the current implementation.

PART 2 — IMPLEMENT PINO'S WORLD PROTOCOL

Pino's architecture has four important components:

WORLD MANIFEST
OBSERVATION
MODEL DECISION
ACTION RESULT

Bring this architecture into Rivet.

A. World manifest

Use and extend the existing scripts/mind/manifest.ts.

The world must describe:

- Every place Rivet can visit.
- Every activity available.
- Every tool he can use.
- Every thing he can inspect.
- Every creative capability.
- Every possible interaction.
- Parameters required for each action.
- Conditions that make actions available.
- Conditions that prevent actions.

The world, not the language model, determines what actions are actually possible.

Create a dynamically generated available_actions list.

If a location is inaccessible, a resource is unavailable, or an activity is on cooldown, remove it from the available list.

Include a cannot list for diagnostics, but never offer unavailable actions as choices to the model.

Do not send internal database IDs or implementation keys into his natural-language thoughts. Translate them into readable names.

B. Observation

Before EVERY decision, generate a fresh observation.

Include:

- Current world time.
- Current location.
- Weather and lighting.
- What he is doing.
- What happened during his previous action.
- What he noticed.
- What he discovered.
- Current needs and feelings.
- Energy and available resources.
- Recent memories.
- Current ongoing project.
- Previous failures.
- Available actions.
- Things he cannot currently do.
- Owner interactions and messages.

Convert this information into meaningful natural language for the model.

Do not send only a compressed summary of his existence.

The observation should allow him to understand the actual situation he is in.

PART 3 — REPLACE THE SINGLE-DECISION BLOCK WITH A COGNITIVE LOOP

This is the most important change.

Currently, tick.ts requests one rich response containing a whole five-minute sequence.

That is not sufficient.

Implement:

OBSERVE
↓
RECALL
↓
THINK
↓
DECIDE
↓
VALIDATE
↓
ACT
↓
WORLD RESPONSE
↓
UPDATE MEMORY
↓
OBSERVE AGAIN

Repeat continuously.

The next decision must be influenced by the actual result of the previous action.

A decision must never be treated as an executed action until the world confirms it.

Decision frequency

Rivet should get multiple independent thoughts and decisions during what is currently one five-minute block.

Target approximately one new cognitive decision every 20–60 seconds of simulated world time, with faster decisions when an action completes early or something important happens.

Do not sleep for five minutes between decisions.

Do not make the model generate an entire five-minute life and then blindly animate it.

Each decision should determine what he does next.

Keep a five-minute overarching activity or project if useful, but allow him to reconsider, change direction, investigate something, or become interested in something else during it.

Use short, efficient model calls for everyday decisions.

Use event-driven wakeups when an action completes.

Prevent concurrent workers from making conflicting decisions.

Persist checkpoints so a restart does not erase his current activity.

PART 4 — MODEL REQUEST ARCHITECTURE

Preserve scripts/mind/model.ts and the existing model lineup.

Existing assignments:

- Lightning: everyday decisions.
- Laguna: first fallback.
- Nano backup: second fallback.
- Ultra: deep reflection and strategic thinking.
- GLM: expressive prose and dialogue.
- Vision model: picture analysis.

Do not replace the provider or change model assignments without demonstrating why it is necessary.

Keep Lightning's thinking switch disabled as currently implemented.

For each cognitive decision, send:

SYSTEM:
Rivet's identity, personality, current world capabilities, available actions, behavioral rules and decision format.

USER:
A fresh natural-language observation, relevant memories, last action result, current needs, current interests and current situation.

Require structured JSON.

Use a decision format similar to:

{
"consider": "What is occupying his attention.",
"notice": "What he observes in the environment.",
"interest": "What he wants to investigate.",
"action": {
"name": "available_action",
"params": {}
},
"because": "Why he chose this.",
"narration": "What he says about what he is doing.",
"next_intention": "What he might want to explore afterward."
}

Validate all fields and action parameters before execution.

Do not execute malformed responses.

Retry invalid responses once, then safely recover without inventing success.

Log the model, response time, tokens, request, response, and validation result.

Redact credentials.

PART 5 — THE WORLD MUST ANSWER

Implement Pino's ACTION_RESULT concept.

Every action must return:

{
"success": true,
"action": "action_name",
"message": "What actually happened.",
"changes": {},
"observations": [],
"timestamp": "ISO timestamp"
}

The world must actually update when actions happen.

Examples:

If Rivet walks to the tide pool:

- Change his position.
- Update the activity.
- Record what he saw.
- Add a memory if something interesting happened.

If he paints:

- Save the painting.
- Update the gallery.
- Record the subject.
- Allow the painting to be examined.
- Give him something real to reflect on.

If he investigates something:

- Give him an actual observation or discovery.
- Add that discovery to his world state.
- Allow it to influence future decisions.

If an action fails:

- Return the failure and reason.
- Add it to his recent history.
- Prevent immediate repetition.

The world must never tell Rivet he successfully completed something that was not actually applied.

PART 6 — MAKE RIVET'S OUTPUTS MORE EXPRESSIVE

This is a major priority.

I want Rivet's outputs to feel like the thoughts and observations of an individual living in a world, not generic AI status messages.

Currently, brief.ts explicitly requests plain, dry, short sentences.

Rework this.

Separate machine-readable actions from human-readable narration.

Give him room to express:

- What he notices.
- What catches his attention.
- What he finds interesting.
- What he is trying to understand.
- What he remembers.
- What surprised him.
- What he enjoyed or disliked.
- What he thinks about what he just accomplished.
- What he wants to do next.

Use expressive, varied, natural first-person language.

Do not force every response to be poetic.

Allow different levels of output:

- A short spontaneous remark.
- A detailed observation.
- A longer reflection.
- A discovery report.
- A personal journal entry.
- A message directly addressed to his owner.

The language must emerge from the actual observation and events.

Never manufacture discoveries, emotions, accomplishments or experiences.

Avoid repetitive sentence structures and repeated catchphrases.

His spoken line, internal thought, journal entry and bulletin post must not all repeat the same sentence.

Allow his personality and writing style to evolve through genuine accumulated experiences.

GLM should handle expressive prose when appropriate, without requiring an expensive prose request after every trivial action.

PART 7 — FIX THE CLOCK

The world clock must never appear frozen between model decisions.

Inspect:

- state.hour
- state.localDate
- state.lastTick
- plan.startedAt
- plan.endsAt
- localHour()
- localDateKey()
- the browser countdown and clock-rendering functions.

Separate three different clocks:

1. Real-world clock.
2. Rivet's simulated world clock.
3. Current action/block countdown.

The displayed world clock must advance continuously using elapsed time from the last persisted timestamp and the existing timezone rules.

Update the visual clock independently of model requests.

Update the action countdown every second.

Handle midnight and day rollover correctly.

Do not repeatedly mutate persistent state on every animation frame.

Persist authoritative time at meaningful checkpoints.

Check for stale timestamps, invalid dates, negative elapsed time, timezone mismatches and browser suspension.

The 3D animation loop must remain independent of the cognitive loop.

PART 8 — MAKE HIM ACTUALLY ACTIVE

Investigate the existing GitHub Actions and Supabase scheduling integration.

The current tick workflow relies on an external Supabase pg_cron/pg_net trigger.

Verify:

- Whether the timer exists.
- Whether it is enabled.
- Whether its requests succeed.
- Whether GitHub receives workflow dispatches.
- Whether jobs queue behind one another.
- Whether jobs fail or time out.
- Whether the state commit succeeds.
- Whether the browser is displaying stale state.

Do not assume a workflow file containing a trigger means that trigger is operational.

Keep the current no-server, no-database application architecture unless a change is genuinely necessary.

Make each worker invocation perform multiple cognitive cycles rather than one decision and exit.

Checkpoint state during the worker run.

Use a bounded execution window compatible with GitHub Actions timeouts.

Avoid duplicate ticks, overlapping decisions and lost commits.

If the external scheduler fails, expose the actual failure visibly.

Do not silently claim that Rivet is alive when no worker is running.

PART 9 — MEMORY AND PERSONAL DEVELOPMENT

Preserve the existing soul, memory, journal, interests, drives and evaluator systems.

Integrate Pino's feedback mechanism into them.

After every action:

- Record what happened.
- Record whether it succeeded.
- Record what changed.
- Record what he learned.
- Update relevant interests.
- Update ongoing intentions.

Add protection against repetitive behavior.

Track repeated actions, repeated subjects, repeated plans and failed attempts.

Do not let Rivet paint the same painting repeatedly with slightly different titles.

Do not let him become trapped in one task indefinitely.

Give him the ability to abandon an uninteresting activity and pursue a new one.

Keep his personality consistent while allowing it to develop.

Ultra should be used periodically for deeper reflection, not every ordinary action.

PART 10 — LIVE COGNITIVE OBSERVABILITY

Upgrade the existing interface so I can see what Rivet is doing mentally and physically.

Add a live activity stream showing:

1. Observation received.
2. Relevant memory retrieved.
3. What caught his attention.
4. Model selected.
5. Request sent.
6. Response received.
7. Decision made.
8. Action executed.
9. World response.
10. What he learned.
11. His next intention.

Show timestamps.

Show whether the event is a real observation, a model-generated thought, or a completed world action.

Allow inspection of the actual model request and response with credentials redacted.

Do not just display fabricated typing animations or pretend reasoning.

Make the output reflect actual system events.

Keep the existing 3D world and mobile interface intact.

PART 11 — TESTING

Create tests demonstrating:

1. The clock advances without a model request.
2. The clock survives midnight.
3. Multiple decisions happen within one five-minute period.
4. An action changes the world.
5. The next observation reflects that change.
6. A failed action is remembered.
7. An unavailable action cannot be executed.
8. Repetitive behavior is detected.
9. Memory survives worker restarts.
10. A task can be interrupted and reconsidered.
11. A model timeout does not freeze the entire system.
12. Multiple workers cannot overwrite each other's decisions.
13. The existing paintings, pages, journal, requests and gallery still work.
14. GitHub Actions commits the updated state successfully.

Use the existing fake-model endpoint for repeatable local testing.

Run npm run typecheck and npm run build.

Test actual workflow behavior wherever credentials and integrations permit.

PART 12 — IMPLEMENTATION DISCIPLINE

Do not rewrite the 3D environment.

Do not remove the existing personality or soul system.

Do not remove the existing model router.

Do not replace the existing painting and artwork generation systems.

Do not delete existing memories or state.

Do not introduce an unnecessary database or paid service.

Do not create a second competing clock.

Do not create two competing autonomous loops.

Integrate the new cognitive architecture into the existing application.

Make a backup of the current state before any state migration.

Use small, testable changes.

At completion, provide:

- Files changed.
- Existing functionality preserved.
- Bugs identified.
- Bugs fixed.
- Actual new cognitive cycle frequency.
- Clock verification results.
- Model routing verification.
- Test results.
- Any external Supabase configuration still requiring manual intervention.

FINAL DEFINITION OF DONE

Rivet must no longer feel like a robot who receives one assignment every five minutes.

He should continuously experience his world through observations, make independent decisions, perform actions, receive consequences, remember what happened, and decide what to do next.

His body, clock, world, memories and thoughts must remain synchronized.

He should be able to surprise me with what he notices, what he decides to investigate, what he creates and what he chooses to say.

Build the actual working system. Do not deliver a mockup, simulated cognitive feed, or a new prompt that leaves the existing execution architecture unchanged.
