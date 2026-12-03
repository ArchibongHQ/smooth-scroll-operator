# Demo assets

Binary media are generated at verify time and are NOT stored in the repo
(C2). This file lists every generated asset, its prompt, and the commands that
reproduce the demo's `assets/` directory. In this staging build the generated
files live in `../demo-media/` (excluded from integration); to preview or
verify the demo, copy them into `demo/assets/` under the names in the table
below, or regenerate them with Muse's media tools using the prompts verbatim.

## Style preamble (reused verbatim in every prompt)

> Cinematic product photography shot on 35mm anamorphic lenses. Shallow depth
> of field, high dynamic range, true blacks, matte film grain. Low-key
> lighting: one warm key, cool ambient fill, deep falloff into shadow. Colour
> grade of deep charcoal, warm amber highlights, desaturated mid-tones.
> Photographic realism. NOT 3D render, NOT clay, NOT illustration, NOT CGI, no
> digital glow, no plastic sheen.

World: low-key cinematic (`references/worlds.md` §1). All four stills were
generated 3 Dec 2026 with Muse's image tool, 1920x1280 WebP, and read before
use. None contains baked-in text, letters, or numbers. No invented statistics
appear anywhere on the demo page; the only number that moves is the count to
nine, the nine device families, a fact from the skill.

## Assets

| Demo path | Staging file | Size | sha256 (first 16) | Prompt (preamble, blank line, scene) |
|---|---|---|---|---|
| `assets/01-hero.webp` | `media-generation-demo-hero-0-b4e832a7-5924-4d32-b9e8-8aa429c224f9.webp` | 167,602 | `ed525d04116d5c5f` | A long roll of dark paper unfurling across a black studio table, a hand at the far edge turning it slowly, large empty shadowed space across the upper left of the frame for copy. No text, no letters, no numbers in the image. |
| `assets/04-macro.webp` | `media-generation-demo-macro-0-7d7d20c4-6201-44fa-b157-49390dddcb41.webp` | 279,304 | `88af574380707597` | Extreme macro of a brass scroll-wheel on a dark mechanical device, condensation-free brushed metal texture, razor-thin plane of focus, near-black negative space on the right side of the frame. No text, no letters, no numbers in the image. |
| `assets/05-rail-a.webp` | `media-generation-demo-rail-a-0-b4146d28-d43f-4cc4-b2aa-8985048bfd96.webp` | 146,748 | `300aefadd66b6f9c` | A single dark film frame strip lying on a black surface, one frame glowing warm amber, subject low and to the right, negative space above. No text, no letters, no numbers in the image. |
| `assets/05-rail-b.webp` | `media-generation-demo-rail-b-0-b8294fc3-0627-4ea2-b594-6b2e8af9681c.webp` | 181,144 | `1618b18b7954cc6b` | A dark studio still of layered sheets of glass standing upright on a black table, each sheet catching a thin warm edge of light, centred with even empty space on both sides. No text, no letters, no numbers in the image. |

## Generation commands (to reproduce `demo/assets/`)

There is no CLI that regenerates these stills; they are produced with Muse's
media tools, one call per still, with the preamble above followed by a blank
line and the scene text from the table. The staging copies were made that way
on 3 Dec 2026. To stage them for a preview or a verify run:

```bash
cp demo-media/media-generation-demo-hero-0-b4e832a7-5924-4d32-b9e8-8aa429c224f9.webp demo/assets/01-hero.webp
cp demo-media/media-generation-demo-macro-0-7d7d20c4-6201-44fa-b157-49390dddcb41.webp demo/assets/04-macro.webp
cp demo-media/media-generation-demo-rail-a-0-b4146d28-d43f-4cc4-b2aa-8985048bfd96.webp demo/assets/05-rail-a.webp
cp demo-media/media-generation-demo-rail-b-0-b8294fc3-0627-4ea2-b594-6b2e8af9681c.webp demo/assets/05-rail-b.webp
```

Filenames in the integrated repo are the `assets/` names; the long
`media-generation-*` names are staging working names only and must not be
referenced by any page.

## No clip exists (honest limitation)

One video was attempted from the hero still on 3 Dec 2026 (a slow dolly-in
toward the unfurling paper roll). It failed: Muse video generation is not
available in this account's country or region (regional 403; retrying does
not help, and the restriction is lasting). It was NOT retried. Both scrub acts
in `demo/index.html` are therefore still-driven: no `<video>` element, no
`data-sc-src` pointing at a file that does not exist. When a real clip is
supplied later, encode it for scrubbing (dense keyframes, audio stripped;
see `references/assets.md`), wire it in with `data-sc-scrub` /
`data-sc-src` / `data-sc-src-mobile`, pull its poster from the encoded clip,
and re-shoot. No audio exists anywhere in this demo: no autoplay audio, no
audio track to strip.
