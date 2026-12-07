"""Generate synthetic private MP4s only; never contacts the database.

Requires Pillow and an operator-supplied FFmpeg executable. No overwrite.
"""
import argparse
import io
import json
import math
from pathlib import Path
import subprocess
from datetime import datetime, timedelta, timezone
from PIL import Image, ImageDraw, ImageFont


def generate(output, ffmpeg):
    entries = json.loads(Path(__file__).with_name("demo-recordings.json").read_text())
    output.mkdir(parents=True, exist_ok=True)
    font_path = Path("C:/Windows/Fonts/consola.ttf")
    font = ImageFont.truetype(str(font_path), 22)
    small = ImageFont.truetype(str(font_path), 16)
    for entry in entries:
        destination = output / entry["filename"]
        if destination.exists():
            print(f"SKIP existing: {destination.name}")
            continue
        # -n refuses to overwrite. Baseline H.264 + yuv420p + faststart for Chrome.
        process = subprocess.Popen([str(ffmpeg), "-hide_banner", "-loglevel", "error", "-n",
            "-f", "image2pipe", "-vcodec", "png", "-framerate", "2", "-i", "pipe:0",
            "-an", "-c:v", "libx264", "-profile:v", "baseline", "-pix_fmt", "yuv420p",
            "-r", "10", "-g", "20", "-crf", "25", "-movflags", "+faststart", str(destination)],
            stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        start = datetime.fromisoformat(entry["waktuMulai"].replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=7)))
        try:
            for frame in range(entry["durationSeconds"] * 2):
                image = Image.new("RGB", (640, 360), "#142633")
                draw = ImageDraw.Draw(image)
                for x in range(0, 640, 40):
                    draw.line((x, 105, x, 325), fill="#223a48")
                for y in range(105, 326, 40):
                    draw.line((0, y, 640, y), fill="#223a48")
                draw.text((20, 20), "SAFE SPACE | REKAMAN SIMULASI", font=font, fill="#90eee0")
                draw.text((20, 55), entry["kodeKamera"], font=font, fill="white")
                clock = start + timedelta(seconds=frame / 2)
                draw.text((20, 90), clock.strftime("%d-%m-%Y %H:%M:%S WIB"), font=small, fill="white")
                x = 50 + int((frame * 4) % 530)
                y = 220 + int(35 * math.sin(frame / 10))
                draw.ellipse((x - 12, y - 12, x + 12, y + 12), fill="#42d4bc")
                draw.text((20, 335), "VIDEO SINTETIS - BUKAN CCTV KAMPUS", font=small, fill="#b4c9d4")
                buffer = io.BytesIO()
                image.save(buffer, format="PNG")
                process.stdin.write(buffer.getvalue())
            process.stdin.close()
            errors = process.stderr.read()
            if process.wait() != 0:
                raise RuntimeError("FFmpeg failed: " + errors.decode(errors="replace")[:300])
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
        print(f"CREATED {destination.name}: {entry['durationSeconds']} seconds")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--ffmpeg", type=Path, required=True)
    args = parser.parse_args()
    generate(args.output.resolve(), args.ffmpeg.resolve())
