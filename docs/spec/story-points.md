# Garn spec (delta): Story Points and Clues

Changes against the [v1](v1.md) and [v1.1](v1.1.md) specs: a view for running a Play Session. Vocabulary: [`GLOSSARY.md`](../../GLOSSARY.md).

- **Release**: minor, number not set. No Canon `formatVersion` change, no migration.
- **Older Garn**: does not know the Clue type or `progress.json`, and refuses to import a Canon Backup that holds one.

## 1. Clue

- A Connection type `clue`: always directed, found at `from`, points to `to`. Carries the GM's label (what is found) and Connection Notes.
- Valid between any two elements, any number of times between the same pair. Never the default Connection (v1.1 §F.3).
- Type cycle and select: Behavioural types, then Clue, then free-form. The label survives Clue ⇄ free-form.
- Canvas: dashed teal edge, magnifying glass on the label. Reveal works as for any Connection (v1 §8), so it Reveals both ends.

## 2. Story Point

- `storyPoint: true` on the element record. Versioned and merged like any field.
- Marked by hand in the Node menu (applies to the selection); a flag on the card. Every class except Player Character.

## 3. Progress

- Per Campaign: Found Clues, visited Story Points, Current Story Point. `campaigns/<id>/progress.json`, unversioned, beside the Revelation Map (v1 §11.5). In a Canon Backup, not in a Canon Share.
- **Found is not Revealed**: it is the GM's own tick and changes nothing players see.
- **Known** is derived: a Found Clue points there. Un-ticking the Clue takes it back.
- **Visited** is set when a Story Point becomes current; the GM can take it back.
- **Current** follows the active Scene: the Scene's element if it is a Story Point, else the Location the Event takes place at, else the nearest containing Location that is one. A Scene without one changes nothing. Only the active GM's client writes it.
- Under main there is no Campaign: the view shows the plan, ticking is unavailable.
- Every change reads the file first (parallel Worlds of one Campaign). Closed Campaign: read-only, as the Revelation Map.
- **Join Campaigns**: the target gets the union of Found and visited, and keeps its Current Story Point. Not part of the review.
- Ids of deleted elements and Connections may stay in the file; readers ignore them.

## 4. View

Its own window, opened from the scene controls (GM only), the canvas toolbar or `storyPoint.open`. Detachable; position kept per client.

- **Left**: every Story Point of the Checkout, by name: current / visited / known / unknown. ▶ makes one current. Clicking the name previews it without making it visited; the preview ends when the Current Story Point changes.
- **⚠** on an unknown Story Point: the party was at a Clue pointing there and has found none.
- **Right**, for the current or previewed one:
  - **Present**: Persons and Creatures on the spot.
  - **Clues here**, found/total: Clues on the Story Point and on everything on the spot, with their target.
  - **Leads here**, found/total: Clues elsewhere that point here.
  - Each Clue: tick for Found, and beside it the Reveal eye.
- **On the spot**: actors present at the Event, its Location, Events at a Location (not from one Event to another), contents of a Location at any depth, belongings. Another Story Point and what it holds is left out.

## 5. Commands

| Command | Args |
|---|---|
| `storyPoint.open` | `{}` |
| `storyPoint.mark` | `{ ids, marked?: boolean }` (default `true`) |
| `storyPoint.setCurrent` | `{ id }` |
| `storyPoint.setVisited` | `{ id, visited?: boolean }` (default `true`) |
| `clue.setFound` | `{ id, found?: boolean }` (default `true`) |
| `connection.create` / `connection.setType` | `type` also takes `clue` |
