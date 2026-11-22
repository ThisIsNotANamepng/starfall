# Writes res/mipmap/ic_launcher.png: navy disc with a gold falling star (stdlib only).
import zlib, struct, math, sys
N = 192; out = sys.argv[1]
def px(x, y):
    cx, cy = x - N/2 + .5, y - N/2 + .5
    if math.hypot(cx, cy) > N/2 - 2: return (0, 0, 0, 0)
    # five-point star centred slightly low-right, with a streak to the upper left
    sx, sy = cx - 14, cy - 10
    a = math.atan2(sy, sx); r = math.hypot(sx, sy)
    k = math.cos(5 * a + math.pi / 2)
    if r < 26 + 22 * (k + 1) / 2 * 1.4 - 10: return (0xc9, 0xa2, 0x27, 255)
    # streak: points along the line y = x near upper-left
    d = abs(cx - cy) / math.sqrt(2); t = -(cx + cy) / math.sqrt(2)
    if 0 < t < 70 and d < 6 * (1 - t / 70): return (0xc9, 0xa2, 0x27, 200)
    return (0x14, 0x23, 0x3f, 255)
raw = b''.join(b'\0' + bytes(c for x in range(N) for c in px(x, y)) for y in range(N))
ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
open(out, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', N, N, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
