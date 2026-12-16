# Math Asteroids animation workshop

Working list for the destruction sketches in `animation-lab.html`. The playable game in `index.html` / `script.js` stays as it is until one of these is ready to move over.

## What happens today

A correct answer draws a red line from the gun, turns the gray circle yellow for about 15 frames, then deletes it. The hit sound is a square wave dropping from 600 Hz to 100 Hz over 0.2 seconds. While it is alive, the asteroid only moves straight down at a constant speed.

The problem text has to stay readable until the shot lands. Spectacle starts at the moment of the hit.

## Harder problems spend more of the same break

There is no separate intensity meter. The sample problem is the dial:

- `2 + 3` plays the small version.
- `17 - 9` plays the middle version.
- `12 x 8` plays the full version.

A harder problem adds pieces, stages, hold, or a rarer color inside the same idea. It does not change the answer, the fall speed of living rocks, or how long the player has.

Sound notes assume the current Web Audio setup: oscillators, a noise buffer, and a filter. No sample files.

## How to read an idea

- **Hit** is the destruction.
- **Debris** is how the pieces move after the break. Living-rock fall is collected once at the bottom.
- **Sound** is the paired hit.
- **Harder problem** is what `12 x 8` adds on top of `2 + 3`.

---

### 1. Crack and Split

**Hit.** Jagged seams flash across the disk, then it separates into two or three rocky chunks along those seams.

**Debris.** Chunks tumble away from the split and shrink slightly as they fade.

**Sound.** A short grit-noise crack, then one dull knock per chunk.

**Harder problem.** More seams and more chunks. The full version splits the largest chunk again in mid-air.

### 2. Shard Fan

**Hit.** The disk pops into sharp polygonal shards spraying outward from the impact point.

**Debris.** Shards spin on their own axis and coast to a stop before fading.

**Sound.** A bright noise burst with a fast downward pitch, like a bottle smash.

**Harder problem.** More shards, faster spray, and edges that stay white-hot longer before cooling to rock gray.

### 3. Core Detonation

**Hit.** A white core flares, a shock ring expands past the old radius, and the body burns away from the inside.

**Debris.** Almost no chunks. The ring and a soft afterimage do the work.

**Sound.** A low thump plus a rising filtered-noise whoosh as the ring expands.

**Harder problem.** Extra rings, a hotter core (amber, then white, then blue-white), and a longer afterimage. The full version adds a second, thinner ring.

### 4. Geode Bloom

**Hit.** The plain shell cracks open and crystals punch outward, then the crystals themselves shatter into glitter.

**Debris.** Crystal spikes travel farther than the shell crumbs, then glitter drifts.

**Sound.** A woody crack followed by a handful of high glassy pings.

**Harder problem.** Bigger crystals and rarer color: dull quartz, then amethyst, then gold on the full version.

### 5. Molten Shell

**Hit.** Seams glow, the shell sloughs off, and the interior sprays as bright droplets that cool to dark crust.

**Debris.** Droplets arc, then fall a little faster than the shell plates as they dim from yellow to red to black.

**Sound.** A hiss of filtered noise over a low bubbling tone that drops in pitch.

**Harder problem.** More vents, longer glow, and a wider spray. The full version leaves a few droplets still bright as they leave the screen.

### 6. Ice Calving

**Hit.** A pale disk flashes a frost web, then plates slide apart and sublimate into mist.

**Debris.** Plates drift more than they fly. Mist hangs and thins.

**Sound.** A crystalline tick, then a soft airy noise fade.

**Harder problem.** More plates, a sharper initial ping, and a wider mist burst. The full version adds a brief snow sparkle in the old radius.

### 7. Glass Pop

**Hit.** One frame of spiderweb cracks, then the disk pops into fine sparkling dust with a bright rim.

**Debris.** Dust expands in a tight ball and dies quickly. This is the snappy option.

**Sound.** A single high tick plus a very short noise spike. The whole sound is shorter than the current laser.

**Harder problem.** A denser web, a brighter rim, and dust that lingers a little. It stays fast even on the full version, so crowded rocks can still be read.

### 8. Onion Peel

**Hit.** Concentric shells strip off one after another. Each shell rings as it leaves, and the core goes last.

**Debris.** Shells scale up and fade. The core pops on the final beat.

**Sound.** One soft tone per shell, stepping up in pitch, then a final click.

**Harder problem.** More shells. A small sum is a couple of peels and a pop. The full version is five peels. The count is something a player can feel without reading a number.

### 9. Laser Punch

**Hit.** The beam arrives as a real impact. The disk deforms away from the gun, flashes on the near side, then ruptures in that direction.

**Debris.** A cone of rubble flies along the beam, away from the gun, instead of a symmetric circle.

**Sound.** The falling laser tone, then a heavier noise slap at the moment of contact.

**Harder problem.** A wider cone, heavier chunks, and a stronger deform before the break.

### 10. Suck and Bloom

**Hit.** The disk collapses inward for a few frames, holds, then bursts past its original size.

**Debris.** The burst is the payoff. Pieces are fastest right after the bloom, then coast.

**Sound.** A short downward suck, a tiny gap, then the bloom.

**Harder problem.** A deeper collapse, a bigger bloom, and a slightly longer hold before the release. The hold stays short enough that the next problem is not hidden.

### 11. Burning Equation

**Hit.** The problem text catches first. Characters char, lift off as embers, and the rock breaks a beat later.

**Debris.** Embers rise, then rock crumbs fall.

**Sound.** A crackle while the text burns, then the rock crack.

**Harder problem.** Each character is its own ember. `12 x 8` has more to burn than `2 + 3`, and those embers trail for longer.

### 12. Answer Brand

**Hit.** The correct answer flares in the middle of the rock, stamps through it, and the disk splits on that glyph.

**Debris.** The glyph holds for a moment as a cutout of light, then breaks with the pieces.

**Sound.** A bright tonal stamp, then the crack. A larger answer sits higher in pitch.

**Harder problem.** A larger glyph, more shock lines, and a second pulse of the digits on the full version.

### 13. Stress Wave

**Hit.** The destroyed rock bursts. A faint ring travels outward and makes nearby living rocks flinch: a crack flash and a small kick, without destroying them.

**Debris.** Only the killed rock sheds debris. Neighbors settle back onto their path.

**Sound.** The hit, plus a quieter tick on each neighbor the ring touches.

**Harder problem.** A larger ring, so more neighbors react. A flinch never removes a rock or changes its problem.

### 14. Digit Debris

**Hit.** The disk shatters into the characters of the problem. `12 x 8` comes apart as those characters.

**Debris.** The characters tumble, still readable for a short time, then fade.

**Sound.** A dry crack with a tiny tonal pip per character.

**Harder problem.** Characters stay readable longer and pick up light trails. The full version flashes the answer once among the debris.

### 15. Heavy Crumbs

**Hit.** A few large irregular chunks, not a spray of dust. The break feels like stone with weight.

**Debris.** Chunks arc, fall faster than the living rocks, and bounce once before crumbling into smaller bits.

**Sound.** A low thud, then a smaller thud on the bounce.

**Harder problem.** More chunks and a heavier bounce. The full version shatters the chunk again when it bounces.

### 16. Flash and Dust

**Hit.** A one-frame white core, then a soft dust puff that expands and clears. The silhouette is gone immediately, which keeps the board readable.

**Debris.** The puff drifts down slowly and becomes transparent. No hard pieces.

**Sound.** A quick click plus a low noise puff. Quiet on purpose.

**Harder problem.** A brighter core and a wider puff. The puff stays small enough that it does not cover neighboring problems.

### 17. Two-Stage Spall

**Hit.** Surface chips fly off first while the main body is still there and still showing the problem. Then the body ruptures.

**Debris.** Fast light chips, then slower heavy pieces from the second stage.

**Sound.** A dry scatter of chips, a tiny gap, then the main crack.

**Harder problem.** The full version adds a third beat of fine crumbs. Extra time, not a bigger cloud.

### 18. Spark Spectrum

**Hit.** The disk goes white-hot and throws sparks. Color does most of the work.

**Debris.** Sparks streak, then wink out. The body shrinks away behind them.

**Sound.** A noisy fizz with a metallic ping. The full version adds a second, higher ping.

**Harder problem.** `2 + 3` throws orange sparks. `17 - 9` adds white. `12 x 8` adds copper green and gold.

### 19. Bore and Unzip

**Hit.** The laser bites into the near edge, a bright hole widens, and the disk tears open along that line.

**Debris.** The two torn halves spin away from the tear. The bore point stays bright longest.

**Sound.** A buzz that rises while the hole grows, then a rip of noise as it unzips.

**Harder problem.** A longer, brighter bore and a more violent tear.

### 20. Medal Burst

**Hit.** Pieces fly out and freeze for a beat in a clean radial pattern, then fall.

**Debris.** The hold is the reward. After the pose, pieces drop with a little spin.

**Sound.** A bright chord on the freeze, then quiet ticks as the pieces release. The full version uses a fuller chord.

**Harder problem.** A longer hold and a second ring of pieces. The hold stays short so it does not cover the next problem.

---

## Shared fall upgrades

These apply to living rocks, under whichever destruction we pick. They are secondary.

- A slow tumble, a few degrees per second, so the rock feels like it is falling rather than scrolling.
- A little sideways drift that eases, so paths are not perfectly vertical. Drift stays small enough that rocks do not stack on the same x and hide each other's text.
- An uneven silhouette instead of a perfect circle, so cracks have real edges to follow. The problem text still sits in a clear center.
- A faint warm rim as a rock nears the buildings, so a late save reads as urgent before the shot.

Fall speed, spawn rate, and the level table stay gameplay. Animation should not speed up the threat.

## Lab

Open `animation-lab.html` next to the game. Pick an effect, fire it, then switch the sample problem. The useful check is the same effect on `2 + 3`, `17 - 9`, and `12 x 8`:

- The problems on the other rocks stay readable through the effect.
- The small version reads in well under a second, and the full version still clears.
- `12 x 8` is obviously more than `2 + 3`, and it is still the same idea.
- Sound and picture land on the same frame.

A good shortlist mixes one snappy idea (7 or 16), one staged idea (8, 10, or 17), one idea where the math itself is the debris (11, 12, or 14), and one trophy idea (4 or 20).
