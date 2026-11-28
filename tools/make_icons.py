#!/usr/bin/env python3
"""Erzeugt die PWA-Icons (PNG) ohne externe Abhängigkeiten."""
import struct, zlib, math

def write_png(path, w, h, pixels):
    raw = b"".join(b"\x00" + bytes(pixels[y*w*4:(y+1)*w*4]) for y in range(h))
    def chunk(t, d):
        c = t + d
        return struct.pack(">I", len(d)) + c + struct.pack(">I", zlib.crc32(c))
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)

def make_icon(size):
    px = bytearray(size * size * 4)
    green = (46, 125, 50)
    white = (255, 255, 255)
    r_bg = size * 0.18
    for y in range(size):
        for x in range(size):
            idx = (y * size + x) * 4
            # abgerundetes Quadrat
            cx = min(x, size - 1 - x)
            cy = min(y, size - 1 - y)
            if cx < r_bg and cy < r_bg and (r_bg - cx) ** 2 + (r_bg - cy) ** 2 > r_bg ** 2:
                px[idx+3] = 0
                continue
            px[idx:idx+4] = bytes(green) + b"\xff"

    def fill_circle(cx, cy, rad, col):
        for y in range(max(0, int(cy - rad)), min(size, int(cy + rad) + 1)):
            for x in range(max(0, int(cx - rad)), min(size, int(cx + rad) + 1)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad:
                    i = (y * size + x) * 4
                    px[i:i+4] = bytes(col) + b"\xff"

    def fill_poly(pts, col):
        ys = [p[1] for p in pts]
        for y in range(max(0, int(min(ys))), min(size, int(max(ys)) + 1)):
            xs = []
            n = len(pts)
            for i in range(n):
                x1, y1 = pts[i]
                x2, y2 = pts[(i + 1) % n]
                if (y1 <= y < y2) or (y2 <= y < y1):
                    xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for k in range(0, len(xs) - 1, 2):
                for x in range(max(0, int(math.ceil(xs[k]))), min(size, int(math.ceil(xs[k+1])))):
                    i = (y * size + x) * 4
                    px[i:i+4] = bytes(col) + b"\xff"

    def thick_line(x1, y1, x2, y2, t, col):
        fill_poly([(x1 - t, y1), (x1 + t, y1), (x2 + t, y2), (x2 - t, y2)], col)

    s = size / 512.0
    # Griff + Korpus des Einkaufswagens
    thick_line(96*s, 112*s, 150*s, 112*s, 10*s, white)          # Griff horizontal
    thick_line(150*s, 112*s, 190*s, 250*s, 10*s, white)          # Griff schräg
    fill_poly([(180*s, 250*s), (400*s, 250*s), (370*s, 360*s), (205*s, 360*s)], white)  # Korb
    fill_circle(225*s, 410*s, 30*s, white)                       # Rad links
    fill_circle(350*s, 410*s, 30*s, white)                       # Rad rechts
    write_png("icons/icon-%d.png" % size, size, size, px)

make_icon(192)
make_icon(512)
print("Icons erstellt: icons/icon-192.png, icons/icon-512.png")
