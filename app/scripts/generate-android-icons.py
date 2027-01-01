from pathlib import Path
from PIL import Image

project_root = Path(__file__).resolve().parent.parent
source = Path("/home/ubuntu/upload/icon.png")
resource_root = project_root / "android" / "app" / "src" / "main" / "res"

if not source.exists():
    raise FileNotFoundError(f"Missing source icon: {source}")

source_image = Image.open(source).convert("RGBA")
if source_image.width != source_image.height:
    size = min(source_image.width, source_image.height)
    left = (source_image.width - size) // 2
    top = (source_image.height - size) // 2
    source_image = source_image.crop((left, top, left + size, top + size))

launcher_sizes = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
foreground_sizes = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}

for density, pixels in launcher_sizes.items():
    destination = resource_root / f"mipmap-{density}"
    image = source_image.resize((pixels, pixels), Image.Resampling.LANCZOS)
    for name in ("ic_launcher.png", "ic_launcher_round.png"):
        image.save(destination / name, "PNG", optimize=True)

for density, pixels in foreground_sizes.items():
    destination = resource_root / f"mipmap-{density}"
    image = source_image.resize((pixels, pixels), Image.Resampling.LANCZOS)
    image.save(destination / "ic_launcher_foreground.png", "PNG", optimize=True)

print("Android launcher icons generated from the supplied icon")
