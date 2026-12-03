<!-- The spec @auni/character implements, kept beside it. Change a number here first, with its reason, then in code. -->

# Auni's motion bible

Build exactly this. Every number here is the spec; when a number looks wrong on screen, change it
here first, with the reason, then in code. Read `~/scratch/auni-halo/ENGINE.md` (what the engine
is) and `~/scratch/auni-halo/AUNI-MOMENTS.md` (where Auni lives and what drives it) first.

The rule behind every line: **Auni's face shows what the agent is really doing.** It is calm
beside money: expressive, never manic. It has no mood for a gain or a loss, and nothing here
reacts to one.

Contents: 0 conventions, 1 the rig, 2 springs, 3 moods, 4 the behaviour scheduler, 5 gaze,
6 transitions, 7 one-shot reactions, 8 the hold, 9 small sizes, 10 palettes, 11 reduced
motion, 12 the reference turn, 13 acceptance checks, 14 what changes from the prototype, 15 and
16 rounds 1 and 2, 17 round 3 (and 11.1, time unseen), 18 round 4, 19 in the app, 20 round 5,
21 the terminal.

---

## 0. Conventions

- **Units.** All geometry is in **art units**: the real art (`apps/web/public/brand/auni-*.png`,
  1254 px square) scaled to 600 units (1 unit = 2.09 art px). The traced outline
  (`~/scratch/auni-brand/round4/trace48.json`) is already in these units.
- **Axes.** x right, y **down** (SVG). A negative `y` change moves up.
- **Angles** are degrees. Positive = clockwise on screen. For the body that leans toward the
  curl side (right); for the curl it **droops** (tip goes down).
- **Time** is milliseconds. `t0` is the moment a transition or reaction starts.
- **Springs** are written `name (duration ms, bounce)`, the convention of `apps/web/lib/motion.ts`:
  `k = (2π / d)²`, `c = 4π (1 − bounce) / d`, mass 1, so damping ratio = 1 − bounce. Section 2
  gives `k` and `c` for each. Integrate with semi-implicit Euler at a **fixed 1/240 s step**
  (an accumulator on the clock), so a recording is the same every time.
- **Easings** (t in 0..1): `outQuad = 1−(1−t)²`, `inQuad = t²`, `outCubic = 1−(1−t)³`,
  `outQuart = 1−(1−t)⁴`, `inOutSine = (1−cos πt)/2`,
  `outBack(s) = 1 + (s+1)(t−1)³ + s(t−1)²`.
- **Ranges** like `2.8–6.0 s` are drawn from the instance's seeded random source as
  `min + (max−min)·u^1.5` (u uniform in 0..1), which favours the short end the way real
  timing does. Never `Math.random`.
- **P** is a reaction's power, 0..1 (1 unless stated).
- **"Pops"** are banned: no element appears, disappears or changes shape in one frame. Every
  entry and exit below says how it draws on or off.

---

## 1. The rig

Measured from the art and checked by drawing it over the art
(`engine/_motion/overlay.html`, `overlay-zoom.png`): eye centres within 2 units, brows within
3 units, on idle, thinking, working, waiting (the listening art), glad (the celebrating art) and
sorry (the sad art).

```
            curl root (292,118)           curl tip (~465,180)
                     \___________________/
               ______/~~~~~ crease ~~~~~~\___
             /    brow                        \  <- notch under the curl (425,217)
            |      __                          \
            |    eye L        eye R             |      face centre F (297,267)
            |   (247,273)   (346,260)           |      body centre C (299,300)
            |                          blush    |
             \                       (462,405) /
               \______________________________/
                          FOOT (300,494): squash and lean pivot here
```

### 1.1 Space and pivots

| Point | Units | Used for |
|---|---|---|
| Body box | x 105..493, y 104..495 (388 × 391) | layout |
| `FOOT` | (300, 494) | squash and lean pivot |
| `C` body centre | (299, 300) | |
| `G` glow centre | (299, 380) | the glow's copies scale about it (*round 3*, 10.1) |
| `F` face centre | (297, 267) | `face.roll` pivot |
| `R` curl root | (292, 118) | the curl chain's first joint |
| `J2`, `J3` | (378, 171), (422, 207) | the curl's other joints, on its underside; `J3` is the notch |
| viewBox | `100 100 400 400` at every size (*in the app*: was `60 40 480 480` from 32 px up, so a 96 px Auni drew a 75 px body) | overflow visible: the glow, marks, a hop and the floor's shadow draw past the box |

### 1.2 Body

The prototype's outline: `BODY_POINTS` (44 points, the head rounded off under the curl) as a
closed Catmull-Rom path. *Round 2:* under the curl's lobe it comes in as the art's does
((427.5, 222), (433, 230.5), measured on `auni-mascot-color.png`): the notch was 5 units shallow.
Each frame:

- **Squash** `s` (unitless, + squash, − stretch), about `FOOT`: `sy = 1 − s`, `sx = 1 + 0.9·s`.
  Range −0.08..0.09.
- **Lean** about `FOOT`, with the top lagging the base. Two springs: `lean` on `body`,
  `leanTop` on `bodyTop`. Each outline point rotates by `lean + (leanTop − lean)·h²`, where
  `h = (494 − y)/390` (0 at the foot, 1 at the top). The face rotates by that amount at its own
  height (h = 0.58), the curl root at h = 0.96. Range −8..8°.
- **Offset** `body.x`, `body.y` translates everything (body, face, curl, marks).
- The **face** (eyes, brows) rides the body's squash at **40%**: each face part is counter-scaled
  by `(1/sx, 1/sy)^0.6` about its own centre, so squash moves features without stretching them.
- At sizes ≥ 32 px the face group is **clipped by the current body outline**, so a face slid
  toward the rim (`away`) goes behind the head instead of past it. *Round 2:* under 32 px, where
  the face is not clipped, it keeps **a pixel of body beyond each eye**: if an eye's outer edge
  would come within 1 px of the rim, the whole face slides back in. Away's right eye at 16 px
  bit the silhouette.
- *Round 2:* a top that leans past the base (`twist`, a mood channel) is a shoulder turned with
  the face: `leanTop` aims at `lean + twist`.

### 1.3 The curl: a three-segment chain

The prototype's `CURL_POINTS` rooted at `R`. Split along its length by
`d = clamp((x − 322)/145, 0, 1)` into three segments at d = 0..0.33, 0.33..0.66, 0.66..1.
Each segment has a bend angle `θᵢ` on its own spring (section 2, `curl1..3`).

- *Round 2:* **a real chain.** Each segment turns about **its own joint**, carrying the ones beyond
  it: a point at `d` is turned about `J3` by `θ₃·w₃(d)`, then about `J2` by `θ₂·w₂(d)`, then about
  `R` by `θ₁·w₁(d)`, `wᵢ(d) = clamp((d − startᵢ)/0.33, 0, 1)`, so the bend stays smooth. (Round 1
  turned every point about `R` by `Σ θᵢ·wᵢ(d)`, so any droop swung the whole overhang about the
  crown, down and left into the notch: the "hanging ear" sorry and asleep had.) The joints sit on
  the curl's **underside**, where it lies on the head, and `J3` is the notch itself, so a droop of
  the tip swings the overhang down about the notch and the notch stays open. Joints on the
  centreline still swung the lobe left into it.
- *Round 2:* **the curl's underside is the art's edge**, measured on `auni-mascot-color.png`:
  along the head, then a round lobe under the tip, lowest (217.6) near x 450, into the notch at
  (422, 208). Round 1's underside ran 4 to 12 units low, so a strip of curl hung below the crease
  and ended in a hard diagonal seam.
- **Rest angle.** A mood's `curl` is three joint angles, root to tip (3.1). A lift (− raises the
  tip) is shared `0.6 / 0.5 / 0.5` over the joints (`CURL_SHARE`), which moves the tip as far as
  the same angle about the root alone did in round 1. A droop lives in the tip (sorry
  `[0, 1, 8]`, asleep `[0.5, 1.5, 12]`): the curl hooks and the overhang stays, as in the sad art.
  The judges asked for the root "capped at about +7° for sorry and +10° for asleep"; with joints
  on the underside the root needs almost none at all, so it gets none.
- **Swings** (kicks, a reaction's curl offset, the hold's tension, the sway) are shared over the
  joints by `CURL_SHARE` too.
- **Stiffness.** The mood's `curlStiff` multiplies each segment's `k` and `c` by `m` and `√m`
  (damping ratio unchanged).
- **Follow-through from the parent.** Each segment's angular acceleration gets
  `−0.6 ×` its parent's angular acceleration (for segment 1, the parent is the body's lean).
- **Inertia from the body.** On every step each segment's angular velocity gets
  `−0.06 · Δv_y` and `−0.05 · Δv_x` (deg/s per unit/s), where `Δv` is the change in the body's
  velocity that step. Body goes up, the curl droops behind it; body goes right, the tip swings
  up. *Round 2:* **free fall is left out**: mid-hop, the gravity the body falls under (`fall`, set
  by the hop) is taken off `Δv_y`, so the curl answers the takeoff and the landing and not the
  fall between. A curl that floated up in free fall (0.09 then) lay flat on the head like a beret
  just as Auni landed. *Round 3:* **the curl feels its root, the crown,** not just the body's
  offset: `Δv` is the crown's, `body.y − 376·squash`, the squash felt through a soft root (a
  100 ms lag) that takes up what is quicker. So a deep breath's tip trails the crown by about
  100 ms, while the jelly of a landing stays in the body (the tip's extreme still comes 6 frames
  after contact).
- **Turns with the face.** *Round 2:* the curl sits on the head, so when the face slides across
  (a turned head, a glance), the curl's far end slides `0.3 × face.x × d` with it, its root
  staying on the crown (`CURL_TURN`). The celebrating art, its face turned left, draws its curl
  shorter on the right the same way; away's turned head takes its curl with it.
- **Limits.** Each `θᵢ` within ±12°, ±14°, ±22° (root to tip); all three within −18..+30°. *Built:*
  the limits are soft (linear to 70% of the limit, then `tanh` into it) and applied when drawing,
  not to the physics: a hard clamp stops a swinging curl dead in one frame.
- The crease and the curl's colour line ride the deformed curl (section 10).

### 1.4 Eyes: one path, four shapes

Each eye is **one closed path, filled and stroked** in the eye colour with
`stroke-linejoin: round`. A shape with no area (a lid line, a happy arc) still draws as a
rounded line of the stroke's width, so the eye morphs open, shut and happy without ever
swapping elements.

Neutral (the art):

| | Centre | Half-width `a` | Half-height `b` | Tilt | Stroke |
|---|---|---|---|---|---|
| Eye L | (247, 273) | 16.5 | 27 | −9° | 9 |
| Eye R | (346, 260) | 16 | 26 | −9° | 9 |

The tilt is the art's: each eye's top leans left. The eye line itself rises 13 units to the
right (the art's three-quarter view). Keep both.

The path, in the eye's own frame (centre at 0,0, before the tilt), from four anchors L, T, R, B:
`M L C (L + up) (T − (hT,0)) T C (T + (hT,0)) (R + up') R C (R + down') (B + (hB,0)) B C (B − (hB,0)) (L + down) L Z`,
where R mirrors L across the eye's centre line and `up'`, `down'` mirror L's handles. (*Round 2:*
L's handles are vectors; in the table below they are all vertical, `(0, hUp)` and `(0, hDown)`.)
With `a' = a·size·width − sw/2` and `b' = b·size − sw/2`, where `sw` is the current stroke (the stroke adds the half back, so the eye keeps its size), κ = 0.5523:

| Shape | L, R | T | B | hT | hB | hUp | hDown | Stroke |
|---|---|---|---|---|---|---|---|---|
| OPEN | (∓a', 0) | (0, −b') | (0, b'·(1−0.6·squint)) | κa' | κa'·(1+0.4·squint) | −κb' | κb'·(1−0.6·squint) | 9 |
| SHUT (lid line) | (∓1.2a', lid) | (0, lid+sag) | = T | 0.744a' | 0.744a' | 0 | 0 | 9 |
| HAPPY (∩ arc) | (∓25, 14) | (0, −15) | = T | 13.8 | 13.8 | −17 | −17 | 11 |

*Built:* the HAPPY row is scaled by the level's arc scale (section 9), not the eye scale, and the
OPEN eye's stroke is the level's lid stroke (9, 22, 32), so open and shut keep one stroke as they
morph. *Round 2:* SHUT's line sits at `low·b` below the centre, keeps `sag × sag kept` and is
`wide × a'` across, by level (section 9); at 96 px that is the table's 0.28, all of it and 1.2.

`lid = 0.28·b`: the closed line sits a little below centre, as the upper lid does most of the
travel. `sag` is 4 for a blink, 8 asleep, −3 squeezed (`away`). The shut line is 1.45× wider
than the open eye, as a real closed lid is.

**Lids** (*round 2*). A part-open eye is the upper lid coming down over the open eye, never the
open shape shrunk toward the lid line: that moved the top and the bottom in together and made a
smaller round dot, so content, drowsy, the flinch and every blink's middle frames read as beady
or startled. Now, with `u = close / 0.5`:

- **First half (`close` 0..0.5): the upper lid alone.** B, the lower handles and L, R stay
  exactly where OPEN has them. T comes down from `(0, −b')` to `(0, −0.06·b')`, just above the
  centre, linearly in `u`; its edge flattens faster than it falls (`f = outQuad(u)`): L's upward
  handle is `(0, T.y · mix(κ, 0.9, f))` and `hT = a' · mix(κ, 0.75, f)`. So at `close` 0.28
  (content) the eye is a flat-topped D cut across its upper half, and at 0.5 a half disc.
- **Second half (0.5..1): the lower lid rises to meet it.** The half-shut D blends linearly into
  SHUT, so the slit thins into the shut line below the centre.
- *Round 3:* **the cheek.** `squint` is the cheeks coming up under an open eye: B rises to
  `(1 − 0.6·squint)` of its height and B's handles widen ×`(1 + 0.4·squint)`, a flat-bottomed
  dome; the top stays. It is what a pleased eye does, so content and the hop's crouch use it;
  the upper lid (`close`) is for blinks, drowsiness, the doze and the wake. An upper lid coming
  down under idle's arched brow read as unimpressed (content) or suspicious (the crouch, just
  before joy). Under 32 px the cheeks come up further (`squint reach`, section 9).

**Blend:** `shape = mix(LIDDED(close), HAPPY, smile)`, every anchor, handle and the stroke mixed
linearly, `LIDDED` as above. `close = 1 − open × blinkOpen`. Then translate to the centre (plus
mood offsets and gaze), rotate −9°, and the face's roll.

**Route rule:** the eyes never blend OPEN straight into HAPPY (the halfway shape is wrong).
Going happy: OPEN → SHUT in 70 ms (`inQuad`), then SHUT → HAPPY in 180 ms (`outBack(1.3)`, the
arc's top overshoots about 3 units). Leaving: HAPPY → SHUT 140 ms (`inOutSine`), closed 40 ms,
SHUT → OPEN 180 ms (`outCubic`).

### 1.5 Brows: tapered strokes

A brow is a quadratic curve `p0 → c → p2`, drawn as a filled polygon: 16 samples, offset ±w(u)/2
along the normal, where `w(u) = tip + (w − tip)·s(u)^0.7`,
`s(u) = sin(π/2 · u/peak)` before `peak` and `sin(π/2 · (1−u)/(1−peak))` after; `tip = 4`.
Moods blend `p0`, `c`, `p2`, `w` and `peak` linearly. All points are art units **inside the face
group** (they ride the face slide and roll).

`draw` (0..1) is how much of it is drawn:
- **Brow L** leaves (glad) by shrinking toward its thickest point: visible u-range
  `[peak·(1−draw), peak + (1−peak)·draw]`, thickness × `draw^0.8`. *Built:* `draw^0.5` left a
  round dot hanging for 4 frames at the end (its width falls far slower than its length).
- **Brow R** (sorry only) draws on from its inner end `p0`: visible u-range `[0, draw]`, its
  thickness × `min(1, draw/0.4)` (*built:* an even-stroke brow at 24 px would otherwise
  start as a round dot of its full width, and with a square root a dot lingered as it left).
- *Built:* a brow is raised as far as it must be to clear its eye by 1 px at every size (the
  floor in section 9), measured against the eye's drawn ellipse. *Round 2:* 1.5 px under 32 px.
- *Round 2:* **a leaving brow fades**: its opacity is `smoothstep(0.2, fade, draw)` (*round 4*,
  from 0.2, was 0: sorry's second brow drew on as a grey dot at its inner end, T15 +200), `fade`
  0.55 from 32 px up (*round 4*, was 0.4) and 0.75 below. So a brow is seen only once there is a
  stroke to see, drawing on or leaving. Glad's brow, shrinking into its thickest point, left a dark speck for 3
  frames (t12, frames 28 to 30); at 1x a stroke shrinking into its point is a dot whatever its
  curve, so under 32 px a brow mostly fades. The recorder's speck check (13.3) finds none now.
- *Round 2:* **sorry's two brows keep apart**: where their inner ends (L's `p2`, R's `p0`) would come
  within 2 px of each other at 16 px (1.5 px at 24, 1 px above), each gives up a little of its
  inner end, in steps of 0.02 of its length, so two strokes never read as one unibrow.

| Brow | p0 | c | p2 | w | peak |
|---|---|---|---|---|---|
| idle (L) | (206, 236) | (213, 190) | (263, 210) | 15 | 0.42 |
| thinking (L) | (213, 233) | (233, 217) | (257, 206) | 13 | 0.15 |
| working (L) | (205, 214) | (235, 217) | (264, 237) | 18 | 0.45 |
| sorry (L) | (210, 237) | (250, 202) | (285, 211) | 13 | 0.85 |
| sorry (R) | (317, 203) inner | (346, 198) | (377, 224) | 12 | 0.12 |
| asleep (L) | (209, 240) | (228, 222) | (260, 226) | 12 | 0.45 |

Working's brow points assume its face slide (+6, +8); together they land on the art's brow.
*Round 4:* working's brow is 18 thick at its middle (was 15 at 0.2), the executing art's heavy,
blunt stroke; the thinner one with a pointed tail read lighter than the art.

### 1.6 Marks

Three short cobalt lines, stroke 9, round caps, in root space (they move with `body.x/y` and the
hop, not with squash). Inner end is the end nearer the head.

| Set | Used by | M1 inner → outer | M2 | M3 |
|---|---|---|---|---|
| attention (upper left, the listening art) | waiting | (138,133) → (121,105) | (115,155) → (83,136) | (105,182) → (73,180) |
| joy (upper right, the celebrating art) | glad | (443,100) → (459,70) | (469,125) → (502,103) | (481,154) → (512,149) |

- **Draw on:** from the inner end outward, 150 ms each, `outCubic`, staggered 45 ms. Attention
  order M2, M1, M3 (a burst from the middle); joy order M1, M2, M3.
- **Draw off:** the line leaves outward: the visible part's inner end runs to the outer end,
  110 ms, `inQuad`, staggered 35 ms, while the line drifts 6 units further out.
- **Re-ping** (waiting): draw off in 100 ms, then on again in 150 ms, stagger 40 ms.
- *Built:* a mark's stroke is `min(1, visible length / stroke)` of its width, so it grows from
  nothing: a round-capped line of no length still draws a dot.
- *Round 4:* **a mark fades with how much of it is drawn**, `smoothstep(0.15, 0.45, drawn)`, so
  the last frames of one leaving (T12 +117 to +150, T14 +150) and a mark drawn to a sliver at low
  intensity (glad at 0.4) are never a lone dot. A mark seen at 0.3 or more is always longer than
  it is wide (a test steps every transition for it).
- *Round 2:* **marks keep a pixel clear of Auni.** Each mark's inner end is held at least half its
  stroke plus 1 px from the curl and the body, as drawn; where they come closer (the joy marks
  pulled in toward the head at 16 px sat on the curl's edge, and a lifted curl comes up to them)
  the mark moves out along itself. Continuous, so a curl swinging near them nudges them, never
  pops them.
- *Round 2:* under 32 px the marks are deeper (`#2E60FE` light, `#9DB6FF` dark): two 1-px lines at
  `#5A8DFD` read as screen dust.
- *Round 5:* **at 16 px each step of a tick is two pixels side by side** (the second toward the
  head), so a tick is one unbroken stroke: three pixels touching only at their corners read as
  "faint, isolated pixels" on white. Every pixel of a tick is two pixels and more clear of Auni.
- *Round 4:* **under 32 px a set is two parallel ticks,** M1 and M2, each three whole pixels on
  the diagonal that points out from the head (up and left for attention, up and right for joy),
  on the pixel grid, a clear pixel between them and a clear pixel off Auni. Each draws on from its
  inner pixel a pixel at a time and leaves the same way. The marks move with the body in whole
  pixels there. Round 2's slanted lines of 1.3 px drew as 2 by 2 blue clusters at 1x (dust), and
  round 3's upright and level lines of a pixel by three met as a crop mark ("⌐"); the judges asked
  for two short strokes, parallel and apart.

### 1.7 Channels: every pose number lives in one of these

| Channel | Unit | Neutral | Spring (section 2) |
|---|---|---|---|
| `squash` | unitless | 0 | `squash` |
| `lean` (+`leanTop`) | ° | 0 | `body` (+`bodyTop`) |
| `twist` | ° the top leans past the base | 0 | `bodyTop` (round 2) |
| `body.x`, `body.y` | units | 0 | `body` |
| `face.x`, `face.y` | units (slide on the head) | 0 | `gazeHead` |
| `face.roll` | ° about F | 0 | `face` |
| `eyeL.dx/dy`, `eyeR.dx/dy` | units | 0 | `face` |
| `eye.size` (L, R) | × a and b | 1 | `face` |
| `eye.width` (L, R) | × a only (foreshortening) | 1 | `face` (round 2: one per eye) |
| `eye.open` | 0..1 | 1 | `face` (curves for blinks) |
| `eye.squint` | 0..1 | 0 | `face` |
| `eye.smile` | 0..1 | 0 | route rule, 1.4 |
| `eye.sag` | units | 4 | `face` |
| `gaze.x`, `gaze.y` | −1..1 | 0 | saccade or `pursuit`, section 5 |
| `browL`, `browR` | shape (1.5) + `draw` | idle, R off | `brow` |
| `curl` | ° at each joint, root to tip (round 2) | 0, 0, 0 | `curl1..3` |
| `curlStiff` | × | 1 | set directly |
| `blush` | 0..1.4 (1 = the art) | 1 | `light` |
| `glow` | 0..1 | 0 | `light` |
| `marks.attention`, `marks.joy` | draw 0..1 | 0 | tweens, 1.6 |

---

## 2. Springs

| Name | d ms | bounce | k | c | Overshoot | For |
|---|---|---|---|---|---|---|
| `body` | 480 | 0.30 | 171.3 | 18.33 | 4.6% | lean, body.x/y |
| `bodyTop` | 560 | 0.40 | 125.9 | 13.46 | 9.5% | the top's lag on a lean |
| `heavy` | 560 | 0.15 | 125.9 | 19.07 | 0.6% | the body in sorry and asleep |
| `squash` | 260 | 0.50 | 584.0 | 24.17 | 16% | squash (gives the jelly wobble) |
| `sink` | 300 | 0.05 | 438.6 | 39.79 | 0 | squash in sorry and asleep: a body that gives way (*round 3*) |
| `face` | 300 | 0.15 | 438.6 | 35.60 | 0.6% | eyes, roll, squint |
| `gazeHead` | 420 | 0.20 | 223.8 | 23.94 | 1.5% | face slide after the eyes |
| `brow` | 360 | 0.25 | 304.6 | 26.18 | 2.8% | brow shape |
| `curl1` | 620 | 0.58 | 102.7 | 8.51 | 24% | curl, root segment |
| `curl2` | 690 | 0.64 | 82.2 | 6.53 | 30% | curl, middle |
| `curl3` | 770 | 0.70 | 66.8 | 4.90 | 37% | curl, tip |
| `light` | 700 | 0 | 80.6 | 17.95 | 0 | glow, blush |
| `pursuit` | 300 | 0 | 438.6 | 41.89 | 0 | eyes following a moving target |
| `hold` | 180 | 0.10 | 1218.5 | 62.83 | 0.1% | the hold layer's body channels |

A "velocity kick" below adds to a spring's velocity without moving its target: that is how a
perk overshoots and settles without a second keyframe.

---

## 3. Moods

Ten moods. The eight in ENGINE.md, plus two the product needs: **content** (Needs you with
nothing left: "All caught up") and **away** (the owner is typing into a private field: Auni
never watches a secret go in). Today's `<Auni state>` names map: `needs-you` → `waiting`,
`done` → `glad`, `oops` → `sorry`.

**Intensity** `i` (0..1, default 1): every channel is `idle + i × (mood − idle)`. Marks draw to
`smoothstep(0.35, 0.8, i)`. `smile` is 1 when `i ≥ 0.5` (routed, 1.4), otherwise 0 with
`squint = i`. Behaviour amplitudes scale by `i`; their timing does not.

### 3.1 The pose table

Offsets are from neutral. Brow names refer to the table in 1.5; "idle +(0,−2)" means the idle brow
moved 2 units up.

| Channel | idle | listening | thinking | working | waiting | glad | sorry | asleep | content | away |
|---|---|---|---|---|---|---|---|---|---|---|
| squash | 0 | −0.015 | −0.008 | −0.010 | −0.030 | +0.030 | +0.033 | +0.065 | +0.012 | −0.010 |
| lean ° | 0 | 2.5·gaze.x | +2 | +2 | −2 + 3·gaze.x | −2 | +2.5 | +3 | −1 | +4 |
| twist ° | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | +6 |
| body.y | 0 | −3 | −3 | 0 | −6 | 0 | 0 | 0 | 0 | 0 |
| face x, y, roll | 0,0,0 | from gaze | 0,0,0 | +6,+8,0 | 0,0,0 | −24,−6,+10 | −3,+5,0 | +2,+10,+2 | 0,+2,0 | +54,−6,−4 |
| eyeL dx,dy | 0,0 | 0,0 | +4,−1 | −2,−1 | +5,+4 | 0,+1 | 0,0 | 0,0 | 0,0 | +9,−12 |
| eyeR dx,dy | 0,0 | 0,0 | −1,−3 | +2,+1 | +3,+1 | +5,+3 | 0,0 | 0,0 | 0,0 | −11,−12 |
| eye.size L / R | 1 / 1 | 1.05 / 1.05 | 1 / 0.95 | 1.05 / 1.05 | 1.07 / 1.07 | 1 / 1 | 0.97 / 0.97 | 1 / 1 | 1 / 1 | 1 / 1 |
| eye.width L / R | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 0.9 / 0.78 |
| eye.open | 1 | 1 | 0.94 | 0.94 | 1 | 1 | 0.88 | 0 | 1 | 0 |
| squint / smile / sag | 0/0/4 | 0/0/4 | 0/0/4 | 0.2/0/4 | 0/0/4 | 0/1/4 | 0/0/4 | 0/0/8 | 1/0/4 | 0/0/+2.5 |
| gaze | glances | lookAt (caret), else (−0.15, 0.8) | (−0.5, −0.58), ponder script | read script, from (−0.35, 0.05); do and still (0.2, 0.3) | lookAt (dock) else (0, 0.25) | 0 | down script | 0 | (0, 0.05), slow glances | 0 |
| brow L | idle | idle +(0,−5), c.y −3 more | thinking | working | idle +(0,−2) | draw 0 | sorry L | asleep | idle +(0,+5), c.y +14 more | idle +(4,−6) |
| brow R | off | off | off | off | off | off | sorry R, draw 1 | off | off | off |
| curl (lift, or joints °) | 0 | lift −3 | 0, 0.5, 4 | lift −4 | lift −8 | lift −4 | 0, 1.5, 10 | 0.5, 1.5, 12 | 0, 0.5, 4 | lift −6 |
| curl stiff | 1 | 1.15 | 0.9 | 1.2 | 1.25 | 1.1 | 0.7 | 0.55 | 0.9 | 1.1 |
| blush | 1 | 1 | 0.85 | 0.8 | 1.05 | 1.35 | 0.9 | 0.7 | 1.35 | 1.25 |
| glow | 0 | 0.32 | 0.12 | 0.2 | 0.55 | 0.5 → 0.2 | 0 | 0 | 0.1 | 0 |
| marks | 0 | 0 | 0 | 0 | attention 1 | joy 1, off at +1400 ms | 0 | 0 | 0 | 0 |
| body spring | body | body | body | body | body | body | heavy | heavy | body | body |

*Built:* glad's curl is −4°, not −10°. With the hop's landing overshoot on top (−12°) the curl
lay flat across the head like a beret and the drop's silhouette was lost; the celebrating art's
curl sits where idle's does. Listening without a caret looks down at the box it sits over.

*Round 2:*
- "lift −a" is `a × CURL_SHARE` over the joints (1.3); a droop is three joint angles, nearly all
  of it in the tip.
- **Sorry's blush is 0.9**, not 0.6: the sad art keeps idle's warm cheek.
- **Glad's curl is stiffer (1.1, was 0.8)**, so the landing's swing comes back sooner and smaller:
  about 4° past its rest at the tip, never flat.
- **Thinking looks further up and left, (−0.5, −0.58), and leans +2 (was +3).** At 24 px its
  eyes must sit a pixel up and a pixel left of idle's; the tilt carried the eyes back right by 12
  units, so it gives up a degree of it and looks a little further. *The trade:* the thinking
  art's eyes look straight ahead (measured: within 4 units of idle's), so at 96 px thinking's eyes
  now sit about 2.5 px up and left of the art's. Its brow and tilt are still the art's; both
  judges asked for a look you can read at 24 px, and that is the better design for a mark that
  lives at 20 px beside a line of text.
- **Listening looks lower without a caret (0.55, was 0.45) and its light is 0.32 (was 0.25)**, so
  at 24 px its eyes sit a pixel lower than idle's and its halo shows.
- **Away is a turned head**, not just shut eyes: the face slides round toward the curl (+40),
  the two eyes come 20 units closer together, the shoulder turns with it (`twist` +4: the top
  leans 7°, the base 3°), and the curl turns with the face (1.3). *Round 3:* its lids are two
  clean, slightly upturned lines (sag +2.5) of the normal stroke, 0.9 and 0.78 wide, set 8 units
  high (asleep's sit low): the slide, the twist and the curl carry the turn. Round 2's far eye at
  0.57 and sag −3 shrank to a 3 px squiggle, a glitch or a smirk.

*Round 3:*
- **Content is the cheeks coming up** (1.4): open eyes, `squint` 1, a flat-bottomed dome a
  quarter shorter than idle's, under a relaxed brow (lower, its arch flattened by 14). Round 2's
  upper lids at 0.72 under idle's arched brow read as skeptical, not "all caught up".
- **Working looks down and to the right, at the work**: the page it reads is below and right
  (3.2 `read`: lines from (−0.35, 0.05) to (0.7, …), 0.16 apart), and still it rests on (0.2, 0.3).
  Thinking looks up and to the left, so the two never share a cell, even at 16 px. *The trade:*
  the executing art's eyes look straight ahead; at 96 px working's settled eyes now sit about
  1 px down and right of it, its brow and face slide still the art's.
- **Sorry sinks with its foot planted**: squash +0.033 and no body.y (round 2's +3 moved the
  foot), on the `sink` spring.

### 3.2 Each mood: what loops, and how it reads at 24 px

Breathing, blinks and glances are specified in section 4; the per-mood numbers are in its tables.

**idle ("here").** The art, exactly. Loops: breathing, blinks, glances, the curl's sway, the
occasional fidget, noticing the pointer. Nothing else moves: at rest, the life is in the eyes.
*24 px:* the logo: two dark eyes, the brow as a hook, the lavender curl.

**listening** (the owner is typing). Sits up a little, brow raised, eyes on the caret, a faint
light. Loops: the eyes pursue the caret as it moves; when typing pauses for 700–1200 ms, a nod at
P 0.3 with chance 0.3, at most once per 4 s; a blink on a line jump with chance 0.35. The body
leans with the gaze (`2.5·gaze.x`°). *24 px:* eyes 1 to 2 px off-centre toward the box, the body
tipped, a faint halo.

**thinking** (a turn started, no step yet). The art's knitted brow (short, inner end up), eyes up
and to the left, a head tilt. Loops, the **ponder** script: every 1.6–3.2 s the gaze moves to one of
(−0.45,−0.55), (−0.15,−0.70), (−0.65,−0.35), (0.30,−0.55), plus up to ±0.08, as a slow drift
60% of the time (*built:* an `inOutSine` drift of 500–800 ms; `pursuit` settles in 300 ms, too
quick to read as pondering) and a saccade 40%; every 2.5–5 s the brow knits (p2.y +3 over 300 ms
`inOutSine`, back over 500 ms); every 6–12 s a "hmm" tilt (lean +1.5° over 600 ms, back over
600 ms). *24 px:* eyes high-left, the short slanted brow, slow drifting.

**working** (a step is running). The art's determined brow (outer end high, inner low), eyes a
little narrowed, the face turned down-right toward the work, the curl perked. Two scripts:
- **read** (fetching a page or filing): pages of 3–5 lines. *Round 2, steps you can see:* a line
  starts at gaze (−0.35, y) and crosses in **2 or 3 quick jumps** (50–70 ms each, even steps
  ±15%) with **200–300 ms fixations**, ending near +0.7; there it **pauses** 380–520 ms; then the
  **return sweep**, one 110 ms saccade to (−0.35, y + 0.16), with a **nod and a turn of the head**
  (`face.y` +4 and roll −1.5° in 70 ms, held to 160, back by 380 ms). The face follows each jump
  40 ms behind (5), so the head turns across the line in steps and comes back with the sweep.
  The first line's y is 0.05 (*round 3*, was −0.2 with lines from −0.55 to 0.55: the page is below
  and to the right, where the work is). After the last line: a blink with chance 0.5, and a
  400–700 ms rest looking at (0.1, 0.1). The sweep travels 1.05 of gaze: about 5.4 px at 96 px
  and 3.3 at 24.
  Round 1's 3–4 small saccades of 0.25–0.35 moved the eyes under a pixel each and read as
  jitter, and small sizes swept smoothly; now every size reads in the same steps, a pixel or
  more each at 24 px, too few to flicker.
- **do** (any other tool): gaze holds (0.2, 0.3) with micro-saccades of 0.08–0.15 every
  300–700 ms; every 5–10 s a 300–500 ms glance at the owner (0, 0).
- Both: the curl sways busier (0.6°·noise(t / 2.2 s)).
*24 px:* the brow's hard slant, and the eyes stepping across about 3 px a line.

**waiting** ("waiting on you": a card waits). The listening art: tall, eyes wide and dropped a
little under a raised brow, attention marks drawn, the light up. Loops, the **ping**: every
3.2–5.0 s for the first 30 s of waiting, 6–9 s up to 120 s, 10–16 s after that: a perk at P 0.35,
the marks re-ping, and the glow +0.1 for 600 ms. Gaze switches every 2–4 s between the dock
(chance 0.6) and the owner (0.4). Intensity eases from 1 to 0.75 between 30 s and 120 s: patient,
never nagging, never still. *24 px:* tall, wide-eyed, two cobalt marks at the top left (9), the
halo, a 1 px perk every few seconds.

**glad** (the move really landed, or something the owner asked for is done). The celebrating
art: happy arcs, no brow, the face turned left and tilted, blush up, joy marks. It is a
moment: it holds 1800 ms after the hop settles, then returns to idle by itself (T12), unless the
director sets another mood first. It never loops a hop. Loops while held: breathing only; the
glow decays 0.5 → 0.2 on `light` from +1000 ms. *24 px:* two arcs (the most legible shape Auni
has, at any size) and a 1 px hop.

**sorry** (a turn failed, a card was not sent). The sad art: both brows, inner ends up; eyes a
little lowered and looking down-left; the body sunk; the curl limp. Loops: gaze mostly at
(−0.25, 0.45); every 3–6 s it looks up at the owner (0, −0.05) for 700–1100 ms, and while it
does the brows' inner ends lift 2 units; a sigh every 7–12 s (the first 2.6–4.0 s in). *24 px:*
the only mood with two brows, low eyes, the curl drooped flat.

**asleep.** Lids shut in a soft ∪ (sag 8), brow relaxed and low, the body melted, head lolled
toward the curl, the curl hanging. No blinks, no glances, no light. Loops: deep breathing; every
15–40 s one of: a deeper breath (×1.6 amplitude, ×1.3 length, chance 0.5), a curl flick (−6°
kick spread over the chain, 0.3), a settle (squash +0.008 and lean +0.6° over 2 s, 0.2; at most two
stack, cleared on wake). No "z" letters. *24 px:* two ∪ lines, a squat body, the curl hanging.

**content** (nothing waits: "All caught up"). *Round 3:* the cheeks up under open eyes (a
flat-bottomed dome a quarter shorter than idle's, 1.4), a relaxed brow, warm blush, settled.
Loops: slow blinks, slow glances (6–12 s), fidgets. Dozes like idle. *24 px:* eyes a pixel
shorter than idle's, flat below; it is only used at 72 px.

**away** (focus is in a private field). The head turns toward the curl side: the face slides
round, the two eyes closer together, shut as clean slightly upturned lids set high (round 3),
brow up, a little bashful blush, and the shoulder and the curl turning with it (round 2). Loops:
breathing, the curl's sway, and every 6–10 s a brow twitch (up 2 units for 300 ms). The eyes
never open in this mood. *24 px:* two short lines high at the right of the face (asleep's sit
low and centred), the face off-centre, a pixel of body still beyond them.

---

## 4. The behaviour scheduler

One per instance, run on the instance's clock and seeded random source. It owns the loops;
moods only choose their settings. Layers, added in this order: mood pose (springs), behaviours,
one-shot reactions (section 7), the hold layer (section 8), then gaze resolution (section 5).

### 4.1 Blinks

A blink: close 65 ms (`inQuad`), closed 35 ms, open 120 ms (`outCubic`): 220 ms. It drives
`blinkOpen` 1 → 0 → 1 as a curve, never a spring, so a lid never overshoots. It ends exactly at the
mood's `eye.open`. Follow-through: during a blink the brows dip 1.5 units and `face.y` +1
(kicks on their springs).

| Mood | Interval | Double | Other |
|---|---|---|---|
| idle | 2.8–6.0 s | 0.18 (triple 0.02) | |
| listening | 3.5–7.0 s | 0.12 | blink on a caret line jump, 0.35 |
| thinking | 3.0–6.0 s | 0.10 | long blink 0.25: closed 140 ms |
| working | 2.5–5.0 s | 0.15 | moved to the next line return if one comes in the last 30% of the interval |
| waiting | 3.0–6.0 s | 0.20 | none while the hold's p > 0.05 |
| glad | none while smile > 0.5 | | |
| sorry | 4.0–7.0 s | 0.08 | long 0.30: closed 200 ms, open 180 ms |
| content | 4.0–8.0 s | 0.25 | slow: close 110, closed 90, open 220 ms |
| asleep, away | none | | |

A double blink's second blink starts 120–160 ms after the first ends. No scheduled blink within
250 ms of a reaction that changes the eyes (flinch, wink, the hold's ready). Forced blinks: in
the transitions that list one, on 40% of saccades larger than 0.6, and at the end of a page in
`read` (0.5).

*Round 3, blinks keep out of the performance:*
- **A mood change is the eyes' to act.** No blink of Auni's own habit (one due, a double's
  second, a long saccade's, a page's end) starts in the first 600 ms of a transition; a
  transition that lists one (T4, T16, T19) plays it itself. A habit blink still closing as the
  mood changes turns back and opens (60–120 ms, from where the lids are). Round 2 let one fire
  40 to 100 ms into T5, which says "no blink".
- **On the way to happy, a blink under way is folded in** (1.4): the lids go on to shut from
  where the blink has them, then into the arcs; never shut, half, open, half, shut, arc. T12 then
  starts its route at once.
- **No habit blink during a body reaction** (nod, hop, perk, flinch, shake, sigh, commit,
  relief): it is due again 300 ms after.
- **The next blink counts from the last of a double**, the gap the owner sees, so no two gaps in
  a row are alike.

### 4.2 Saccades and glances

- **Micro-saccades** while fixating anything for over 400 ms: every 0.5–1.4 s, a jump of
  0.03–0.07 in a random direction, 40 ms. Sizes ≥ 32 px only.
- **Glances** (idle and content only, and never while a lookAt or the pointer is active). *Round
  4:* every glance is a saccade, out and back, however small: a glance is a look at something
  still, and eyes fix a still thing with a jump. Round 3's small ones went out on `pursuit`, and
  a side glance's return slid back over 300 ms (the judges: "the return looks like a slow slide").
  idle every 3.5–8 s, content every 6–12 s. *Round 3:* a glance due mid-breath waits for the
  pause after the out-breath 0.6 of the time (40–200 ms into it), so the eyes move between
  breaths as well as during them. Kinds: small move of 0.15–0.35 (chance 0.55); a side
  look to ±(0.5–0.8) held 0.3–1.4 s (*round 5*, the bible's `u^1.5`, so most are under 0.7 s; was
  0.8–1.8 s evenly, and the eyes sat parked) then back (0.30); an up-glance to gaze.y −0.5 held
  0.35–0.9 s (was 0.6–1.2)
  (0.15).
- **Noticing:** in any awake mood, when the pointer comes within 1.5× Auni's size of its centre,
  a 500–700 ms glance at it, at most once every 8 s. It never interrupts a scripted gaze for
  longer than that.

### 4.3 Breathing

*Round 2:* round 1's breaths were 3.4–4.4 s with a fixed shape, and the crown rose on a beat you
could count about every 3.5 s. Now each breath draws its own length T **evenly** from a wider
range (not `u^1.5`: favouring the short end gave the beat back), its amplitude A ±20% around the
mood's, and its own shape: in `in ± 0.04`, out `out ± 0.03`, the rest what is left. Now and then
(`still`) a breath ends in a moment of stillness after the out-breath. The curve: in for `in·T`
(`inOutSine`, 0 → 1), out for `out·T` (`1 − smoothstep`, 1 → 0), rest at 0. In is always slower
than out. *Round 2:* the out-breath was `outQuad`, which leaves the top at full speed: a kink at
every breath's peak, which is what made the beat visible. Applied as: `squash −= A·b` (taller on
the in-breath), `body.y −= 110·A·b`, and when glow > 0.3, glow `+= 0.04·b` (the light breathes
too). The curl follows by inertia (1.3), its tip trailing the crown by about 100 ms on a deep
breath (round 3: it feels the crown, not just the body's offset). The recorder draws 30 s of idle
breathing for three seeds (`breath.png`), with ticks where each breath, gaze move and blink
starts.

*Round 3:* round 2's draws still gave two near-alike rises in a 9 s sample. Now **length and
depth are drawn on their own**: the depth ±30% (was ±20%), and the length **answers the last
one three times in four**, a long breath after a short (from the far 45% of the range) and a
short after a long; otherwise drawn evenly. **A still moment follows a long breath only**, at
twice the table's chance, so a short breath stays short. Any few seconds show a short breath and
a long one.

| Mood | T | A | in / out / rest | Still: chance, length | Deeper breath |
|---|---|---|---|---|---|
| idle | 2.8–5.6 s (*round 3*, was 3.0–5.2) | 0.012 | 0.56 / 0.36 / 0.08 | 0.2, 0.6–1.6 s | every 5–9 breaths: ×1.5 A, ×1.25 T |
| listening | 2.8–4.2 s | 0.010 | 0.55 / 0.38 / 0.07 | 0.1, 0.4–1.0 s | |
| thinking | 3.6–5.2 s | 0.010 | 0.60 / 0.34 / 0.06 | 0.2, 0.6–1.6 s | |
| working | 2.8–4.2 s | 0.009 | 0.55 / 0.38 / 0.07 | 0.1, 0.4–1.0 s | |
| waiting | 3.0–4.6 s | 0.011 | 0.56 / 0.36 / 0.08 | 0.1, 0.4–1.0 s | |
| glad | 2.8–4.0 s | 0.014 | 0.55 / 0.38 / 0.07 | 0.1, 0.4–1.0 s | |
| sorry | 4.0–5.6 s | 0.012 | 0.58 / 0.34 / 0.08 | 0.2, 0.6–1.6 s | plus the sigh |
| asleep | 4.6–6.6 s | 0.026 | 0.50 / 0.35 / 0.15 | 0.2, 0.6–1.6 s | see asleep's loops |
| content | 3.6–5.4 s | 0.013 | 0.58 / 0.36 / 0.06 | 0.2, 0.6–1.6 s | every 5–9 breaths |
| away | 3.0–4.6 s | 0.010 | 0.56 / 0.36 / 0.08 | 0.1, 0.4–1.0 s | |

### 4.4 The curl's own life

*Round 5:* the curl rides the breath: it lifts 90° × the breath's stretch (about 1° on an idle
breath, 1.5° on a deep one), and its springs make it trail the in-breath.

The rest angle gets `0.8°·noise(t / 6.5 s)` in idle, listening, waiting, content and away;
`0.6°·noise(t / 2.2 s)` in working; `0.4°·noise(t / 9 s)` asleep; none in sorry. `noise` is
seeded 1-D smooth value noise in −1..1 (cubic interpolation between random knots), never a sine.

### 4.5 Fidgets (idle and content)

Every 14–30 s, one of: a weight shift (squash +0.015 over 220 ms, back over 500 ms, with lean
±0.8°, chance 0.40); a brow twitch (brow up 4 units for 400 ms, 0.25); a slow blink (0.20); a curl
flick (−5° kick, 0.15). Never the same kind twice in a row.

### 4.6 Doze and wake

- **Input** means pointer movement over 4 px, a key, a press, a wheel, window focus, or the
  tab becoming visible.
- **Drowsy** at 90 s without input, only from idle or content: `eye.open` 0.8, blink opening
  200 ms, breathing 4.4–5.0 s.
- **Doze** at 120 s without input, or on return to a tab hidden for over 300 s: transition T16
  into asleep. A tab hidden that long snaps to asleep while hidden (nobody sees it) and plays the
  wake (T17) 250 ms after it becomes visible, so the owner sees Auni wake for them.
- Never dozes while thinking, working, waiting, sorry or glad: those say what the agent is doing.
  Listening with no typing for 120 s goes to idle first.
- **Wake** on any input while asleep from a doze: T17, then idle, eyes on the pointer when its
  position is known. An asleep that the director chose (the tab bar with nothing waiting) is
  left to the director.

### 4.7 Arbitration

- One body reaction at a time (nod, hop, perk, flinch, shake, sigh, commit, relief): a new one
  waits if the current one has under 150 ms left, otherwise the current one's envelope fades out
  over 80 ms while the new one starts.
- An eye reaction (wink) may overlap a body reaction.
- Calm caps: at most one hop per 4 s; no ping more often than every 3.2 s; lean never past 8°.

---

## 5. Gaze

`gaze` is a 2-D direction in −1..1. One gaze value moves three things, in this order:

1. **Eyes** inside the face: `(16·gx, 10·gy)` units (*round 2*, was `(10, 7)`: 2 px at 96 px and
   under 1 at 24, so working's reading, the glances and the look-around barely registered). The far
   eye (opposite the look) moves `6·|gx|` units more toward the look and narrows to
   `1 − 0.10·|gx|`; both narrow to `1 − 0.16·|gx|`. They are on a round head.
2. **Head:** `face.x/y` toward `(9.6·gx, 6·gy)`, 60% of the eyes' reach, on `gazeHead`, its target
   updated **40 ms after** the eyes start. Brows also lift `2.5·gy` (up when looking up).
   Under 64 px a gaze reaches further (section 9, `gaze reach`): the eyes and the face both go
   that many times as far (the face's extra share drawn with the eyes).
3. **Body:** listening and waiting lean `2.5·gx`° and `3·gx`° on `body`, 80 ms after the eyes.

**Eyes lead, the head follows, the body last.** (In a mood change it's the other way round:
section 6.)

- **Saccade** (any jump of 0.35 or more, or any scripted jump): duration
  `clamp(50 + 60·|Δg|, 50, 140)` ms, `outQuart`, no overshoot.
- *Round 4:* **coming back is a saccade.** When what had the eyes lets go (a glance, the caret,
  the pill, the pointer) and they return to what they looked at before, they jump back to it,
  unless they are already within 0.05 of it. Following is only for a target that moves.
- **Pursuit** (a target moving under 1.5 units/s in jumps under 0.35): the eyes follow on
  `pursuit`, no saccade.
- **Point to gaze:** `apps/web/components/brand/gaze.ts`: `gaze(dx, dy, 240)` from Auni's centre
  in CSS px, then `gaze.y × 0.8`, clamped to y −0.8..0.9.
- **Pointer:** only with `follows`, a fine pointer and motion allowed. Released 2.5 s after the
  last move, or when the pointer leaves the window: saccade back to the mood's rest gaze.
- **Caret:** the composer calls `lookAt` with the caret's rect centre on every input and
  selection change. Typing moves it in small steps (pursuit); a new line or a jump is a saccade,
  with a blink 0.35 of the time when the jump is over 0.6.
- **A target element** (the dock, the pill, the `auni pair` command): `lookAt` its rect centre,
  re-read on scroll and resize each frame while active.
- **Priority:** (1) a reaction's scripted gaze (look-around, the hold's pill, flinch); (2) the
  mood's script (ponder, read, do, sorry's down, asleep, away); (3) lookAt; (4) the pointer;
  (5) glances. Noticing (4.2) may cut into (2) to (5) for one glance.

---

## 6. Transitions

A mood change never swaps: each channel group moves to the new pose at its own time, on its own
spring. **In a mood change the body leads, the curl lags and overshoots, the eyes and brow come
a beat later.**

```
 ms   0    60   90   150  200  240        600              1100
      |----|----|----|----|----|----------|----------------|
 marks out (A)
 light ===================================================> (light, 700 ms)
 anticipation |=90=|
 body               |===== body 480 ===== settles ~570
 curl               |~~~~~~~ lags, overshoots ~~~~~~~~~~~~~ settles ~1100
 eyes                    |== face 300 == settles ~450
 brow                         |=== brow 360 === settles ~560
 marks in (B)                      |M|M|M|
```

### 6.1 Default (any pair not listed below)

1. **t0:** the old mood's marks draw off; brow R draws off to its inner end (180 ms, `inQuad`) if
   the new mood has none; glow and blush targets move (on `light`).
2. **t0–90, anticipation**, only for a big body change (|Δsquash| ≥ 0.015, |Δbody.y| ≥ 4 or
   |Δlean| ≥ 2.5°): the body moves 20% of the change the opposite way (`outQuad`, 90 ms). Without
   it the next step starts at t0.
3. **t90:** body targets (squash, lean, body.x/y) and the curl's rest angle switch.
4. **t150:** eye targets switch (size, offsets, open, squint, face slide and roll). If the rest
   gaze moves by 0.25 or more, a saccade at t150. If smile or shut changes, the route rule (1.4)
   starts at t150.
5. **t200:** brow L's shape switches; brow R draws on from its inner end if the new mood has it
   (200 ms, `outCubic`).
6. **t240:** the new marks draw on.
7. The new mood's loops start at t600; its first blink no sooner than t800 (unless the
   transition blinks).

### 6.2 The transitions the product uses

**T1 idle → listening** (focus in the composer, or the first key). Attention, so the eyes lead:
t0 saccade to the caret; t40 brow up; t60 face follows (`gazeHead`); t80 body rises, no
anticipation; glow to 0.25 from t0. Settled by 600 ms.

**T2 listening → idle** (blur, or no typing for 8 s). t0 saccade to rest; t60 face; t100 body
settles; t140 brow down.

**T3 listening → thinking** (the owner sends). t0 nod at P 0.6 (it heard you). t300 the eyes
**drift** (not a saccade) to (−0.45, −0.55) over 420 ms, `inOutSine`; t360 brow knits; t380 body
leans +3°, no anticipation (the nod's rise serves). Settled by 1100 ms.

**T4 idle → thinking** (a turn starts without the owner typing). t0 a blink; the rest gaze
switches while the lids are shut (t60); the eyes open at t160 already looking up-left. t90 body,
t120 brow.

**T5 thinking → working** (the first tool call). t0–70 anticipation squash +0.01 (`outQuad`): "got
it". t60 saccade down to the first line, (−0.35, 0.05) (*round 3*). t70 body. t120 brow drops into its slant.
t150 squint and face slide. The curl flicks to −4° and overshoots on the chain. No blink. The
script starts at t400.

**T6 working → working** (a new step). A tick (nod at P 0.35); `read` restarts at line one with a
saccade, blinking 0.5 of the time.

**T7 working → thinking** (between steps). Default, with the eyes drifting up over 420 ms instead
of a saccade.

**T8 working → idle** (the answer streams). t0 saccade to the owner (or the pointer). t70 brow
relaxes. t110 body settles with an exhale: squash +0.01 for 150 ms, then to 0 on `squash`. Each
streamed block that lands: a nod at P 0.5, at most one per 1200 ms and three per answer.

**T9 any → waiting** (a card docks). The perk is built in:
- t0–100 anticipation: squash +0.02, body.y +3 (`outQuad`).
- t60 saccade toward the dock.
- t100 body switches with kicks (squash velocity −0.6/s, body.y velocity −120 units/s): the
  stretch overshoots to about −0.042 and settles.
- t140 eyes widen with a size kick of +2.2/s: peak about 1.11, settling at 1.07.
- t160 brow up. t220 attention marks draw on (M2, M1, M3).
- Glow to 0.55 from t0. The curl swings to −8°, overshooting to about −12° near t500.
- Settled by 900 ms. A second card while waiting is a perk (P 0.6) with a re-ping.

**T10 waiting → the hold.** Section 8.

**T11 release at full → commit → working.** Commit (7.9), then the default to working with no
anticipation: the move is sending.

**T12 working or waiting → glad** (the move landed). The hop at P 1 starts at t0.
- t0–110 the crouch brings the cheeks up (7.2).
- t40 eyes OPEN → SHUT (70 ms); t110 SHUT → HAPPY with the takeoff (180 ms, `outBack(1.3)`).
  *Round 3:* if a blink is under way at t0, the route starts at once from where its lids are
  (4.1).
- t80 brow L shrinks away into its thickest point (200 ms, `inOutSine`).
- t110 face slide and roll to glad (`face`, `gazeHead`).
- *Round 2:* t300, past the top of the hop, the curl lets go of waiting's perk for glad's. With
  free fall out of the curl's inertia (1.3) it trails the takeoff, rides the fall, and the landing
  swings its tip down after the body has planted: at 60 fps the body touches down on one frame,
  the squash peaks two frames later, the curl's tip reaches its lowest 8 to 9 frames after
  contact and comes back about 4° past its rest. Body contact, the squash, the curl's extreme
  and its rebound each fall on their own frames. The judges asked for "3 to 5 more frames" of
  curl; the curl's springs (620–770 ms) take 8, and I kept the springs: more follow-through, not
  less, and a stiffer curl would twitch in every other mood.
- Blush up from t0. Joy marks draw on at t260, the top of the hop. They draw off at t1400.
- Glow to 0.5, decaying to 0.2 from t1000.
- Holds until 1800 ms after the hop settles (about t2600), then T13.

**T13 glad → idle.** t0 eyes HAPPY → SHUT (140 ms) and closed for 40 ms; t180 SHUT → OPEN
(180 ms). t60 face slide and roll back. t80 squash back (`squash`). t160 brow L grows back out of
its thickest point (220 ms, `outCubic`). Blush and glow on `light`.

**T14 waiting → idle** (Declined, or the card went). If a hold happened, the relief beat (8.4)
first; then the default, with the marks drawing off at t0.

**T15 any → sorry** (the turn failed, a card was not sent). *Round 3: the body says sorry with
the face.*
- t0 flinch (P 1, let go at 110 ms, 7.4): the crown drops about 4 px at 96.
- t110–200 the body catches itself (the flinch let go on the old mood's springs).
- t170 the body gives way: sorry's pose on `heavy` and `sink`, the crown sinking 3% of the
  body's height (about 2.4 px at 96) by about t350, the foot planted (sorry has no body.y).
- t180 brow L tilts to sorry; t200 brow R draws on from its inner end (*round 5:* 240 ms,
  `outQuad`, so it is seen growing for a tenth of a second and more; `outCubic` over 200 ms went
  from a short stroke to nearly all of it in two frames).
- t220 gaze drifts down-left over 380 ms (`inOutSine`). t250 eyes.
- *Round 5:* the fall starts at t320, once the crown has nearly stopped, its stiffness × 3 for
  140 ms then back to sorry's by t880, and sorry's curl hooks further (`[0, 1.5, 10]`, was
  `[0, 1, 8]`): the tip is 0.3 px below the crown at +350 and 5 px by +550 at 96 px, a little past
  by +650, then it hangs. Three beats you can see apart: the wince, the body, the curl.
- *Round 4:* t270, a beat behind the crown, the curl goes limp **and falls**: for its first
  160 ms its stiffness is × 2.6, easing back to sorry's own by t580 (`inOutSine`), so the tip
  drops quickly, under its own weight, after the crown has stopped (about 0.5 px below the crown
  at +300, 4 px by +550 at 96 px), overshoots a little and hangs soft. Round 3's tip sagged evenly
  from +350 to +800 and read as stuck to the crown.
- t270, a beat behind the crown, the curl goes limp: its tip hooks down about the notch
  (`[0, 1, 8]`), the overhang and the notch kept, and is still sagging at t450 when the crown has
  settled. Round 2 dropped it at t560, so from +300 to +900 neither the crown nor the tip moved
  much and the face said sorry before the body did. (Round 1 dropped the whole curl at t250 into
  a hanging ear; the joints on the underside keep this one a hook.)
- t620 shake at P 0.7 (600 ms).
- Glow to 0 and blush to 0.9 from t0. The first sigh 2.6–4.0 s in.

**T16 idle or content → asleep** (doze). About 5 s, three stages:
- **Drowsy, 0–1200 ms:** lids lower to 0.55 (`inOutSine`); brow relaxes toward asleep's; a slow
  blink at 300 ms (close 220, closed 300, open 400 ms to 0.55).
- **Nodding off, 1200–3600 ms:** body sinks (squash to 0.03 over 1400 ms, `inOutSine`), lean to
  +3°, face slides down. *Round 2:* **one try to stay awake** breaks the long half-lidded hold:
  at 1650 the lids come back up to 0.86 (250 ms, `outQuad`), the brow lifting 3 with them, hold
  150 ms, and lose: down to 0.5 by 2450 (`inOutSine`). Then at 2600 the head dips (`face.y` +4
  over 300 ms) and catches itself (`face.y` −2 and lids back to 0.65 over 250 ms, held 400 ms).
  Once.
- *Built:* in the dip the lids droop to 0.38 (300 ms, `inOutSine`) before they catch back to 0.65;
  "lids back" needs somewhere to come back from.
- **Asleep, 3600–5000 ms:** lids close (0.65 → 0 over 700 ms, `inOutSine`, sag to 8); curl
  stiffness drops to 0.55 so its tip hooks down toward asleep's `[0.5, 1.5, 12]` with a soft
  bounce; breathing deepens over
  three breaths to asleep's; glow and blush down.

**T17 asleep → idle** (wake). About 1400 ms (*in the app*, was 1100: the judges found the stir to
open, 0.4 s, too quick to read as waking, the curl's spring-up hidden in the body's, and no
"looks at the owner" beat):
- **Stir, 0–420 ms:** a slow deeper in-breath (stretch −0.02 by 380, held to 480); the curl
  twitches (−4° kick).
- **Eyes, 420–800 ms:** lids flutter open, the right a frame (20 ms) behind the left: to 0.4 by
  550 (`outQuad`), back to 0.2 by 640 (`inQuad`), fully open by 800 (`outCubic`). They open
  looking low, (−0.1, 0.45), where a head that was asleep has them.
- **Up, from 560 ms:** body pops up: squash to −0.03 over 160 ms (`outCubic`), then released to
  `squash` toward idle's 0 (it wobbles).
- **Curl, from 660 ms,** a beat behind the body: curl stiffness back to 1 and a −6° kick, so it
  springs from asleep's hook past rest, visibly, and back.
- **Hello, from 820 ms:** a saccade up to the owner (0, −0.05), or the pointer, and it holds there;
  brow up 4 units for 400 ms, then to idle; at 950 ms a perk at P 0.4.
- **1250 ms:** a blink, as eyes just open do (0.45 s after they opened). **1400 ms:** the mood's
  habits begin.

**T18 the opening** (core starting). Asleep, still, for the first 800 ms; then T17; then, 1500 ms
into it, thinking at intensity 0.5 (T4, whose blink makes the wake's a double) until core is
ready; then the default to idle. *In the app:* the opening thinks whenever it is shown (asking who
the browser is, or core starting): both are core not having answered yet.

**T19 idle → content.** Default, with a slow blink at t150.

**T20 listening → away** (focus enters a private field). t0 eyes close to away's lids (sag
+2.5, round 3) in 90 ms; t40 the face slides to (+44, −4) and rolls −4° (`gazeHead`), narrowing to 0.72;
t60 body leans +5°; t100 brow lifts; blush up. Settled by 600 ms. The eyes are shut before the
face moves, so it never looks at the field.

**T21 away → listening** (focus leaves the private field). t0 face slides back; t200 brow down;
t250 eyes open (SHUT → OPEN, 180 ms), only once the face is back.

**T22 sorry → idle** (a retry, or a new turn after the failure). t0 brow R draws off to its inner
end (180 ms, `inQuad`); t0 saccade to the owner; t60 brow L back to idle; t100 the body recovers on
`body` (not `heavy`) with no anticipation: a stretch of −0.012 for 200 ms, then 0; curl stiffness
back to 1 at t100, so it springs up from sorry's hook past rest and settles. A new turn goes
on into T4 from here.

---

## 7. One-shot reactions

Additive layers over the mood. Each offset is an envelope (a curve over time) added to the
channel; "released to a spring" means the offset's current value becomes that spring's
displacement and it springs to 0. Each lists its beats at P = 1; scale offsets by P and keep the
timings. Nothing snaps back.

### 7.1 Nod (acknowledge)
- 0–60 ms: `face.y` −2 (the head lifts first), `outQuad`.
- 60–190 ms: `face.y` +8 (× the size's `gesture`, section 9: *round 3*, so the eyes move a pixel
  or more at 24 px); from 90 ms `body.y` +2.5 and squash +0.012; brows +2; `eye.open` × 0.88;
  `inOutSine`.
- 190–460 ms: released to `face` and `body`; a 1 to 2 unit rise past rest comes from the springs.
- The curl droops 2–3° by inertia, then flicks back. Cooldown 700 ms.
- Uses: P 0.6 when the owner sends, 0.5 per streamed block, 0.35 as a step's tick, 0.3 while
  listening.

### 7.2 Hop (the move landed)
- 0–110 ms, **crouch:** squash to +0.06, `body.y` +3 (`outQuad`); the eyes squeeze from below,
  the cheeks coming up to `squint` 0.6 and back by 260 ms (*round 3*; an upper lid here read as
  suspicion just before joy), unless the smile is already rising; the curl dips about +6° by the
  chain.
- 110 ms, **takeoff:** squash to −0.07 over 50 ms (`outQuad`); a ballistic rise under gravity
  3000 units/s². *Round 2:* **45 units high** (was 35: 7 px at 96 read as a stretch, not a jump),
  `v = √(2·3000·45) = 520` units/s, **apex at 283 ms**, then **a 36 ms hang** at the top before
  it falls, **landing at 492 ms**.
- **In the air:** the stretch relaxes to −0.02 by the apex, held through the hang, and −0.03
  falling. The curl trails the takeoff (about +8° at the tip) and rides the fall: free fall is left
  out of its inertia (1.3), so it no longer floats up flat as it comes down.
- 492 ms, **landing:** squash to +0.07 over 40 ms (`outQuad`), then released to `squash`, which
  wobbles twice (16% overshoot) and settles by about 780 ms. The curl's tip swings down after
  the body plants and settles by about 1300 ms (T12).
- **Shadow** (*round 2*, so it reads as leaving the floor): width × (1 − 0.45·h), height ×
  (1 − 0.3·h), opacity × (1 − 0.6·h), `h = air/45`, where `air` is how far the reactions have
  lifted the body (not the mood's own pose: waiting sits tall, it doesn't fly).
- Height ∝ P, airtime and hang ∝ √P. The calm cap: one per 4 s. It plays only for a move that
  really landed (8.3).

### 7.3 Perk (something new for the owner)
- 0–80 ms: squash +0.012 (`outQuad`), the anticipation.
- 80–200 ms: squash to −0.035, `body.y` −7, eye size +0.08 (`outCubic`); brows −6 from 120 to
  240 ms; glow +0.15 (`light`, for 600 ms).
- 200–260 ms: held.
- 260–700 ms: back to the mood (`inOutSine`); the squash offset is released to `squash`, so it
  wobbles once. Cooldown 1200 ms.

### 7.4 Flinch (failure)
- 0–60 ms, no anticipation (the flinch is the reaction): squash +0.04, `body.y` +3, `body.x` −4,
  lean −2°; brows 10% thicker. *Round 4:* **a wince**: the eyes squeeze shut (`outQuad`), their
  lids pulled flat (sag −4.5 from the mood's, a tight line), and both brows' inner ends pulled up
  6 units. Round 3's lids came down to 0.2 open, a flat-topped half moon under working's slanted
  brow: it read as a smirk.
- 60–110 ms: held (*round 3*, was 150: so the body catches itself before it gives way in T15).
- 110–450 ms: released on `body` and `face`; lids reopen from 150 ms over 220 ms (`outCubic`),
  the squeeze letting go by 300 ms.
- The curl gets a kick of +5° (shared over the chain, 1.3): it whips down and swings back.
  *Round 2:* +40°/s on every segment threw the whole curl down. Cooldown 1500 ms.

### 7.5 Shake (a small "no, sorry")
`face.x(t) = 6·P·g·e^(−t/220 ms)·sin(2π·t/300 ms)` for t in 0..600 ms, `g` the size's `gesture`
(section 9, *round 3*). `body.x` takes 0.4× of it and
lean 1.2°·P× of its shape, both 30 ms late. The eyes ride the face. The curl gets the sideways
kicks and wobbles until about 1000 ms. The gaze stays down.

### 7.6 Sigh
- 0–700 ms, **in:** stretch −0.025, `body.y` −3, `eye.open` +0.05, brows' inner ends up 2
  (`inOutSine`).
- 700–760 ms: held.
- 760–1500 ms, **out:** squash to the mood's +0.03, `body.y` +3, lids to 0.75, the curl droops +6°
  120 ms behind (`outQuad`, falling quickly then easing); glow −0.1.
- 1500–2100 ms: back to the mood on `body`.

### 7.7 Wink (rare and playful; never in sorry, never beside money)
- 0–90 ms: eye R OPEN → SHUT; 90–150 ms: SHUT → HAPPY (a smiling close, not a flat lid).
- Meanwhile: eye L squint 0.15 (*built:* no smile: 0.2 of HAPPY blended straight onto an open
  eye breaks the route rule of 1.4, and read as a lopsided squint); face roll +4°; lean +1.5°; brow L up 5; blush +0.2;
  a −4° curl kick.
- Held 380 ms. 530–800 ms: eye R back through SHUT to OPEN; the rest back on its springs.

### 7.8 Look around (page not found)
- t0 saccade left (gaze −0.85), the head 40 ms later (`face.x` −14 × `gesture`, lean −2°); held
  520 ms.
- Saccade right (+0.85), the head after; held 600 ms.
- A blink, then a saccade to the owner (0, 0); brow L up 4; lean +3°; held 800 ms.
- About 2400 ms in all, then idle.

### 7.9 Commit (released at full)
- 0 ms: the light already full from the hold; it decays from here on `light`.
- 0–160 ms: a "yes" blink (close 60, closed 20, open 80 ms) with squash +0.02 and `face.y` +3 (a
  nod in miniature).
- 160–320 ms: back up on `body`. The hold layer releases on `body` (8.3).
- If the move lands at once, T12 starts at 160 ms and this nod becomes the hop's crouch.

---

## 8. The hold

The owner presses the ink pill; cobalt fills it in 500 ms (Halo). Auni sits beside the sheet,
never on it, and holds its breath with the owner.

### 8.1 What progress p does

`p` is the pill's fill, 0..1, every frame, following the finger with no easing. `pₛ` is `p` through
the `hold` spring (about 60 ms behind). All of these add to the mood (normally waiting):

| Channel | At p | Notes |
|---|---|---|
| `body.y` | +5·pₛ (+7 if the pill is straight below) | leans in |
| squash | +0.02·pₛ | gathers itself |
| lean | base 1.5°·pₛ, top 3.5°·pₛ toward the pill's side (0 when the pill's centre is within 0.2 × Auni's size of straight below), × √`gesture` (section 9, *round 4*) | *round 2:* the crown leads and the base stays planted; *round 4:* the crown moves 2 px at 24 px at full (was 1.4), and steps on at a quarter, a half and full |
| `face.x`, `face.y` | 4·pₛ toward the pill, +4·pₛ | |
| `eye.size` | +0.12·pₛ (+0.15 under 32 px, *in the app*) | wide |
| `body.x`, `body.y` (*in the app*) | toward the pill by `reach`·pₛ CSS px: 2.5 under 32 px, 0 above | a 20 px Auni comes to the pill |
| grow (*in the app*) | 1 + 0.15·pₛ about the body's middle (299, 300), under 32 px | it rises to the moment |
| marks (*in the app*) | attention marks drawn × (1 − pₛ): they draw back as the fill rises; on release they stay back, and come back 420 ms after a relief | the yes is in by full; nothing asks any more |
| gaze | locked on the fill's leading edge: `x = pill.left + p·pill.width`, at the pill's middle | the eyes follow the cobalt as it fills |
| brows | −6·pₛ, and `c.y` −3·pₛ more | raised, expectant |
| curl | −8°·pₛ; stiffness × (1 + 0.6·pₛ) | tense |
| glow | max(mood's, 0.55): waiting's, and no more | *round 4:* the edge stays as it is |
| light | p, no lag | *round 4:* **the one light rises inside Auni**: a broad soft light behind its face (10.1), so Auni brightens from within as the pill fills. Round 3 lifted the copies of the glow near the edge, and at full in the light look it read as a cobalt outline, not a light; at 24 px, where the glow has no room, the hold barely showed |
| breathing | amplitude × (1 − pₛ) | holds its breath |
| blinks | none once p > 0.05 | |
| marks | 6·pₛ units in toward the head | |

### 8.2 Full (p reaches 1, before release)

At the moment p hits 1: an eye-size kick (+2.4/s: about +0.05 past, then back), the glow pulses
1.0 → 1.08 → 1.0 over 220 ms (`outQuad` up, `inQuad` down), `body.y` −3 on `hold`: ready, let go.
Then still. If held at full for over 1500 ms, breathing comes back at half amplitude.

### 8.3 Release at full

Commit (7.9). Every hold channel releases on `body` (glow on `light`). *Built:* each releases on
its own channel's spring (the body's on `body`, the face's on `face` and `gazeHead`, the brows on
`brow`); the glow's radius and core light decay on `light` from where the finger left them. Then working while the move
sends, and glad with the hop (T12) **only when it has really landed**. A hop on release alone is a
lie about money; never do it.

### 8.4 Early release (p < 1): the relief

p drains with the pill. On release:
- t0: the hold channels let go on `body`. Its bounce carries the body 1–2 units past rest:
  it lets go.
- t0: curl stiffness drops straight back to the mood's, so the stored tension swings the curl from
  about −8° past rest to +3°, then settles.
- t80: one blink.
- t120: an out-breath: squash +0.015 over 150 ms (`outQuad`), then to 0 over 350 ms
  (`inOutSine`).
- The glow falls on `light` to the mood's 0.55.
- The mood stays waiting: the card still waits, and "a card waits → waiting" (AUNI-MOMENTS)
  outranks its "released early → idle" row. After Decline, T14.

---

## 9. Small sizes

Size is the rendered CSS px of the `<Auni>` box. A size change re-renders at once, no animation.

| | L0: 64 px and up | L1: 32–63 | L2: 20–31 | L3: under 20 |
|---|---|---|---|---|
| Glow (*round 3*): copies, spread (*round 5*: 0.12 at L0) | 10, 0.12 (from 128 px: 18) | 7, 0.11 | 4, 0.14 | none: the core's first stop mixes toward white by 0.4·glow |
| The fold under the curl (*round 4*) | one shape and its shadow (10.1) | same | none | none |
| Squint reach, brow slant, gesture (*round 3*; *round 4*: gesture ×1.5 and ×1.6 at L0 and L1, squint ×1.8 at L3; *round 5*: squint ×1.9 at L2) | ×1, ×1, ×1.5 | ×1, ×1, ×1.6 | ×1.9, ×1.25, ×2 | ×1.8, ×1.6, ×2.5 |
| viewBox | `100 100 400 400` (*in the app*) | same | same | same |
| Units per px at 96 / 48 / 24 / 16 | 4.17 | 8.33 | 16.7 | 25 |
| Body | core, shade, blush, crease | same | core, blush | core only, 2 stops (section 10) |
| Curl | 3 segments, gradient, crease | same | gradient; chain ×0.8 | flat; mood angle and hop inertia only |
| Curl tip's extra hook (*round 2*) | 0 | 0 | +6° at `J3` | +9° at `J3` |
| Eye scale (about each centre, all three shapes) | 1 | 1 | 1.35 | 1.6 |
| Lid, arc stroke (units) | 9, 11 | 9, 11 | 22, 24 | 32, 34 |
| Happy arc scale, across × up (*built*) | 1 | 1 | 1 | 1.32 × 1 (*round 2*, was 0.62 × 0.9) |
| Happy arcs move apart (*round 2*) | 0 | 0 | 0 | 12 units each, as they form |
| Shut line: low, sag kept, wide (*round 2*) | 0.28, 1, 1.2 | same | 0.36, 0.7, 1.25 | 0.44, 0.45, 1.35 |
| Brow | tapered, tip 4 | tapered, tip 6 | even stroke 24, raised 10 | *round 4:* a straight square-ended line 3 px long and 1.3 px thick along its slant, raised 16; only in thinking, working, sorry |
| Brow to eye, two brows apart, fade (*round 2*; *round 4*: fade 0.55 at L0, a whole pixel to the eye at L3 so thinking's line keeps a pixel of head above it) | 1 px, 1 px, 0.55 | same | 1.5 px, 1.5 px, 0.75 | 1 px, 2 px, 0.75 |
| Marks | 3, stroke 9 | 3, stroke 12 | *move-sheet-2 r3:* none, the halo says it (1.6); drawn `unlit` (21), L3's two ticks, 24 units in | two parallel ticks of three steps on the outward diagonal, each step two pixels side by side, on the pixel grid, a pixel apart and two clear of Auni (1.6), deeper colour, 30 units in |
| Floor shadow | yes | yes | no | no |
| Gaze reach, eyes and face (*round 2*) | ×1 | ×1.15 | ×2.3 | ×2.6 |
| Micro-saccades | yes | yes | no | no |
| Breathing (*in the app*: L0 and L1 were ×1, a pixel at 96) | ×1.8 | ×1.4 | ×0.6 | off |
| Hop, squash kicks (*in the app*: L2 and L3 were ×0.6, ×0.8 and ×0.4, ×0.6) | ×1 | ×1 | ×1.5, ×1.2 | ×1.6, ×1 |
| Shake: the body's share of the face's swing (*in the app*) | 0.4 | 0.4 | 2.5 | 2.5 |
| A streamed block's nod, power (*in the app*) | 0.5 | 0.5 | 1 | 1 |
| Sorry's extra droop at the middle joint (*in the app*) | 0 | 0 | 4° | 3° |
| The hold: reach, grow, eyes, glow (*in the app*, 8.1) | 0, 0, +0.12, 0 | same | 2.5 px, 0.15, +0.15, +0.45 | same |
| Curl sway | yes | yes | ×0.8 | off |
| `read` | 2 or 3 jumps a line, fixations, a pause, the sweep back with a nod | same | same (*round 2*) | same |

Floors, checked every frame: an open eye at least 2 px wide and 3 px tall; any line (lid, arc,
mark, a brow's thickest point) at least 1.25 px, which raises the stroke (and so `sw` in 1.4) at
the small end of each tier; at least 1 px between a brow and an eye. At L3, when the face's
springs are at rest (speed under 0.5 units/s), snap each eye centre to the nearest half device
pixel so the eyes stay crisp; never while moving. *Round 2:* under 32 px, a pixel of body beyond
each eye (1.2).

*Built:* the happy arc keeps its own scale, not the eye scale. At 1.35 and 1.6 the two arcs (each
`2·25·s + stroke` wide, 99 units apart) touched and read as one "m"; at 1 and 0.62 across they keep
1.5 px and 1.4 px between them, and at 16 px they stand 0.9 tall so they stay domes, not dashes. The pixel snap assumes 2 device pixels per CSS px unless the DOM
renderer is told the page's `devicePixelRatio`.

*Round 2, drawn for the pixel grid* (the 1x cells in `stills.png`, and the recorder's checks,
13.3 and 13.7):
- **Glad keeps two domes.** At 0.62 × 0.9 they were 2.6 by 2.4 px and collapsed into the same
  dashes as asleep and away. Now each is 4 px wide and 2.5 tall, stroke and all, and they move
  12 units apart as they form so a pixel stays between them. Gemini alone thought the old arcs
  already read; Claude and GPT, and the cells themselves, said they didn't.
- **Asleep's lids sit low and shallow**: the shut line drops to 0.44 of the eye's height below
  its centre, keeps 45% of its sag and is 1.35 × as wide, so it is a low, flat line and never a
  dome or a dash.
- **Sorry's brows sit 2 px apart and clear of the eyes**, at 24 px 1.5 px from them.
- **Away keeps a column of body beyond its right eye** (1.2).
- **Waiting's and glad's marks are deeper, and a pixel clear of the curl** (1.6).
- **Idle, listening and content never share eye pixels**: listening's eyes sit a pixel lower
  (5 and 9), content's are lidded (1.4).
- **The tip hooks a few units further down** (6° and 9° at `J3`), so the drop-with-a-curl
  silhouette survives at a glance.
- **A gaze reaches 2.3 × at 24 px and 2.6 × at 16**, eyes and face both: listening sits a pixel
  toward the caret, thinking a pixel up and a pixel left, the read sweep travels 3 px.

What each mood keeps at L3 (16 px), so none turns to mush: idle (eyes, curl), listening (eyes off
centre, low), thinking (eyes high-left, a short brow), working (the slanted brow, eyes stepping),
waiting (wide eyes, two crisp marks, the perk), glad (two domes, two crisp marks, the hop), sorry
(two brows, the curl's tip hooked), asleep (two low flat lines, squat), content (eyes a pixel
shorter, flat below), away (two short lines high on the right, body beyond them). *Round 3:*
working at 16 px looks down and right under a brow falling steeply to the right; thinking up and
left under one rising: `brow slant` makes a brow's slant 1.6 × as steep there.

*Round 3, what grows at small sizes, and why:* a gaze's reach already did (round 2); now also a
squint (content's eyes a pixel shorter at 24 px), a brow's slant (thinking's and working's
brows a pixel apart at each end) and a gesture's travel: the nod's face drop and the shake (8 and
6 units, about 1.5 px at 96 and under half a pixel at 24) go × 2 at L2 and × 2.5 at L3, so "it
heard you" moves the eyes 1.2 px at 24 px. The calm caps hold (the shake leans 3° at most).

*Round 4, the quiet moods at 24 and 16 px:* the judges found idle, listening and content one cell
at 16 px, and asleep and away nearly so.
- **Listening looks at the box it sits over** without a caret, (−0.15, 0.8) (was (0, 0.55)): its
  eyes sit low and a little left, about 2 px below idle's at 24 px. At 96 px that is a look down
  at what the owner types, as listening is.
- **Content's cheeks come up further** at small sizes (squint reach 1.7 and 1.8): its eyes are
  flat-bottomed and more than a pixel shorter than idle's at 24 px, still open.
- **Away's lids sit higher and further round** (the face +44, −6; the eyes 12 up, was 8), and
  **asleep's head lolls lower** (face +10, was +8): at 24 px their lids are two rows apart, away's
  to the right.
- **At 16 px a shut lid lies along a row of pixels**: at rest, the face moves so the lids' line
  runs through the middle of a row of device pixels (as it puts open eyes on the half pixel), so a
  line of a pixel and a bit is one dark row, never two grey ones.
- **16 px brows are straight lines,** three pixels long, square-ended, a pixel and a bit thick,
  keeping their slant (thinking's rising, working's falling, sorry's two): a round-capped stroke
  two pixels long drew as a blob, "dirt on the head".
- **Gestures read at 96 px too** (`gesture` ×1.5 at L0, ×1.6 at L1): the nod drops the eyes and
  the shake swings them 2 px or more at 96 (it was about 1), within the calm caps.

---

## 10. Palettes

From the real art (sampled, then fitted: `engine/_motion/palette.py` draws the spec beside
`auni-mascot-color.png` and measures the difference). All shading is gradients clipped to the
body: **no blur filters anywhere**, so edges stay vector-crisp at every size and nothing costs a
filter pass. Gradients are in user space (art units).

### 10.1 Light

| Part | Spec |
|---|---|
| Body core | radial at (350, 335), r 275: `#BEDDFC` 0, `#B4D7FB` .30, `#8AB8FA` .55, `#5A92F9` .80, `#3F81F9` 1 |
| Lower-left shade | radial at (160, 495), r 225: `#3A7EF9` α .60 → α 0 |
| Blush (× the `blush` channel; above 1 the radius grows ×(1 + 0.25·(blush−1)), opacity capped at 1) | radial at (462, 405), r 165: `#FDE7DD` α 1 at 0, `#FAE5E4` α .85 at .35, `#E6E2F2` α .35 at .70, α 0 at 1 |
| Curl | linear (290,118) → (462,190): `#5D80F8` 0, `#7B91F8` .45, `#A9AFF9` 1. *Round 4, it grows out of the crown and has volume:* its paint (and all of what follows) comes in round its root, none within a fifth of 34 units of (291, 127) and all of it 34 units out (a mask, `CURL_GROWS`), so there the head shows through and the curl has no edge where it begins, as in the art; its first point sits 3 units inside the head's outline, so nothing of it shows past the silhouette as it comes in. Over it, `#5177F6` deepens it toward its underside and its lobe's foot (radial about (380, 40), r 180: none to 0.6, α .45 at 1; *round 5*, was r 190 and .38, so the lobe's underside keeps more of the art's blue), as the art's does (sampled: 30 to 40 darker on its underside than its top, at x 380 to 455), and `#E0E2FF` α .3 → 0 lights the lobe's top (radial at (450, 150), r 60). Round 3's curl was one flat gradient with a hard lavender edge at the crown: "pasted on". |
| Fold (*round 4*, *round 5*) | `#2A49D4`: **one crisp tapered stroke** under the curl, laid under it and clipped to the body. Its line is its own smooth curve (*round 5*) from (285, 126.5) on the head, where the art's hairline starts, through the curl's underside points from its root to the notch: the curl's own closed curve turns up toward the crown at its root and kinked the fold where it began. It is nothing at its start, 13 units thick at 0.48 of the way, 0.15 of that by the notch (a brush's `sin^0.8` taper, measured on the art: 9 by x 320, 14 by x 360), its paint α 0 at the start, .95 by 6% of the way, .75 by the notch. By the notch a soft shadow takes over (*round 5*): an ellipse 50 by 27.5 units turned 52° down the rim below the notch, centred at (427, 215), α .55 at its middle to nothing at its edge, as the art's runs on down the rim. Both ride the curl's bends. One shape and one gradient, so nothing can alias. Round 3 stacked 48 turned copies of the curl's outline and drew a moiré at 300 to 600 px and hatching at 180; the art's fold is a crisp line, not a soft band. |
| Eyes, brows | `#0A142D` |
| Marks | `#5A8DFD`; under 32 px `#2E60FE` (*round 2*) |
| Hold's light (*round 4*) | `#F4F8FF` (dark too), radial at (318, 262), r 215: α 1 at 0, .6 at .45, .15 at .8, 0 at 1, × 0.75 × the `light` channel, inside the body under the blush: a soft light from within, brightest behind the face. Under 20 px, where the body is not clipped, the core's centre stop mixes toward white by 0.55·light instead (its rim kept, so the drop still reads). |
| Glow (*round 3*) | `#6F95FF`, drawn from Auni's own silhouette (the body and the curl as one path): `n` copies scaled about `G` (299, 380) by 1 + spread·u (section 9: spread 0.10 at L0, so about 20 units out at the sides, 27 above, 12 beneath), behind the body, leaning and squashing with it. The light falls as (1 − u)² from a peak of 0.6 × glow at the silhouette (*round 5*, was 0.7: waiting's edge traced the outline), in `n` equal steps (each copy's u where the fall crosses a level, its opacity what stacks to it), so no step shows as a band. **The notch is a crevice the light doesn't reach:** the copies are masked out of the space between the curl's underside (from the lobe's lowest point back to the root) and the head's rim (from the crown to the rim point below the lobe, `BODY_POINTS[36]`), taken from the pose as drawn. *Round 4:* and round its mouth the light dims as it comes, as it falls off Auni's edge: a radial mask about a point 10 units in from the mouth's middle, black within 0.32 of 120 units and rising smoothly (`smoothstep`) to white at 120, so the rim's light below the notch and the lobe's above it fade into the crevice. Round 3 faded it in across the mouth alone, over 22 units, and the rim's light began at full on a line just below the lobe: "a bite out of the light". Round 2's glow was a circle at (299, 320): it filled the notch with a pale wedge (a see-through second body) and drew a thick border, most of all beneath. |
| Floor shadow | ellipse at (300, 506), rx 150·sx, ry 13: radial `#0E1014` α .10 → α 0 |
| L3 body | radial at (350, 335), r 275: `#A9CFFB` 0 → `#3F81F9` 1; curl flat `#8A9AF8` |

Fit to the art today: mean difference per channel 7.0 / 6.3 / 2.3 (of 255), worst 150-unit zone
18 (the lower-left rim, a little light).
*Round 2:* idle drawn at 600 units against the art, inside both silhouettes: 6.8 / 6.6 / 3.1, worst
150-unit zone 8.2.

### 10.2 Dark (on paper `#0E1014`, wash `#202228`)

The body stays light; the eyes stay dark on it. Only these change:

| Part | Spec |
|---|---|
| Body core | `#B6D8FB` 0, `#AED3FB` .30, `#8AB8FA` .55, `#5E95F9` .80, **`#4A88FA`** 1 (a lifted rim, so the left edge holds on dark) |
| Shade | α .50 |
| Blush | α .90 / .72 / .30 |
| Curl tip | `#B3B8FB` |
| Fold | `#2443C8` |
| Curl's depth (*round 4*) | `#4A70F2` (the hold's light is light's own) |
| Marks | `#7C9DFF`; under 32 px `#9DB6FF` |
| Glow | `#5E86FF`, peak × min(1, 1.1·glow) (round 3, was 1.25) |
| Floor shadow | `#000000` α .35, rx × 0.9 |
| L3 body | `#B0D3FB` 0 → `#4A88FA` 1 |

### 10.3 One colour

For a one-colour mark (as `auni-mascot-mono.png`): body and curl in ink, eyes and brows in
paper, no crease, no light. Static only.

---

## 11. Reduced motion

Under `prefers-reduced-motion: reduce` Auni holds still and crossfades.

- **No loops:** no breathing, blinks, glances, micro-saccades, curl sway, scripts, pings, fidgets.
- **Mood changes:** the outgoing pose (as last drawn) fades out over 200 ms while the new pose,
  fully settled, fades in over it (linear). No springs, no anticipation. *Built:* the old layer's
  opacity is `1 − t²`, not `1 − t`: two linear fades cover only 75% at their midpoint, so the
  paper showed through Auni mid-fade.
- **Reactions:** none. Glad and sorry crossfade in; there is no hop, flinch or shake.
- **Gaze:** the mood's rest gaze only; no pointer or caret following.
- **The hold:** only the light answers the finger: the light from within is p, the glow waiting's
  0.55; nothing else moves.
- **Doze and wake:** crossfades, on the same timers.
- **Recorder and static renderer:** the pose → SVG renderer always draws the settled pose, so a
  server render matches what reduced motion shows.

### 11.1 Time unseen (*round 3*)

An Auni nobody can see keeps its time. Offscreen, the DOM renderer runs no physics, but every
250 ms of hidden time, and whenever its mood changes, it **skips ahead** (`Character.skip`): each
cue due in that time runs at its own moment (glad goes back to idle at +2600, a doze wakes), then
it settles in the mood it is in now, the springs at their targets, every curve where it was
headed (glad's marks already drawn off stay off), the reactions that played meanwhile gone, its
habits begun afresh. It redraws, settled, so the drawing waiting offscreen is never stale; it is
watched 64 px ahead of the viewport, so it has caught up before it scrolls into view. A hidden
tab does the same on its return (`returned(ms)`), and then the doze rule (4.6). Round 2 froze an
offscreen Auni: scrolled back to 6 s after Glad, it still showed glad's arcs and marks and only
then played T13; in the app it could show "waiting" for a card already gone, or hop late.

---

## 12. The reference turn

The studio's "Play a turn" and the recorder's full-turn clip, at 60 fps, seed 7:

| ms | Event | Auni |
|---|---|---|
| 0 | the owner focuses the composer | T1 → listening |
| 0–2400 | typing; the caret moves right; a line wrap at 1600 | pursuit; a saccade at 1600 |
| 2400 | send | T3 → thinking |
| 4600 | a step starts: reading a filing | T5 → working (`read`) |
| 7600 | a second step: placing the order draft | T6 tick, then `do` |
| 9400 | the answer streams | T8 → idle; nods at 9800 and 11000 |
| 11600 | the card docks | T9 → waiting |
| 13400 | the owner presses; p 0 → 1 over 500 ms | the hold |
| 13900–14300 | held at full | 8.2 |
| 14300 | release | commit, then working (sending); the pill, full of light, says Buying |
| 15200 | the move lands | T12 → glad, the hop |
| ≈17800 | glad's hold ends | T13 → idle |
| 19000 | end | |

Variants the recorder also plays: release at p = 0.6 at 13700 (relief, 8.4), then Decline at
15000 (T14); and a failed turn at 7600 (T15 → sorry), then a retry at 12000 (T22 → idle).

---

## 13. Acceptance checks

The builder's tests and the judges' bar. Each is measurable.

1. **Fidelity.** The idle pose drawn at 600 units over `auni-mascot-color.png`: eye centres within
   2 units, eye sizes within 1.5, the brow's outline within 3. The same for thinking, working,
   waiting (over `auni-listening.png`), glad (`auni-celebrating.png`) and sorry
   (`auni-sad.png`), after normalising each art's body box to idle's (as `overlay.html` does).
2. **Colour.** `palette.py`'s numbers: mean difference per channel at most 8, no zone over 20.
3. **No pops.** Stepping the manual clock at 60 fps through every transition and reaction: no
   element's opacity changes by more than 0.25 in one frame; no anchor of an eye, brow or the body
   moves more than 12 units in one frame except an eye during a saccade, and the body in the
   hop's takeoff and landing and the flinch (at most 40 units); marks and brow `draw` change by at
   most 0.35 a frame; nothing is added to or removed from the SVG mid-animation. *Built:* this
   spec's own timings broke the old numbers: a 150 ms `outCubic` draw-on moves 0.30 in its first
   frame, and the hop's 50 ms takeoff stretch moves the head 36 units. Those are snaps meant to
   read; they last at most 3 frames. *Round 2:* **no specks at 1x.** The recorder draws every frame
   of every clip at 24 and 16 px at 1x and finds each dot of ink (as dark as the eyes, not the
   marks' blue) of one or two pixels on its own that flashes for one frame, or lingers two or more
   and then nothing is there; it writes what it finds to `checks.txt`, with a picture of the frames
   around each in `specks/`. Round 2 finds none.
4. **Timing.** A blink lasts 220 ms; the hop's apex is at 283 ± 17 ms after it starts and
   45 ± 1 units high, and it stays within 5 units of it for 100 ms or more (the hang); the curl's
   tip reaches its extreme 3 or more frames after the body lands and comes back less than 4° past
   its rest; glad → idle passes through `close ≥ 0.9`; the eyes start a saccade at least
   40 ms before the face slide moves; in a mood change the body moves before the eyes.
5. **Irregularity.** Over 60 s of idle with seed 7: at least 9 blinks, at least one double, no
   two consecutive blink intervals within 100 ms of each other; no glance target repeats twice
   in a row. *Round 2:* over 30 s of idle for seeds 7, 8 and 9, breath lengths spread by at least
   12% of their mean and 1.2 s end to end (`breath.png` draws them).
6. **Determinism.** The same seed and script give byte-identical SVG at every frame.
7. **Small sizes.** At 24 and 16 px, each mood's contact-sheet cell differs from idle's by its
   listed cue (section 9), and the floors hold. *Round 2:*
   - a part-open eye keeps its bottom and width while its top comes down (1.4), at 96 and 24 px;
   - glad's arcs are domes 4 px wide (3 at 24) and 2.5 tall, a pixel apart; sorry's brows are
     2 px apart at 16 px and 1.5 at 24; no face comes within 1 px of the rim under 32 px; the
     notch stays open in every settled mood at 96, 24 and 16 px;
   - at 24 px listening's eyes sit 1 px or more toward the caret and thinking's 1 px up and 1 px
     left of idle's (and its pondering stays up and left); the read sweep travels 3 px at 96 and
     1.5 at 24; the hold moves the crown forward at a quarter, a half and full, 1 px or more at
     full at 24 px, the base planted, and unwinds on an early release;
   - at 1x, the recorder counts the pixels in which the two closest moods' cells differ
     (`checks.txt`): no two moods share a cell.
8. **Calm.** No hop within 4 s of another; no ping more often than 3.2 s; no mood reacts to a gain
   or loss (there is no such input).
9. *Round 3:*
   - **The notch stays open in the light.** In waiting, glad and at the hold's full, at 96 and
     240 px in light and dark, the notch's pixels that are paper with no glow stay within 10 of
     the paper (`checks.txt`, measured on the wedge the pose draws).
   - **The crease steps 2% at most** from band to band at hero sizes, and starts inside the crown.
   - **No blink of its own** starts between t0 and t600 of a transition that lists none, for 24
     seeds and lead-ins each; a blink under way as glad starts never opens again before the arcs.
   - **T15:** the crown sinks 3% of the body's height after the catch, settles by +350, the tip
     still sagging at +450, the foot planted (`checks.txt` gives the numbers at 96 px).
   - **The nod moves the eyes 1 px or more at 24 px**; content's eyes are a pixel shorter than
     idle's at 24 px; away's two lids differ by under 30% at 96 px and sit higher than asleep's
     at 96, 24 and 16 px; every mark at 16 px is a crisp line of one pixel by three.
   - **At 1x, thinking and working are at least as far apart at 16 px as idle and content**
     (`checks.txt` gives the closest pairs and these).
   - **Time unseen:** offscreen for 6 s after Glad, the first frame back in view is idle.
   - **Breaths:** `checks.txt` lists each seed's breath lengths over 30 s and how many gaze
     moves fall in a pause between breaths.
10. *Round 4:*
   - **The light dims into the notch:** at the hold's full at 240 px, light and dark, a pixel out
     along the rim from the lobe's top down into the notch and from the rim below it to the blush,
     no step from one device pixel to the next (over five, against the screen's own rounding) is
     more than 4% of the light's peak (`checks.txt`; round 3's was a cut from full to nothing).
   - **The fold is one shape,** no stacked copies, and starts as nothing at the root (tests).
   - **The hold lights Auni from within:** `checks.txt` gives how much brighter its face is at
     full than waiting, at 96 and 24 px, light and dark; its edge's glow is waiting's.
   - **No mark is a dot:** stepping every transition and reaction, a mark seen at 0.3 or more is
     longer than it is wide; a brow under a fifth drawn is not drawn at all.
   - **Glances land as saccades:** over 60 s of idle every move of the eyes, out and back, lands
     within 10% of its target in 5 frames or fewer (`checks.txt`).
   - **Under 32 px each set of marks is two parallel ticks** of three whole pixels on the grid, a
     pixel apart (tests).
   - **T15's tip falls after the crown stops:** `checks.txt` gives both at 96 px.

---

## 14. What changes from the prototype (`round4/engine.html`)

- **Eyes** were an ellipse plus a separate arc swapped at opacity 0.5 (a pop). Now one morphing
  path (1.4) with the art's −9° tilt, which the prototype lacked.
- **Brows** were even strokes 10–11 wide, too thin and too high. Now tapered, fitted to the art,
  15 wide at idle; glad has none, as the art; sorry's are the art's.
- **The hop** was a spring on y (a sine-shaped rise). Now a crouch, a ballistic arc and an impact
  wobble, with the shadow.
- **The curl** was one angle bent toward the tip. Now a three-segment chain with follow-through
  and inertia.
- **Lean** was rigid. Now the top lags the base.
- **Blinks and breaths** used `Math.random` and an even sine. Now seeded, with doubles, long
  blinks, in slower than out and a rest.
- **Colours** were darker and flatter (rim `#4A7DF8`, a small core) and the blush was 0.28 of
  the art's. Now fitted to the art (10).
- **Moods** follow the art: working's eyes and brow, waiting's lowered eyes and marks, glad's
  turned face and arcs. Two moods added (content, away), and timed transitions replace a single
  spring per part.

---

## 15. What building it changed (round 1)

Each change above is marked *Built* where it is made. In short: glad's curl (−4°), the happy
arc's scale at 24 and 16 px, brow L leaving as `draw^0.8`, brow R and the marks growing from
nothing, the wink without eye L's smile, the slow ponder drift, the doze's lid dip to 0.38, the
crossfade's `1 − t²`, soft curl limits, the brow's 1 px clearance, each hold channel releasing on
its own spring, and acceptance check 3's limits. The engine is `packages/character` on
`halo/engine`; `pnpm --filter @auni/character test` runs the checks of section 13 that need no
art: 1 against this bible's numbers, and 3 to 8. Check 2 stays with `engine/_motion/palette.py`.

---

## 16. Round 2: what the council asked, and the choices

Claude 8, GPT 8, Gemini 10. Every change is marked *Round 2* where it is made; this is the list,
with the places where the judges disagreed or a fix would have broken this bible.

1. **Real lids** (1.4). A part-open eye is the upper lid coming down: content, drowsy, the doze,
   the wake's flutter, the flinch and every blink's middle frames are a flat-topped D, never a
   smaller dot.
2. **Poses you can read** (3, 5, 9). Eye travel (16, 10) with the face at 60%, and twice that and
   more under 32 px; listening looks a pixel toward the caret, thinking a pixel up and left;
   reading is visible steps with a pause and a return-sweep nod; away is a turned head.
   *Choice:* reading is the same stepped script at every size (round 1 swept smoothly under
   32 px); with fewer, bigger jumps each step is a pixel or more at 24 px and nothing flickers.
   *Choice:* thinking's eyes sit off its art's at 96 px (3.1); legibility at 24 px wins.
3. **The pixel grid** (9): glad's domes, asleep's low lids, away's body column, sorry's brows,
   the marks.
4. **The curl keeps its silhouette and finishes its moves** (1.3, T12, T15). A real chain with its
   joints on the underside; droops in the tip; free fall left out of its inertia; the drop in
   T15 small and late. *Choice:* the judges asked for the root capped at +7° (sorry) and +10°
   (asleep); with the joints on the underside the root needs none. *Choice:* they asked for the
   tip to keep moving 3 to 5 frames after the landing; the curl's springs take 8, and I kept them
   (T12).
5. **The resting curl matches the art** (1.3, 10): the underside is the art's edge, the lobe is
   round, the notch is as deep, and the crease is a soft shadow from the curl's own outline.
6. **The hold shows in the body; the light hugs** (8.1, 10): the crown leans toward the pill with
   the fill, the base planted; the glow is brightest at the silhouette and barely grows.
7. **The doze tries to stay awake** once (T16).
8. **Breathing has no beat** (4.3): 3 to 5 s drawn evenly, each breath its own shape, a still
   moment now and then, and no kink at the top.
9. **Sorry keeps its warm cheek** (0.9).
10. **A leaving brow fades** (1.5), so nothing is left behind.
11. **The hop is a jump** (7.2): 45 units, a hang at the top, a shadow that shrinks.
12. **The studio and the recorder:** the pill keeps Halo's ink-and-paper in the dark look (its
    words were white on a white pill), and the recorded turn's pill says "Buying", full of light,
    while the move sends, not "Let go to buy".

*Also found while building:* a still pose (`settledPose`, what the server and reduced motion
draw, and the contact sheet) left out the head's share of the gaze and the brows' lift that a
live pose has once it settles; now the two match.

---

## 17. Round 3: what the council asked, and the choices

Claude 8, GPT 8, Gemini 9. Every change is marked *Round 3* where it is made; this is the list,
with the places where the judges disagreed or a fix would have broken this bible.

1. **The glow hugs the real outline** (10.1, 9). It is Auni's own silhouette, body and curl as
   one path, drawn again and again a little bigger about a centre below the body's (so it reaches
   less beneath), each copy faint, in equal steps; the spread is about a third less; the hold
   brightens the copies near Auni and does not spread. *Choice:* Claude asked for scaled copies,
   and that alone still lights the notch: the rim's copies move straight into it. The notch is a
   crevice the light doesn't reach, so the glow is masked out of the space between the curl's
   underside and the rim, taken from the pose as drawn. A fixed round hole there (tried first)
   missed waiting's notch, which the lifted curl opens wider. Still no blur: equal steps of
   1.9% to 4% with copies a pixel or two apart read as one gradient.
2. **Time goes on unseen** (11.1). Offscreen, an Auni skips ahead every quarter second and on a
   mood change, and redraws settled; the first frame back in view is the mood it is in now.
3. **Content and away read, at 96 and 24 px** (1.4, 3.1). Content is the cheeks coming up, a
   flat-bottomed dome a quarter shorter, under a relaxed brow; the hop's crouch uses the same
   squeeze. Away's lids are two clean lines of nearly one length, set high. *Choice:* "slightly
   upturned" is read as a shallow ∪ (sag +2.5), a calm closed eye; asleep's deeper ∪ sits low
   and wide, so position, not shape, tells them apart, as the judges asked.
4. **Blinks keep out of the performance** (4.1): none of its own in a transition's first 600 ms,
   one still closing turns back, one under way folds into the route to happy, none during a body
   reaction. *Also found:* the next blink now counts from the last of a double, so the gaps the
   owner sees never repeat.
5. **T15's body says sorry** (6.2, 7.4, 2). The flinch is let go at 110 ms, the body catches
   itself, then gives way on the new `sink` spring, the crown 3% lower, the foot planted (sorry's
   sink is all squash now), and the curl's tip sags a beat behind. *Choice:* GPT asked for the
   crown to sink over +170 to +320; it sinks from the catch at about +200 to about +350. Started
   while the flinch's own drop is held, the sink merged into it and read as one movement, which is
   why round 2's body seemed to stop at +300. The tip's sorry hook already sags further than the
   crown; what it lacked was timing, so it now starts at +270 instead of +560.
6. **The crease is one smooth shadow that starts inside the crown** (10.1). *Choice:* Claude
   offered one gradient across the band instead of copies. SVG has no conic gradient, and a
   linear or radial one cannot follow a band turned about the root (it is thin by the root and
   wide by the notch), so the copies stay, as many as a size needs (48 from 128 px), each step
   the same 1.9%; their paint fades in from the root.
7. **Gestures grow with size** (9): the nod, the shake, a read line's nod and the look-around's
   head go × 2 at L2 and × 2.5 at L3, as the gaze's reach does.
8. **16 px** (1.6, 3.1, 9). The marks are crisp lines of a pixel by three on the pixel grid;
   working looks down and right, and its brow falls more steeply. *Choice:* working's look moved
   at every size, not only at 16 px: thinking looks up (pondering) and working looks down at the
   work at any size, and a look that changed with size would make a second mood. *The trade:* the
   executing art's eyes look straight ahead.
9. **Breaths answer each other** (4.3, 4.2): length and depth drawn on their own, a long after a
   short three times in four, a still moment only after a long one, glances often waiting for
   the pause between two, and the curl feels the crown, so a deep breath's tip trails it.
10. **The recorder shows the reaction, not a blink**: each clip has its own seed, its warm-up
    runs a little longer where needed so its change never lands mid-blink, and a strip's frame
    that lands on a blink of the habit's moves up to 50 ms off it (never onto a frame the strip
    already shows), labelled with its real time. The turn's "let go" frame moved from 14.35 s to 14.5 s, past the commit's yes-blink.
    `checks.txt` adds the notch, T15's sink, the nod at 24 px, the breaths and the closest pairs.
11. **Gemini's two notes.** *Marks popping:* no frame pops (check 3 holds every frame); the strips
    sampled 150 ms draws between their frames. *One eye shutting first in T19 and T20:* the same
    curve closes both; away's far eye was narrower and its lid a squiggle, which a strip read as
    one eye shut first. Round 3's lids, nearly one length, remove that look.

---

## 18. Round 4: what the council asked, and the choices

Claude 8, GPT 8, Gemini 10. Every change is marked *Round 4* where it is made; this is the list,
with the places where the judges disagreed or a fix would have broken this bible.

1. **The light dims into the notch** (10.1). A radial dimming round the notch's mouth, from the
   pose as drawn, over 80 units; the deep crevice stays dark. *Choice:* Claude's check asked for
   no step over 2% between neighbouring samples. Measured a device pixel at a time at 240 px, a
   ramp smooth to the eye still steps about 3%, and a wider one dims the lobe's whole tip; the
   check keeps 4%, and the cut it was written against was 100%.
2. **The hold lights Auni from within** (8.1, 10.1). The glow's edge stays waiting's; a soft light
   rises behind the face with the fill, and at 24 px the face brightens by about 13 levels at full
   (`checks.txt`). The crown leans 2 px at 24 px (× √gesture).
3. **The fold is one crisp tapered stroke** with a soft shadow by the notch (10.1, 9), from the
   art's own measurements. No copies.
4. **The curl grows out of the crown, with volume** (10.1): its paint comes in round its root,
   it deepens toward its underside and lights on its lobe.
5. **The quiet moods part at 24 and 16 px** (3.1, 9): listening looks at the box, content's
   cheeks come up further, away's lids sit high and round, asleep's low; shut lids lie on a row of
   pixels at 16 px. *Choice:* Claude suggested listening's halo at 16 px; under 20 px there is no
   glow (a pixel of soft cobalt round a 16 px icon reads as blur), so its eyes carry it.
6. **The flinch is a wince** (7.4): squeezed shut in tight lines, the inner brows up. *Choice:*
   Claude suggested a squeezed ∩ (sag −3); drawn, two ∩ read as glad's arcs, so the lids are
   pulled flat instead.
7. **Nothing is a dot as it draws** (1.5, 1.6): marks fade with how much is drawn; a brow shows
   from a fifth drawn.
8. **16 px marks and brows** (1.6, 9): two parallel ticks of whole pixels; brows straight lines
   three pixels long. *Choice:* the judges asked for ticks at 16 px; at 24 px round 3's marks were
   short slanted lines that drew as the same dust, so 24 px uses the ticks too.
9. **Sorry's curl falls a beat later** (T15): stiff for its first 160 ms after the crown has sunk,
   then soft, so the tip drops after the crown stops and lands by about +580. *Choice:* GPT asked
   for the tip settled by +450; with the curl's own springs it lands at about +550 and hangs; a
   stiffer curl would settle sooner and read as sprung, not limp.
10. **Glances are saccades, out and back** (4.2, 5).
11. **Gestures read at 96 px** (9): ×1.5 at L0.
12. **Working's brow is the art's heavy stroke** (1.5): 18 thick, its thickest at the middle.
13. **The recorder:** the hold clips draw the pill in view, with its words, under Auni; `checks.txt`
    adds the light into the notch, the hold's light at 96 and 24 px, and the glances.

---

## 19. In the app: what the app's council asked

The app's judges (Claude, GPT, Gemini) saw the engine live in the app's screens and recordings,
at the sizes it lives at there: 96 (the opening, page not found), 72 (a new take), 20 (a chat's
turn mark), 16 and 24 (rows, the tab). Every change is marked *In the app* where it is made.

1. **The box is the body** (1.1, 9). From 32 px up the view was `60 40 480 480`, so a 96 px Auni
   drew a 75 px body and a "72 px" hero a 58 px one. Every size now frames the body
   (`100 100 400 400`, as under 32 px already did); what moves past it (the glow, marks, a hop,
   the floor's shadow) draws past the box.
2. **Breathing you can see at 96** (9): ×1.8 at L0 and ×1.4 at L1, so a breath lifts the crown 2
   to 3 px at 96, in slower than out as before.
3. **The wake reads as waking** (T17, T18): 0.8 s from sleep to open (was 0.4), one eye a frame
   ahead, the curl a beat behind the body with its own spring past rest, a look up at the owner
   and a hold, a blink soon after the eyes open, then the opening's gentle thinking.
4. **The hold shows at 20 px** (8.1, 9). Measured in the app, the lean moved the mark a pixel and
   the light from within had no room. Under 32 px Auni now also moves 2.5 px toward the pill and
   grows to ×1.15 about its middle, its eyes 15% wider, and its glow rises with the fill past
   waiting's (L2's halo). At every size the waiting marks draw back as the fill rises: by full
   nothing is asked; let go early, they come back after the relief. *Choice:* the light from
   within (round 4) stays at every size; under 32 px the move and the glow carry it.
5. **A hop you can see at 20 px** (7.2, 9): about 3 px of air (×1.5) with a squash you can see
   before and after (×1.2); 16 px ×1.6.
6. **Sorry's shake and droop at 20 to 24 px** (7.5, 9): the body takes 2.5× the face's swing under
   32 px (1 to 2 px, was under 1); the middle joint droops 3.5° more (3° at 16), the most that
   keeps the notch open (13.7's check: 5 units at 24 px). With round 5's sorry curl (`[0, 1.5,
   10]`) that is the same 5° at the middle as 4° on round 4's, and the tip hooks further.
7. **Busy reads at 20 px** (3.2, 4): under 32 px a doing Auni reads in lines too (its small looks,
   micro-saccades, don't draw there), so working always steps across; thinking's "hmm" tilts
   toward where it looks (up and left) × the size's gesture, its first one 1.8 to 3.6 s in.
8. **Nods as an answer streams, still working** (7.1): `streamed()` nods in working as in idle
   (the app keeps working until the answer is done), at P 1 under 32 px, a pixel's nod at 20.
9. **Marks at 20 px** (1.6, 9). *Receipts:* two parallel ticks, each step two pixels side by
   side, as engine round 5 draws them at 16: a tick of single pixels touching at their corners
   was a stray dash off the head at 20 px (one tick) or blurred into a "v" (two). *Move-sheet-2
   r3,* judged later beside a line of text at chat size: none from 20 to 31 px, where even those
   read as a speck and waiting's halo says it; receipts' ticks are what an unlit Auni (the
   terminal, 21) draws there.
10. **Listening reads the words** (5): a caret below Auni is looked at with the eyes at least 0.6
    down, so the first keystroke drops the eyes toward the box (T1's saccade, within 120 ms) and
    the caret's travel moves them 2 to 3 px at 72 px; a caret's own height said too little (under
    a pixel of drop).

---

## 20. Round 5: what the council asked, and the choices

Claude 9, GPT 8, Gemini 9. Every change is marked *Round 5* where it is made.

1. **The quiet moods, again, at 24 px** (GPT). Content's cheek is warm (blush 1.35, glad's) and
   its cheeks come up further at 24 px (squint ×1.9); asleep melts lower with its foot planted
   (squash .065, body.y 0); away's head turns further round (face +54, was +44) and its shoulder
   with it (lean 4, twist 6), so at 24 px its lids sit most of a pixel further toward the curl.
   At 16 px the rule of 1.2 (a pixel of body beyond each eye) holds them where they were.
2. **The fold and the crown, as the art's** (GPT). The fold starts on the head as a hairline
   where the art's does, along its own smooth line; it thins sooner toward the notch, where a
   longer soft shadow runs on down the rim. The head's outline under the curl meets the curl's
   top edge at one tangent (its hidden point (346, 116) is now (346, 106.5)), so the crown's
   contour has no kink. The lobe's underside keeps more blue.
3. **Sorry in three beats** (GPT): the second brow is seen growing; the curl falls after the
   crown stops, further.
4. **Waiting's edge is softer** (GPT): the glow's peak is 0.6 of glow (was 0.7) and reaches a
   little further, so its edge reads as light, not as an outline; the hold's light stays inside.
5. **16 px ticks are strokes** (GPT, Gemini): two pixels a step, a clear channel to Auni.
6. **Glances are mostly short** (GPT): side looks 0.3–1.4 s favouring the short end.
7. **The curl breathes** (Gemini).
8. *Not changed:* Gemini saw the brow snap at release into working; stepped a frame at a time
   (`hold-commit.mp4` +900 to +1270 ms), it moves over 250 ms on its spring with no jump, after
   the commit's yes-blink.

*After round 5:* Claude 9, GPT 8, Gemini 10. What GPT still asks, left open for the next pass:
- content at 24 px with eyes as wide as idle's and only the lower edge lifted (now its eyes also
  narrow a little, so "smaller eyes" reads before "cheeks up");
- away and asleep at 16 px apart by more than position (a slant to away's lids, asleep's crown a
  pixel lower);
- the fold's last third softer toward the notch, its indigo nearer the shoulder's blue;
- the hold's edge bloom a quarter lower again at full on white;
- sorry's curl fall easier to see at 24 px (about 5° more in the tip's third).

---

## 21. The terminal: Auni in pixels

`auni` starting in a terminal draws the same rig (`apps/core/src/hello/`), from the same drawing:
`posePixels` (`pixels.ts`) rasterises `scene()` (every shape, gradient, clip and mask it emits),
sampled 4 by 4 a pixel, each shape laid over the last by how much of the pixel it covers.
Two pixels a character with half blocks; 24 px, so L2's detail (9), 28 columns with the bleed
its marks need, 13 rows.

1. **Every pixel solid.** A terminal's background may be light or dark and nothing can see it,
   so a pixel is Auni where Auni covers more than half of it; a pixel covered under 0.8 that
   only juts (one neighbour, or a bump of one or two a pixel proud of the edge) is left out. The
   glow, a light that exists only by fading into what is behind, is not drawn (`unlit`); since
   from 20 to 31 px the glow is what says waiting (1.6), unlit there draws 16 px's two ticks
   instead. A pale edge pixel
   (the cheek, low right) deepens toward the curl's `#7B91F8`, up to 45% with how light it is,
   so the silhouette holds on white.
2. **Crisp, not smudged** (`sharpness` 0.5): a shape's coverage goes through
   `smoothstep(0.25, 0.75)`, so an eye's or a brow's edge is ink or body more often than slate.
3. **A still face on whole pixels** (`snap`): at rest the face moves so the left eye's whole
   pixels sit on the grid (an odd count on a pixel's middle, an even one on its edge), so a
   2.7 px eye is two ink columns and a faint fringe, never three grey ones. A moving face is not
   snapped, so motion stays smooth; it settles onto the grid by at most half a pixel, as L3's
   snap does.
4. **The moods it shows:** asleep for 250 ms, then T17 (the wake reads from the crown's lift at
   about +0.25 s to the look at the owner by about +1.4 s); idle; working (`read`) while the web
   app builds; waiting, eyes on the line that needs the owner, when no AI is signed in. Once up it
   is drawn still at a frame with its eyes open and looking at the owner, and the clock stops.
