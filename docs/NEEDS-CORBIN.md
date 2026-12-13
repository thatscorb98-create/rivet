# Needs Corbin

Things this work cannot do from inside a push, because the token has no
`workflow` scope, or because they are outside the repo.

## 1. The ten minute timer in Supabase (nothing to change, but read this)
The pg_cron job `rivet-tick` still fires every 10 minutes. It is no longer the
clock he lives on: one tick run now runs many blocks back to back for up to 50
minutes and dispatches the next run itself. A timer dispatch that arrives while a
worker holds him exits at once, so the timer is only a safety net now. If you
want to save runner minutes, set `rivet-tick` to every 30 minutes; if you want
it exactly as before, leave it.

## 2. A real phone
With a finger, open the chat sheet, type one line, send it, and watch the strip.
The message should become his next act in seconds. That is the one thing a
cloud browser cannot prove for you.

## 3. His first live question
When he asks, you should see one sentence ending in a question mark in the chat,
marked "waiting on you". Answer it there. If the note ever reads like a
paragraph or has no question mark, that is a bug: tell me.

## 4. The runner queue is the last wait left (19:50 UTC)
A GitHub runner can sit in the queue for two to five minutes even when a run is
"started". The block itself is fast; the wait is the machine being handed to us.
If the page says "the worker last ran 6 min ago" while an issue titled `tick` was
just opened, that is the queue, not the mind. Nothing in the repo can shorten it;
only a paid runner or a machine of your own can.

## 5. His own question has not appeared yet
In the live run at 19:36 to 19:43 he spent every block on "writing one question
for the person" and no question reached the chat: the model kept returning a
line the rule refused and the retry did too, so the ask was left for the next
block, as designed. The rule is working; the model is not giving him a plain
question yet. Watch the chat: when one sentence ending in a question mark shows
up, that is the fix holding. If it never comes, the rule needs one more retry.

## 6. A message you send stays in the sheet, not on the page
After you send a line in the chat, the sheet says "on its way to him". If you
reload the page before a worker reads it, the line is gone from the page (it is
safe in the table, and he will read it). Showing your pending line until he
answers it is the next small page change.

## 7. Nothing else
World editing is gone by design: he does not add, move, remove or repaint a
thing. The yard changes only when you change the code.
