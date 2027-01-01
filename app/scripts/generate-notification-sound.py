import math
import os
import struct
import wave

sample_rate = 44100
duration_seconds = 0.55
output = "/home/ubuntu/teacher-assistant-web-v2/android/app/src/main/res/raw/teacher_alert.wav"
os.makedirs(os.path.dirname(output), exist_ok=True)

with wave.open(output, "w") as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(sample_rate)
    frames = []
    total = int(sample_rate * duration_seconds)
    for index in range(total):
        t = index / sample_rate
        envelope = min(1, index / (sample_rate * 0.02), (total - index) / (sample_rate * 0.08))
        signal = (math.sin(2 * math.pi * 880 * t) + 0.45 * math.sin(2 * math.pi * 1320 * t)) * 0.38 * max(0, envelope)
        frames.append(struct.pack("<h", int(max(-1, min(1, signal)) * 32767)))
    wav.writeframes(b"".join(frames))
