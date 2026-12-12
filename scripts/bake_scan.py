"""Bake Eri's verify screen onto the blank phone in a photo.

    python scripts/bake_scan.py assets/scan-hand-raw.jpg public/images/scan-hand.jpg [preview.jpg]

1. Finds the phone's white screen and fits its four edges, so the corners are the
   screen's real corners, not points on its rounded edge.
2. Draws the verify screen flat (Inter, the closest installed face to General Sans).
3. Warps it onto the screen with a true perspective transform (a homography), so
   lines converge the way the phone does instead of shearing.
4. Lights it with the photo's own light on the screen, keeps fingers in front of it,
   and matches the photo's softness and grain.

Needs Pillow, NumPy and SciPy. The figures are the sample statement shown across the site.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

FONTS = Path.home() / "AppData/Local/Microsoft/Windows/Fonts"
INK = (15, 42, 31)
INK_SOFT = (91, 111, 102)
RULE = (214, 223, 218)
NAIRA = (11, 107, 69)
STAMP = (90, 62, 166)
SCREEN = (252, 253, 252)


def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / f"Inter-{weight}.ttf"), size)


# ---------------------------------------------------------------- screen finding
def find_screen(photo: np.ndarray):
    lum_min = photo.min(axis=2)
    sat = photo.max(axis=2) - lum_min
    white = (lum_min >= 226) & (sat <= 22)
    lab, n = ndimage.label(white)
    if n == 0:
        raise SystemExit("No white screen found in the photo.")
    sizes = ndimage.sum(white, lab, range(1, n + 1))
    screen = ndimage.binary_fill_holes(lab == 1 + int(np.argmax(sizes)))
    edge = screen & ~ndimage.binary_erosion(screen)
    ys, xs = np.nonzero(edge)
    pts = np.stack([xs, ys], axis=1).astype(float)

    # Rough corners from the extremes along the diagonals.
    s, d = pts.sum(1), pts[:, 0] - pts[:, 1]
    rough = [pts[np.argmin(s)], pts[np.argmax(d)], pts[np.argmax(s)], pts[np.argmin(d)]]  # tl tr br bl

    lines = []
    for i in range(4):
        a, b = rough[i], rough[(i + 1) % 4]
        ab = b - a
        length = np.linalg.norm(ab)
        u = ab / length
        nrm = np.array([-u[1], u[0]])
        t = (pts - a) @ u / length
        dist = np.abs((pts - a) @ nrm)
        sel = pts[(t > 0.14) & (t < 0.86) & (dist < 10)]
        for tol in (3.0, 1.5):  # refit twice, dropping fingers and noise
            c = sel.mean(0)
            _, _, vt = np.linalg.svd(sel - c)
            direction = vt[0]
            normal = np.array([-direction[1], direction[0]])
            keep = np.abs((sel - c) @ normal) < tol
            if keep.sum() > 20:
                sel = sel[keep]
        c = sel.mean(0)
        _, _, vt = np.linalg.svd(sel - c)
        lines.append((c, vt[0]))

    def meet(l1, l2):
        (p, r), (q, s_) = l1, l2
        m = np.array([r, -s_]).T
        t = np.linalg.solve(m, q - p)
        return p + t[0] * r

    corners = [meet(lines[(i - 1) % 4], lines[i]) for i in range(4)]  # tl tr br bl
    return np.array(corners), screen


def homography(src, dst):
    """3x3 matrix mapping src points to dst points."""
    a = []
    for (x, y), (u, v) in zip(src, dst):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y, -u])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y, -v])
    _, _, vt = np.linalg.svd(np.array(a))
    h = vt[-1].reshape(3, 3)
    return h / h[2, 2]


# ---------------------------------------------------------------- the screen UI
def mark_polygon(x0, y0, k):
    """Eri's mark (Ẹ, 64-unit grid) as polygons, placed at x0,y0 and scaled by k."""
    pts = [(26, 4), (54, 4), (54, 13), (29, 13)]

    def arc(cx, cy, r, a0, a1, steps=14):
        return [(cx + r * np.cos(np.radians(a)), cy + r * np.sin(np.radians(a))) for a in np.linspace(a0, a1, steps)]

    pts += arc(29, 16, 3, -90, -270)
    pts += [(48, 19), (48, 29), (29, 29)]
    pts += arc(29, 32, 3, -90, -270)
    pts += [(54, 35), (54, 44), (14, 44)]
    pts += arc(14, 40, 4, 90, 180, 8)
    pts += [(10, 20)]
    pts += arc(26, 20, 16, 180, 270, 20)
    body = [(x0 + x * k, y0 + y * k) for x, y in pts]
    dot = (x0 + (32 - 5.5) * k, y0 + (55 - 5.5) * k, x0 + (32 + 5.5) * k, y0 + (55 + 5.5) * k)
    return body, dot


def draw_ui(w: int, h: int) -> Image.Image:
    """The verify result, drawn on a 600-unit-wide grid at 2x and scaled down."""
    ss = 2
    k = w * ss / 600
    W, H = w * ss, h * ss
    hu = H / k  # height in design units
    im = Image.new("RGBA", (W, H), SCREEN + (255,))
    d = ImageDraw.Draw(im)

    def f(weight, size):
        return font(weight, int(size * k))

    def text(x, y, s, fnt, fill, anchor="ls"):
        d.text((x * k, y * k), s, font=fnt, fill=fill, anchor=anchor)

    # Status bar
    text(56, 64, "14:20", f("SemiBold", 30), INK)
    d.rounded_rectangle((496 * k, 40 * k, 540 * k, 62 * k), radius=6 * k, outline=INK, width=int(3 * k))
    d.rounded_rectangle((501 * k, 45 * k, 528 * k, 57 * k), radius=3 * k, fill=INK)
    for i, bh in enumerate((8, 12, 16, 20)):
        d.rounded_rectangle(((444 + i * 10) * k, (62 - bh) * k, (450 + i * 10) * k, 62 * k), radius=2 * k, fill=INK)

    # Header
    body, dot = mark_polygon(48 * k, 112 * k, 0.9 * k)
    d.polygon(body, fill=NAIRA)
    d.ellipse(dot, fill=NAIRA)
    text(116, 158, "Eri", f("SemiBold", 40), NAIRA)

    # Result
    text(46, 318, "Genuine.", f("Medium", 112), INK)
    text(50, 382, "Signed by the wallet owner.", f("Regular", 32), INK_SOFT)
    text(50, 426, "All 14 payments match.", f("Regular", 32), INK_SOFT)

    # The stamp, inked slightly unevenly and turned like a real one
    sw, sh = int(440 * k), int(190 * k)
    st = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    sd = ImageDraw.Draw(st)
    sd.rounded_rectangle((6 * k, 6 * k, sw - 6 * k, sh - 6 * k), radius=22 * k, outline=STAMP + (235,), width=int(8 * k))
    sd.text((sw / 2, 100 * k), "Verified", font=f("SemiBold", 78), fill=STAMP + (235,), anchor="ms")
    sd.text((sw / 2, 152 * k), "on Solana", font=f("Medium", 40), fill=STAMP + (235,), anchor="ms")
    st = st.rotate(6, resample=Image.BICUBIC, expand=True)
    im.alpha_composite(st, (int(64 * k), int(478 * k)))

    # Figures
    y = 790
    d.line((48 * k, y * k, 552 * k, y * k), fill=RULE, width=int(3 * k))
    text(50, y + 58, "Total", f("Regular", 32), INK_SOFT)
    text(552, y + 58, "₦1,824,600.00", f("Medium", 38), INK, anchor="rs")
    d.line((48 * k, (y + 92) * k, 552 * k, (y + 92) * k), fill=RULE, width=int(3 * k))
    text(50, y + 150, "Period", f("Regular", 32), INK_SOFT)
    text(552, y + 150, "Jun to Nov 2026", f("Regular", 32), INK, anchor="rs")

    # Action, and the home indicator
    by = hu - 210
    d.rounded_rectangle((48 * k, by * k, 552 * k, (by + 108) * k), radius=54 * k, fill=NAIRA)
    text(300, by + 67, "View statement", f("Medium", 38), (255, 255, 255), anchor="ms")
    d.rounded_rectangle((210 * k, (hu - 42) * k, 390 * k, (hu - 32) * k), radius=5 * k, fill=INK)

    return im.resize((w, h), Image.LANCZOS)


# ---------------------------------------------------------------- compositing
def bake(src: Path, out: Path, preview: Path | None) -> None:
    photo_im = Image.open(src).convert("RGB")
    photo = np.asarray(photo_im).astype(np.float32)
    corners, screen = find_screen(photo.astype(np.int16))
    tl, tr, br, bl = corners
    wide = (np.linalg.norm(tr - tl) + np.linalg.norm(br - bl)) / 2
    tall = (np.linalg.norm(bl - tl) + np.linalg.norm(br - tr)) / 2
    uw = 720
    uh = int(round(uw * tall / wide))
    ui = draw_ui(uw, uh)

    # Rounded-corner screen shape, drawn in UI space so it warps with the content.
    shape = Image.new("L", (uw, uh), 0)
    ImageDraw.Draw(shape).rounded_rectangle((0, 0, uw - 1, uh - 1), radius=int(uw * 0.11), fill=255)
    ui.putalpha(Image.fromarray(np.minimum(np.asarray(ui.getchannel("A")), np.asarray(shape))))

    # PIL wants the photo-to-UI mapping.
    hmat = homography(corners, [(0, 0), (uw, 0), (uw, uh), (0, uh)])
    coeffs = (hmat / hmat[2, 2]).flatten()[:8]
    warped = ui.transform(photo_im.size, Image.PERSPECTIVE, tuple(coeffs), Image.BICUBIC)
    warped = warped.filter(ImageFilter.GaussianBlur(0.45))
    wa = np.asarray(warped).astype(np.float32)
    ui_rgb, ui_a = wa[..., :3], wa[..., 3] / 255.0

    # Fingers or anything else over the screen stay in front.
    inside = ui_a > 0.01
    lum = photo.mean(axis=2)
    sat = photo.max(axis=2) - photo.min(axis=2)
    occluder = inside & ((lum < 175) | (sat > 45))
    occluder = ndimage.binary_opening(occluder, iterations=1)
    occluder = ndimage.binary_dilation(occluder, iterations=1)
    keep = 1.0 - ndimage.gaussian_filter(occluder.astype(np.float32), 0.8)
    alpha = np.clip(ui_a * keep, 0, 1)

    # Light the screen with the photo's own light on it (a soft, tinted falloff).
    ref = np.percentile(photo[screen], 98, axis=0)
    light = np.empty_like(photo)  # float32
    lit_src = np.where(screen[..., None], photo, ref)
    for c in range(3):
        light[..., c] = ndimage.gaussian_filter(lit_src[..., c] / ref[c], 6)
    light = np.clip(light, 0.55, 1.03)
    lit = ui_rgb * light

    # Match the photo's grain.
    rng = np.random.default_rng(7)
    lit += rng.standard_normal(lit.shape, dtype=np.float32) * 2.2

    outp = photo * (1 - alpha[..., None]) + lit * alpha[..., None]
    result = Image.fromarray(np.clip(outp, 0, 255).astype(np.uint8))
    result.save(out, quality=85, optimize=True, progressive=True)
    print("corners", np.round(corners, 1).tolist(), "ui", (uw, uh), "->", out)

    if preview:
        x0, y0 = corners.min(0) - 60
        x1, y1 = corners.max(0) + 60
        result.crop((int(max(x0, 0)), int(max(y0, 0)), int(x1), int(y1))).save(preview, quality=90)


if __name__ == "__main__":
    bake(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]) if len(sys.argv) > 3 else None)
