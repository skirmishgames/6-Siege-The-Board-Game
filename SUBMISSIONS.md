# Fan mission submissions

How players send in missions from the designer, how to filter the emails, and how a mission goes onto the site.

## What players send

The Submit page (`#/submit`) opens the player's email app with this message already filled in. Players whose email app does not open can copy the same text and send it by hand.

```
To: skirmishgames.app@gmail.com
Subject: 6Siege fan mission submission: <mission title>

Filter key: 6siege-fan-mission-submission

Hi Ivan,

I would like to submit my mission for the Fan missions page on 6siege.skirmishgames.app.

Mission title: <title>
Map: <map>
Mode: <Bomb, Hostage, Control or Custom>
Squads and rounds: 5 against 5, 5 rounds
Credit me as: <name>
BGG or Discord name: <optional>
Times played so far: <number>

Mission link (opens the whole mission on the site):
https://6siege.skirmishgames.app/#/shared/<code>

Briefing:
<briefing>

What should playtesters watch for:
<text>

Anything else:
<text>

I designed this mission myself and I am happy for it to be published on 6siege.skirmishgames.app with credit.

If the link above is cut off, the mission file (<title>.6siege.json) is attached.
```

Players who try a published mission use "Send playtest feedback", which sends:

```
Subject: 6Siege fan mission playtest: <mission title> v<version>

Filter key: 6siege-fan-mission-playtest

Mission: <title> v<version> (id <id>)
Map and mode: <map>, <mode>

Squad size played:
Attacker squad:
Defender squad:
Rounds played:
Winner and how:
Playing time:
Was the setup clear? What was missing:
Balance (favoured attackers, favoured defenders or even):

Anything else:
```

## Fixed keywords for filtering

These words never change, so mail filters keep working. They live in `js/fanmissions.js` (`SUBJECT_SUBMIT`, `SUBJECT_PLAYTEST`, `KEY_SUBMIT`, `KEY_PLAYTEST`).

| Email | Subject starts with | Body line |
|---|---|---|
| Submission | `6Siege fan mission submission:` | `Filter key: 6siege-fan-mission-submission` |
| Playtest feedback | `6Siege fan mission playtest:` | `Filter key: 6siege-fan-mission-playtest` |

Gmail filters (Settings, Filters and blocked addresses, Create a new filter, paste into "Has the words"):

- Submissions: `subject:"6Siege fan mission submission"`, then apply the label `6Siege/Submissions`.
- Playtests: `subject:"6Siege fan mission playtest"`, then apply the label `6Siege/Playtests`.
- Both, if a player edits the subject: `"6siege-fan-mission"`.

## Publishing a mission

1. Open the mission link from the email. It shows the whole mission, including the board, without saving anything.
2. If it needs changes, reply to the player, or save it to your missions, edit it and copy a new link.
3. Add it to the site: `node tools/add-fan-mission.js "<mission link>" --credit "Name" --test "Question for playtesters" --test "Another question" --note "Design note"`. Use the player's "What should playtesters watch for" answer for the `--test` questions. Use `--id` to choose the address (`#/fan/<id>`). To update a mission, run it again with the same `--id`, a new `--version` and a `--change "1.1: what changed"` line; its playtest log is kept.
4. New missions show "Needs playtest" with the "What to test" list, which also goes into the feedback email. When a playtest report comes in, add it to the mission's `playtests` list in `js/data/fanmissions.js` as `{ "date": "2026-12-01", "version": "1.0", "players": "...", "result": "...", "notes": "..." }`. After 3 logged playtests it shows "Playtested" automatically.
5. Stamp, test and push as usual.
