# System Maker plus — density critique

Only `SciFi/systemMaker-plus/` is in play. The original and the view copy stay as they are.

## What is usable

The information architecture is the right one. Maps, the star, the planet, sector setup, and the catalog are separate jobs, and you can still reach every control the generator already had: seed, regenerate, edit, save, load, sort, search.

Read mode is legible. Ink on a warm ground, labels next to values, the open system marked in the list. Charts scale to the column and a tap still selects the body you aimed at. Nothing important is hidden behind a menu.

On a phone the page itself does not pan sideways. That part is solved.

## What is wrong

The screen spends its space on the frame, then on empty rows, then on the data.

**The masthead is a poster.** An eyebrow, a 2.6rem serif title, coordinate pills, a row of jump pills, and a second toolbar sit on top of the work. That stack is about 160px before a number appears. The system name is then printed again as a card title and a third time as the "name" field.

**Facts are a form, not a profile.** Each value is a full-width row with a label gutter of about 38% and padding built for a settings page. A planet is roughly twenty-five of those rows. Short facts (type, gravity, affinity, moons) occupy the same vertical space as a sentence. On a phone those rows collapse to one column, which is the least information you can put on a line.

**Chrome is doing the work alignment should do.** 16px corners, soft shadows, 14px card padding, 14px gaps, 44px buttons, 16px type at 1.45 line-height. That is landing-page measure. A directory or an almanac gets the same readability from a hairline and a column, in less than half the height.

**The catalog is prose.** Each system is a wrapped card: "13 stars", "5.08M pop", and a "Viewing" badge. You cannot scan a column of populations. Eight systems already feel like a list of invitations; a hundred will be a scroll novel.

**The drawings are shown at illustration size.** The sector grid is up to 500px of empty cells and one marked dot. The planet disc is up to 300px. The legend sits under them at 350px. The system strip is an 8:1 band and is fine when it is about 100px tall; the other two drawings are not earning that area.

**The side dossier scrolls inside the page.** A sticky column with its own scrollbar shows fewer facts at once. The facts are the thing you came for.

## Style to use

Two references, both built to pack figures without turning into a dashboard.

1. **Air Almanac tables, and Bell Gothic.** Bell Gothic was cut for telephone directories: a plain sans, tight leading, hairline rules, figures that line up. The 1940s almanac page puts a whole day's numbers in ruled columns. No cards, no pills, no shadow. A rule separates sections. Color is the ink.

2. **Traveller's Universal World Profile.** The world's identity is one line (name, place, the few codes that identify it). The rest is a keyed grid you read across, not down. Labels are smaller than values. Editing is extra ink on that same grid, not a second layout.

Rejected on purpose: the previous paper-catalog cards, and the current "exoplanet atlas" look (dark panels, a spacing scale that runs out to 48px, rounded instrument chrome). Both spend space introducing the data.

## Passes

### Pass 1

Threw out the card frame: no radius, no shadow, no pills. Type is 13px with tabular figures and a 1.25 line-height. Sections are separated by a 2px rule. The catalog is a column table (name, class, stars, planets, affinity, population) instead of a sentence per system. Charts are capped (system strip about 860px wide, sector 220, planet disc 150).

Checked at desktop width. The header came down from about 160px to about 78px. Facts were in columns, but each fact was still a label sitting on top of its value, so a short star and a long planet did not share a row cleanly, and the legend was still a 200px color chart.

### Pass 2

The masthead is one band: name and jumps on the first line, seed tools on the second. Star and planet each run the full width in four columns, so a short star no longer leaves a hole beside a tall planet. Files and sector setup are one inline row of label plus control. Sort controls are underlined words. Legend is 132px.

Checked again. Header about 55px once the stray "Add" wrap was pulled onto the tool line. A simple planet profile was still about 410px tall, because every fact was two lines. On a 390px phone the sector map sat in the left half and the right half of that row was empty. Page scroll width matched the screen.

### Pass 3

Facts are one line: a small key, then the value. Four of those across on a wide screen. On a phone they go to a single column, because two columns left the value about 80px wide and broke "0.1 Solar Masses" in the middle. Phone maps are a two-column grid (sector beside planet, legend under the disc). The phone header is not sticky, the "System Maker" eyebrow is hidden, and the tools sit in a two-row grid. Coordinate fields stay about 5.2rem so turning on Edit does not stretch the masthead across the charts.

Checked on a desktop window (Orion-H035, an asteroid): header 55px, star block 76px, planet block 221px, no sideways page scroll. Edit puts the number and the slider in the same cell; the star block grows to about 233px while the sliders are open, and the read-only figure hides so it is not printed twice. Checked at 390px (Grus-XL676): header 92px, star 191px, planet 376px, scroll width equal to the screen, sector and planet side by side, each fact still one line. The catalog row is one line of figures. Save and load wrap onto extra lines on the phone; that block is secondary and was left as a wrap.
