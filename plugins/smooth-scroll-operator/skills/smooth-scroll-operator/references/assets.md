# Assets

How assets are made in v1, and how clips are encoded for scrubbing when a real
clip exists. The earlier version generated stills and clips through kie.ai (a paid key,
28 credits per still, 160 credits per 5-second clip at published rates, about
520 credits for a modest six-act page). **None of that exists in v1.** There is
no kie.ai key, account, or spend; `sso generate` is a stub that refuses, and it
refuses even if a key is present in the environment or in a parent `.env`. Do
not reintroduce a paid generation path, a key lookup, or a spend estimate as
though it were live. The two v1 routes are: the user's own photos and footage
(first-class, no spend), or stills generated with the host's media tools
(on Muse: Muse-generated stills).

## How many assets

Fewer than you think. A six-act page needs roughly:

- **2 clips.** One hero move, one texture or detail move. That is the cap from
  SKILL.md, and it is a quality rule as much as a budget one. In v1, where no
  clip can be generated, the two scrub acts are still-driven (see below); the
  cap still applies.
- **4 to 6 stills.** Posters for the clips, plus whatever the flow and rail acts
  show.

Every clip also needs a poster, and the poster must be **the clip's own first
frame**, not a separate generation. Pull it with ffmpeg from the encoded clip
rather than generating a lookalike; a poster that does not match causes a
visible jump the moment the video paints.

```bash
ffmpeg -y -i out/01.mp4 -frames:v 1 -q:v 2 assets/01-poster.png
```

Resolve the ffmpeg binary once and reuse it: a stripped build on PATH may lack
`scale`, `fps`, `psnr`, or the WebP muxer, and the failure reads like a bad
command rather than a missing encoder. `sso doctor` reports whether the ffmpeg
it finds is full.

## Stills

1. Pick a world in [worlds.md](worlds.md) and write its preamble once.
2. Every prompt is: **preamble, blank line, scene**. Verbatim preamble, every
   time. This is the single thing that makes separately generated images look
   like one shoot.
3. Name where the empty space goes, because copy sits on these images.
4. **Read every PNG before using it.** Generation is cheap; shipping a bad
   frame is not.
5. **Pass the real brand object as a reference** on every prompt that includes
   it (packaging, logo, product). A label that drifts between shots is the
   first thing a client notices.
6. Record every generated asset and its full prompt in the build's `ASSETS.md`.

## Video generation is NOT available in v1

On Muse in this account's country or region, video generation is not
available (verified 3 Dec 2026: the video call fails with a regional 403;
retrying does not help). Do not retry it, schedule a retry, or route around
it through another tool. On another host, a clip generator may exist — the
brief must still say honestly whether a clip exists for this build, and a
scrub act with no clip is still-driven either way. The honest v1
consequences:

- A scrub act carries no `<video>` element and no `data-sc-src` pointing at a
  file that does not exist. It pins the stage, drives the still's push-in and
  its parallax planes from `--sc-p`, and the brief says so.
- When the user supplies a real clip, wire it in with `data-sc-scrub`,
  `data-sc-src`, and `data-sc-src-mobile`, and encode it as below.
- If video generation becomes available later, that is a v1.1 change, not a
  silent edit to a shipped demo: regenerate the clip, re-encode, re-shoot, and
  update the brief and `ASSETS.md`.

## Real footage the client already has

Supplied footage is usually **flat**: shot log-ish or picture-profiled, with no
white point. Downscaled straight into the page it produces washed-out acts that
no amount of scrim tuning rescues. Grade it into a pre-encode intermediate
instead of fixing it with a CSS filter over full-bleed media:

```bash
# 1. measure. YMIN/YMAX/YAVG tell you whether the clip ever reaches white
ffmpeg -i raw.mov -vf signalstats,metadata=print:key=lavfi.signalstats.YMAX -f null -

# 2. expand levels + a small saturation lift, and land the fps you want
ffmpeg -y -i raw.mov -vf "colorlevels=rimin=0.09:gimin=0.09:bimin=0.09:\
rimax=0.64:gimax=0.64:bimax=0.64,eq=saturation=1.08,fps=30,scale=1920:-2" \
  -c:v libx264 -crf 16 -an graded.mp4

# 3. then the normal dense-GOP encode for scrubbing
bash <skill>/scripts/encode.sh graded.mp4 assets/01.mp4
```

Three more things real footage needs that generated clips do not:

- **Trim before anyone enters frame.** "Nothing enters or leaves" is a hard
  requirement for a clip the reader can park anywhere in, and real recordings
  routinely have someone walk through at second nine.
- **Target 24 to 30fps before encoding.** A 60fps phone clip at a dense GOP is
  several times the size for motion no hand can resolve.
- **Re-encode, never stream-copy.** Cuts made with `-c copy` decode badly under
  a scrubber.

## Camera moves

A scrub clip is one continuous move, one direction: a dolly-in, a drift down, a
slow orbit. Any cut, snap or direction reversal becomes a jolt under the wheel,
because the reader controls the playhead and will sit on the reversal. Slower
than feels right when previewed: the move is spread over two or three
viewport-heights of scroll. The subject stays in frame throughout; nothing
enters or leaves.

Prompt shape: what continues, how the camera moves, then the negatives.

> The camera pushes slowly and steadily forward toward the can, a smooth
> continuous dolly-in with a very slight downward tilt. The blurred window
> slides past on the left as parallax. The can stays perfectly still and in
> frame throughout. One single continuous take, no cuts, no camera shake, no
> zoom snap. Slow, cinematic, controlled.

### Seam locking, if you actually need a chain

A chain exists only to hide cuts between scenes, and varying the device between
acts removes the cut instead of hiding it, for free and with no failure mode.
Chain only when the brief is literally "one continuous journey". When you do,
extract each leg's head frame from the previous leg's **encoded** mp4, never
from the source render: re-encoding shifts frames slightly, and a seam built
from the wrong file is a one-frame pop.

```bash
ffmpeg -y -sseof -0.05 -i leg1.mp4 -frames:v 1 -q:v 2 seam1.png
```

## Encoding

Encode for scrubbing, not playback: dense keyframes (`-g 8` desktop 1080p crf
20; `-g 4` mobile 720p crf 24), audio stripped, `+faststart`.

```bash
ffmpeg -y -i src.mp4 -c:v libx264 -crf 20 -g 8 -pix_fmt yuv420p -an \
  -movflags +faststart assets/01.mp4
ffmpeg -y -i src.mp4 -vf "scale=720:-2" -c:v libx264 -crf 24 -g 4 \
  -pix_fmt yuv420p -an -movflags +faststart assets/01-m.mp4
```

A normal web encode places a keyframe every two to five seconds. Seeking to an
arbitrary time makes the decoder walk forward from the previous keyframe, so a
sparse-GOP file plays perfectly and scrubs like mud. Dense keyframes cost file
size and buy responsiveness. Expect roughly 3MB for a 5s 1080p desktop clip and
1.5MB for the 720p mobile one. Grain-heavy worlds run about double that;
`-crf 22` is a reasonable dial if a page needs the megabytes back. Audio is
stripped because these clips are scrubbed, never played. A muted track is dead
weight and an autoplay-policy hazard.

**A stripped ffmpeg will fail here.** `sso doctor` checks for a full build
before anything else; if it reports a stripped ffmpeg, resolve a full one
(`SSO_FFMPEG` override) rather than working around the error.

## Portrait

A 16:9 clip covering a 9:16 viewport crops to the middle third, and a
composition built around negative space on the left loses exactly that space.

Options, in order of cost:

1. **Compose for both.** Keep the subject in the centre third and the copy in a
   bottom band rather than in side negative space, because the bottom band
   survives a centre crop and side space does not. Cheapest, and usually enough.
2. **Native portrait renders.** Generate a 9:16 still and clip for the hero only,
   wire them as `data-sc-src-mobile`, and swap the poster with `<picture>` so the
   frame-holder matches the clip it is holding. A portrait poster with a
   landscape clip (or the reverse) jumps visibly the moment the video paints.
   Cropping a 16:9 source to 9:16 instead of rendering native:
   `-vf "crop=ih*9/16:ih,scale=720:-2"`.
3. **Drop the clip on phones.** Serve the poster and let the copy carry the act.
   Under reduced motion the engine already does exactly this, so the layout is
   known to work.

Also step the hero display size down on phones. `--sc-t-4xl` floors at 3.4rem,
which is a desktop floor: it wraps a normal hero headline to six lines at 390px.
See [taste.md](taste.md). Do not solve it with `object-fit: contain`.
Letterboxed video on a landing page reads as a broken embed.

## Demo asset route (C2)

Binary media are generated at verify time and are NOT stored in the repo. The
repo carries text only: markup, styles, scripts, and the generation commands
in each build's `ASSETS.md`. A snapshot push that included a binary would be
rejected whole, so the manifest excludes binaries explicitly and the README
says where demo media live. To preview or verify a build, generate the media
with the commands in `ASSETS.md` into the build's `assets/` directory first.
