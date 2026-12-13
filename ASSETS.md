# Images and video to generate for Eri

Save each file into `eri/public/images/` with the exact filename shown. The site picks them up automatically. Until a file exists, a CSS stand-in shows in its place, so nothing breaks.

The look matches your references: soft green light, frosted glass, film grain, calm 3D objects, lots of empty space.
Colour anchors: naira green `#0B6B45`, deep green `#063D28`, mint `#BFE8CF`, mist `#EEF3F0`, stamp violet `#5A3EA6`.

---

## 1. Hero object: `hero-coin.png` (most important)

**Size:** 1600 × 1600, transparent background (PNG). If your tool can't do transparency, use a flat `#0E4A33` background.

> A single thick coin made of frosted glass, engraved with the Nigerian naira symbol ₦ on its face, floating and tilted about 25 degrees toward the viewer. Soft emerald and mint-green light passes through the glass, with gentle caustics and a bright rim light on the edge. Minimal 3D product render, studio lighting, Octane or Redshift style, ultra clean, smooth bevels, subtle internal refraction, no text other than the ₦ symbol, no hands, no background objects, centred with generous empty space around it.

Negative: text, watermark, extra symbols, dollar sign, cartoon, low poly, busy background.

## 2. Lagos at dusk: `lagos-dusk.jpg`

**Size:** 2400 × 1350 (16:9), JPG.

> Lagos, Nigeria at blue hour: the Lekki–Ikoyi Link Bridge with its lights coming on, calm lagoon water below, the Lagos skyline softly lit in the distance. Long-exposure photograph, cinematic, muted teal and green colour grade with warm lights, slight film grain, shot on 35mm. Open sky in the upper third for text. No people in close-up, no text, no logos.

## 3. The check, in real life: `scan-hand-raw.jpg` (redo)

**Size:** 1600 × 2000 (4:5), JPG. Save it as `eri/assets/scan-hand-raw.jpg` (not in `public/`). I bake the verify screen onto the phone in true perspective, then the site picks it up.

> Close-up photograph of a young Nigerian professional's hand with deep brown skin, holding a modern smartphone upright with the screen facing the camera almost straight on. The whole screen is visible, plain bright white and matte, with no fingers over it, no reflections and no text. The phone sits above a printed A4 document on a wooden desk, with a QR code visible in the document's corner. Warm late-afternoon window light, a modern Lagos apartment softly blurred behind, muted green and wood tones, shallow depth of field. Documentary photography, natural, not staged. The phone fills about 40% of the frame height. No faces, no brand logos.

Negative: pale skin, light skin, white hand, fingers covering the screen, text on screen, reflections on screen, glare, phone tilted away from camera, brand logo.

Two things matter most: **deep brown skin**, and the **screen facing the camera**. A screen tilted away makes anything drawn on it look skewed.

## 4. The seal: `glass-stamp.png` (optional, not used yet)

The first render came back on a fake checkerboard, and clear glass can't be cut out of one. If you want it, render it again on a flat `#06110C` background (JPG is fine) and the page can blend it in.

## 5. Optional background loop: `hero-loop.avif`

**Size:** 8 to 10 seconds, seamless loop, no audio. Render it as a video, then turn it into an animated AVIF, with a JPG of its first frame as the still:

```
ffmpeg -i loop.mp4 -an -vf "scale=960:-2:flags=lanczos,format=yuv420p" -c:v libaom-av1 -crf 40 -b:v 0 -cpu-used 6 -row-mt 1 -g 48 -loop 0 public/images/hero-loop.avif
ffmpeg -i loop.mp4 -frames:v 1 -vf scale=960:-2 -q:v 5 public/images/hero-loop.jpg
```

It is an image, not a `<video>`, on purpose: phones block video autoplay in Low Power Mode and in in-app browsers, and draw a play button over it. An animated image plays as soon as it loads.

> Abstract slow-moving green light drifting behind vertical ribbed glass, soft emerald and mint tones on deep green, gentle film grain, very slow and calm, seamless loop, no objects, no text.

---

## Fonts

Already wired in, nothing to download:
- **General Sans** (Fontshare, free for commercial use) for everything people read.
- **Geist Mono** for chain data only: wallet addresses, transaction signatures, fingerprints.

## Icons

**Phosphor Icons**, light weight, already installed. Nothing to download.
