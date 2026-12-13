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

## 4. Nothing else
World editing is gone by design: he does not add, move, remove or repaint a
thing. The yard changes only when you change the code.
