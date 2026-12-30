# Dialogue priority

The names in this file are the ones to use when changing rank. "Raise ground" means that rule should be checked sooner. "Lower banter" means it should be checked later.

The game reads the order from `IDLE_PRIORITY` in `dialogue.js`. This list matches that array. Join and left sit above the array, in `roomComment`.

On an arrival the game says the first rule that has something to say. It does not save the losers for later.

## Arrival

1. **join** — someone just started following. Their accept line, or a greeting if they have no lure line. Several people can speak if several joined at once.
2. **left** — the first person who stayed behind still has a line about the thing they follow.

If join or left spoke, the rest of this list waits for another arrival.

3. **pending** — a follow-acceptance that was still waiting.
4. **greet** — the first meeting with someone in the room who is not with you. Once per person per maze. The first time you ever meet them, they use their `first` line. After that, a new maze uses their `greet` lines.
5. **seen** — you are alone, and an item is lying here. Narration. Once per item per room.
6. **ground** — someone with you, or the person who wants it, comments on an item lying here. Once per item per room.
7. **cant** — a shut door you have not been through, and someone names who can open it. Once per person per door.
8. **near** — a shut door you have not been through, and someone admits that obstacle is beyond them. Once per person per door.
9. **stuck** — a shut door you have not been through, and someone says you simply cannot pass. Once per door.
10. **again** — someone you have met is still here, and you are not carrying what they follow. This one repeats on later arrivals.
11. **banter** — one character talks about another character who is also in the room. Filler. Once per pair. It is last, so it plays only when every rule above it has nothing to say. While **again** matches, banter waits.

## Crossing an opened door

This plays before the step, on its own. It is not in the arrival list.

1. **opener** — the person who opened it, if they have a line for that obstacle.
2. **feat** — someone who came through, or someone still in the room, remarks on the feat.
3. **narration** — a plain line that the way is open.

## Clicking something

This plays when you click an obstacle or a companion. It is not in the arrival list.

On an obstacle, `companionObstacleLine` checks:

1. **opener** — the person who can open it is with you.
2. **cant** — someone with you names who can open it.
3. **stuck** — someone who handles this kind of obstacle, but is not the one who opens this door, says you cannot pass.
4. **near** — someone with you says the obstacle is beyond them.

If none of those speak, the catalog blurb is shown.

On a companion who is with you, `companionRoomLine` checks, and that companion speaks:

1. **handle** — a door in this room that they are the one to open. Their overcome line.
2. **who** — a door in this room that someone else, or an item, opens. Their line for that opener. For the glowing runes that is the Wizard, the Scholar, the Fairy, or the Ancient Tome, whichever one this door actually uses.
3. **ground** — an item lying in this room, if they have a comment on it.
4. **feat** — a blocked door that is already open, they have no line for its opener, and only one thing opens that kind of obstacle.
5. **near** — a shut door, or a door several things could open when they have no line for the one that does. Their near line, or their plain cant line.

If none of those match, the catalog blurb is shown. A companion who is not with you goes straight to that blurb.

## Master Portal

The portal plays a scatter scene, not the old one-line `master` quips. Those quips are still stored on each character.

The scene fills the room panel. The map is blank while it plays. The goal bar and the inventory belt stay. Click the room, click the blank map, or press space to advance.

1. Opening narration.
2. Up to three companions who came through with you, each with their `scatter` line. Fewer companions means a shorter scene. Nobody with you means narration only.
3. Closing narration. On the last level, the closing line is the one about the maze letting go, and then the campaign ending. Otherwise the next maze is dealt after the last line.

If more than three came through, the scene keeps the first three in this order: Princess, Hero, Wizard, Scholar, Carpenter, Castaway, Fairy, Crow, Dog. That order is `SCATTER_CAST` in `dialogue.js`.
