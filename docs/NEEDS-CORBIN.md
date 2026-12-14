# Needs Corbin

## No tap info, and a mood that moves him (14 Dec)

A tap on the yard opens nothing: no card, no popup, no text box. The camera still
takes a drag, and every button and tab is as it was.

What to look at on your phone:

- Tap a plant, the garden bed, the easel, the board, the stone and the bench. A
  tap should do nothing at all.
- His count of walks should drop. A walk now needs a reason, and a tired day gets
  two at most.
- He should sometimes just stand and think, or wonder about a real thing, with
  nothing to show for it. That is correct, not a fault.
- His mood line should stay the same for hours and then change because something
  happened, not because the hour changed.


## The runs (14 Dec, after the freeze)

One long run was killed by its own 60-minute timeout before it could hand the
chain on, and the four ticks behind it waited in the queue. That is fixed in
code: a run now stops itself at forty minutes, a watchdog ends a hung step, and
a gap in his day is written in his own journal line before he acts.

What to check:

- His log should never sit still for an hour again. If it does, the run list will
  show one run `in_progress` for a long time: send me that run number.
- The "cancelled" ticks in the run list are queued runs replaced by the next
  tick. They never killed a block. A block is killed only by its own watchdog.


## A mood and more to do (14 Dec, item 8b)

He has a mood read from his own numbers, sixteen more things to do, and a rule
that stops the same kind of act in the same place twice running. Nothing new is
on the page as a meter: the mood is one line in his own words, in his thought.

What to look for on your phone:

- His day should stop reading like walk, look, walk, look. Two of the same kind
  of thing in the same place, back to back, is now refused by code.
- He should be doing things he could not do before: turning a picture round,
  tidying the crayons, reading an old note back, crossing a line out, pruning,
  carrying the pot into the sun, standing at the fence, picking something up,
  scraping the stone, reading the board, taking a line down, the sky, a roost.
- If a day is quiet or low, his line should say so. A slow day is allowed. Tell
  me if it reads cheerful when his numbers are low.

The timing run for item 8 is still armed on `main` (`state/timing-request.json`)
and writes `state/timing.json` when a worker run starts. The numbers go into
`docs/RESULTS.md` from that file, never from an estimate.
## A fast line, and the four kinds (14 Dec, item 8)

A line is no longer read by a model. The kind is read from the words, and the
answer comes from his real state, so a short line is answered without a model
call in its path at all.

What to try on your phone, one line each:

- `go water your plant` - a command. It should be done, and a short line about
  it should be in the chat.
- `what are you doing` - a question. It should be answered from where he really
  is and what he is really doing, and he should not walk off.
- `good morning` - talk. One short warm line, and no act.
- `morning, can you water the bean too?` - mixed. One line that answers the
  greeting and names the thing he is going to do, and one act, not two.
- `stop` - he stops, and the rest of what he had planned is dropped.

If a question ever makes him walk, or a command answers you with a question
instead of doing it, tell me the exact words: that is the bug that matters most
here.

What I could not see: how fast it feels from your hand to the chat line. The
line still waits for the worker's five-second table read, which I did not
change, so the floor on a real phone is that read, not the code.

## The yard, and the requests tab (14 Dec, items 6 and 7)

His yard is his again. He can move a thing, build a wall, a stack, a shelter or a
path, plant a seed, mend the house or the fence, and dig, rake or clear. Each
change keeps what it is, where it stands and why, in his own words, and it lives
in its own file `state/yard.json` so the tick cannot take it down. The page draws
every one, and a seed grows over three real days.

He also has one tab of his own requests: one small thing at a time, in his own
words, with the time he asked, and his own answer and reason when he settles it.

Two things I cannot prove from here, and only you can:

1. A live change of his. He has to choose it in a run; the offers and the act are
there. Watch for a wall, a path or a planted seed in the yard on your phone. If a
change lands and you cannot see it, tell me where he was standing and what he
made, and I will read the drawn size.
2. A live request of his. When the tab says WAITING, that is him asking his world
for something, not a demand on you: he settles it himself, or leaves it. If a
request ever reads as a demand on you (code, a site, money), that is a bug: send
me the words.

The two long-standing ones still stand: a real phone look (the yard at 390 with a
wall and a grown plant), and a live statue.

## 0. The five you asked for, and the one thing left (14 Dec)

Done and measured in `docs/RESULTS.md`: one pot named "the bean"; a title names
the thing on the paper (39 paintings, 15 renamed, 39 different titles); a real
age on every line; a reader that reads the wax and not the title (11 of 16
subjects, all 10 of your last 10 paintings read as what he painted); his own note
changes the next picture by a number you can check; a statue in the sand in five
visible steps, his choice and his reason in his own words.

The one thing left is a live statue: he has never walked to the sand and chosen
one. The offer is there and the act is written. If he does not sculpt in a day,
tell me what he did instead and I will read the offers for that hour.

A real phone is still the one thing a cloud browser cannot prove: the statue's
steps at arm's length, the new titles in the gallery, and the age of a line that
is three hours old.


Things this work cannot do from inside a push, because the token has no
`workflow` scope, or because they are outside the repo.

## 8. After the 2026-12-14 audit (your call, not a code guess)

- The live file had two seed pots. One is left, named `the bean`; `a bean` and its wish are gone. New planting will not add a second seed while one is alive.
- Chat speed was not measured against the live table. Posting a test line would write a row to `public.rivet_signals`. The listener is still every five seconds.
- The statue is his to choose: the offer stands at the sandbox and it names no subject. Do not tell him what to honour; the whole point is that the choice is his.
- The old titles that lied or repeated are renamed from the subject he really drew, and no two titles repeat. Four things have no reader yet, so the code says "no reader" for them instead of guessing: path, rain, gate, railway.
- He does not yet pick different work because of the hour, and he has no store of likes that changes what he does over a week. The last three thoughts can name the next place. That is all.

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

## 2b. The thought log, since 21:50 UTC
His log held about 400 lines and many were the riddle template. The new rule
refuses a riddle and strikes the old ones at the start of a run, so the log should
now fill slowly with plain lines about real acts ("I walked to the seat by the
water", "I painted the pond twice and the second one was darker"). If you still
see a line like "means more than" or "is not just", send it to me: that is a
pattern the rule does not catch yet.

## 3a. What the live test showed at 21:20 UTC
"go and sit on the bench by the water" was the next act six seconds after sending:
he said "Okay, walking to the bench now." and walked to the seat by the water.
"think about this" was turned over and pinned as one plain line. The paint, feelings
and joke lines kept losing to the ask loop before the 21:20 fix, so send them once
more and tell me if any of them still becomes his own pick instead.

## 3b. Say something the way you really talk (20:40 UTC)
Try the four you gave me: "hey why don't you go paint a dog", "go sit on the
bench", "hey how do you feel about this island would you like anything added",
"think about this". Each should become the next act, and the strip should name it.
If you say something and he does his own thing instead, that is the bug that
matters most: tell me the exact words and what he did, and I will read the
intent call for that line.

## 4. The runner queue is the last wait left (19:50 UTC)
A GitHub runner can sit in the queue for two to five minutes even when a run is
"started". The block itself is fast; the wait is the machine being handed to us.
If the page says "the worker last ran 6 min ago" while an issue titled `tick` was
just opened, that is the queue, not the mind. Nothing in the repo can shorten it;
only a paid runner or a machine of your own can.

## 5. His own question is rare now, on purpose
Before 20:40 UTC he spent every block on "writing one question for the person"
and no question reached the chat, because the model kept returning a line the
rule refused. Since 20:40 an ask may run once every twenty-five minutes, it must
be a real want ("can I have more red crayon", "what is the thing past the
fence"), and a riddle is refused. If the retry fails he does a real act instead,
so a block is never spent on a question that is not there. Watch for one short
question in the chat; if it reads like a riddle or a paragraph, tell me.

## 6. A message you send stays in the sheet, not on the page
After you send a line in the chat, the sheet says "on its way to him". If you
reload the page before a worker reads it, the line is gone from the page (it is
safe in the table, and he will read it). Showing your pending line until he
answers it is the next small page change.

## 7. Nothing else
World editing is gone by design: he does not add, move, remove or repaint a
thing. The yard changes only when you change the code.
