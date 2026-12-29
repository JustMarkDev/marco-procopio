import sys

out, part = sys.argv[1], sys.argv[2]
TOYS = {
    "car": (0.7, 200, -0.16),
    "brace": (0.0, 150, 0.0),
    "note": (-0.05, 212, -0.06),
    "mask": (0.0, 168, -0.02),
    "drawer": (-0.4, 216, -0.3),
    "island": (-0.2, 200, -0.55),
}
STEPS = 14
YAWS = (-0.9, -0.7, -0.5, -0.32, -0.16, 0, 0.16, 0.32, 0.5, 0.7, 0.9)


def shot(*values):
    print(*values)


def pair(toy, act, yaw, name, size):
    base, span, pitch = TOYS[toy]
    view = (round(act, 4), round(base - yaw, 4), span, pitch, round(-0.1 + yaw * 0.35, 3), 0.02)
    if part in ("rest", "all") and size == 800 and (toy == "brace" or part == "all"):
        shot(toy, "ok", size, 4, *view, f"{out}/{toy}-fermi-{name}.png")
    if part in ("seq", "all") and size == 480:
        shot(toy, "ok", size, 4, *view, f"{out}/{toy}-seq-{name}.png")
    if part in ("aux", "all"):
        kind = "fermi" if size == 800 else "seq"
        shot(toy, "ok", 256, 0, *view, f"{out}/{toy}-{kind}-aux-{name}.png")


for toy in TOYS:
    n = 0
    for act in (1, 0):
        for i in range(9):
            pair(toy, act, (i - 4) * 0.16, f"{n:03d}", 800)
            n += 1
    for i in range(STEPS):
        pair(toy, (i + 1) / (STEPS + 1), 0, f"{i:03d}", 480)

n = 0
for pitch in (0.42, 0.21, 0, -0.21, -0.42):
    for yaw in YAWS:
        gx, gy = max(-0.42, min(0.42, yaw * 0.62)), max(-0.34, min(0.34, pitch * 0.75))
        view = (1, -yaw, 200, pitch, gx, gy)
        if part == "all":
            for mood, size in (("ok", 700), ("blink", 320), ("parla", 400)):
                shot("gecko", mood, size, 4, *view, f"{out}/gecko-{mood}-{n:03d}.png")
        if part in ("aux", "all"):
            shot("gecko", "ok", 256, 0, *view, f"{out}/gecko-ok-aux-{n:03d}.png")
        n += 1
