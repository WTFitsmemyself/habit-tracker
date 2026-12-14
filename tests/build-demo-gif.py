#!/usr/bin/env python3
"""Build a compact animated product tour from real iPhone PWA captures."""

from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SCREENSHOTS = ROOT / "docs" / "screenshots"
OUTPUT = ROOT / "docs" / "demo" / "habit-tracker-tour.gif"
SIZE = (390, 844)
HOLD_MS = 950
TRANSITION_MS = 90
TRANSITION_STEPS = 3


def load_screen(name: str) -> Image.Image:
    path = SCREENSHOTS / name
    if not path.is_file():
        raise FileNotFoundError(f"Missing screenshot: {path}")
    with Image.open(path) as source:
        return ImageOps.fit(
            source.convert("RGB"),
            SIZE,
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )


def main() -> None:
    screens = [
        load_screen("today-iphone-pwa.png"),
        load_screen("stats-iphone-pwa.png"),
        load_screen("settings-iphone-pwa.png"),
    ]

    rgb_frames: list[Image.Image] = []
    durations: list[int] = []

    for index, current in enumerate(screens):
        rgb_frames.append(current)
        durations.append(HOLD_MS)

        following = screens[(index + 1) % len(screens)]
        for step in range(1, TRANSITION_STEPS + 1):
            alpha = step / (TRANSITION_STEPS + 1)
            rgb_frames.append(Image.blend(current, following, alpha))
            durations.append(TRANSITION_MS)

    # Use a shared palette across all views to avoid color flicker between frames.
    palette_source = Image.new("RGB", (SIZE[0] * len(screens), SIZE[1]))
    for index, screen in enumerate(screens):
        palette_source.paste(screen, (index * SIZE[0], 0))
    palette = palette_source.quantize(colors=256, method=Image.Quantize.MEDIANCUT)

    indexed_frames = [
        frame.quantize(palette=palette, dither=Image.Dither.NONE)
        for frame in rgb_frames
    ]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    indexed_frames[0].save(
        OUTPUT,
        save_all=True,
        append_images=indexed_frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=2,
    )

    size_kb = OUTPUT.stat().st_size / 1024
    print(f"Created {OUTPUT} ({size_kb:.1f} KB, {len(indexed_frames)} frames)")


if __name__ == "__main__":
    main()
