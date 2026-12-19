# Spoken English Practice Ground — content folder

Content for the Easy & Smart Spoken English conversation simulator.

```
practice-ground/spoken-english/
  audio/      q1.mp3, a1.mp3, q2.mp3, a2.mp3 …   (question + sample answer)
  lessons/    unit-01-lesson-01.json …           (one file per lesson)
```

## Audio naming

`qN.mp3` is the question the student hears, `aN.mp3` is the sample answer for the
same exchange. `q3` always pairs with `a3`. The JSON references the files, so a
missing file is caught by the validator, not by a broken player.

## Adding a new lesson

1. Drop `q1.mp3`, `a1.mp3`, `q2.mp3`, `a2.mp3` … into `audio/`.
2. Copy `lessons/unit-01-lesson-01.json`, rename it (`unit-0X-lesson-0Y.json`) and
   fill in the turns.
3. Run the validator (added with the simulator): it checks that every turn has an
   id, text and audio file, that ids pair up `qN`/`aN`, and that no audio is
   referenced twice.

## Turn types

| type | who speaks | what happens |
|---|---|---|
| `prompt` | the app | text is shown, audio plays, student listens |
| `reply` | the student | "Now your turn to reply" — student speaks, then the sample answer audio plays back for comparison |

`keywords` on a `reply` turn are optional hints used by the feedback step to check
that the student actually answered the question.
