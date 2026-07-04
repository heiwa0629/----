"""
Generate simple tab bar icons as PNG files.
Creates 4 icon pairs (inactive gray + active mint green) for WeChat mini-program tab bar.
"""
import struct
import zlib
import os
import math

def create_png_data(width, height):
    """Create flat RGBA pixel array and a set_pixel helper."""
    flat = bytearray(width * height * 4)  # all zeros = transparent
    def set_px(x, y, r, g, b, a=255):
        if 0 <= x < width and 0 <= y < height:
            off = (y * width + x) * 4
            flat[off] = r
            flat[off+1] = g
            flat[off+2] = b
            flat[off+3] = a
    return flat, set_px

def write_png(filepath, raw, width, height):
    """Write raw RGBA bytes as a valid PNG file."""
    def chunk(chunk_type, data):
        c = chunk_type + data
        crc = struct.pack('>I', zlib.crc32(c) & 0xffffffff)
        return struct.pack('>I', len(data)) + c + crc
    sig = b'\x89PNG\r\n\x1a\n'
    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    # Prepend filter byte 0 to each row
    filtered = b''
    row_size = width * 4
    for y in range(height):
        filtered += b'\x00' + bytes(raw[y * row_size:(y + 1) * row_size])
    compressed = zlib.compress(filtered)
    png = sig + chunk(b'IHDR', ihdr) + chunk(b'IDAT', compressed) + chunk(b'IEND', b'')
    with open(filepath, 'wb') as f:
        f.write(png)

def hex_to_rgb(hex_str):
    h = hex_str.lstrip('#')
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)

def draw_circle(sp, cx, cy, r, color, thickness=1):
    """Draw circle outline."""
    cr, cg, cb = color
    for angle in range(0, 360, 3):
        x = int(cx + r * math.cos(angle * math.pi / 180))
        y = int(cy + r * math.sin(angle * math.pi / 180))
        for dx in range(-thickness, thickness+1):
            for dy in range(-thickness, thickness+1):
                sp(x+dx, y+dy, cr, cg, cb)

def draw_line(sp, x1, y1, x2, y2, color, thick=2):
    """Draw a line using Bresenham-ish approach."""
    cr, cg, cb = color
    dx = abs(x2 - x1)
    dy = abs(y2 - y1)
    steps = max(dx, dy)
    if steps == 0:
        steps = 1
    for i in range(steps + 1):
        t = i / steps
        x = int(x1 + (x2 - x1) * t)
        y = int(y1 + (y2 - y1) * t)
        for dx2 in range(-thick, thick+1):
            for dy2 in range(-thick, thick+1):
                sp(x+dx2, y+dy2, cr, cg, cb)

def fill_rect(sp, x, y, w, h, color, alpha=255):
    cr, cg, cb = color
    for dx in range(w):
        for dy in range(h):
            sp(x+dx, y+dy, cr, cg, cb, alpha)

def draw_rect(sp, x, y, w, h, color, thickness=1):
    cr, cg, cb = color
    for i in range(w):
        for t in range(thickness):
            sp(x+i, y+t, cr, cg, cb)
            sp(x+i, y+h-1-t, cr, cg, cb)
    for i in range(h):
        for t in range(thickness):
            sp(x+t, y+i, cr, cg, cb)
            sp(x+w-1-t, y+i, cr, cg, cb)

# ===== Icon drawing functions =====

def draw_checkin(sp, r, g, b):
    """Check-in icon: circle with paw print inside."""
    color = (r, g, b)
    # Large circle
    draw_circle(sp, 40, 38, 22, color, 2)
    # Small paw dots
    draw_circle(sp, 30, 28, 5, color, 1)
    draw_circle(sp, 50, 28, 5, color, 1)
    draw_circle(sp, 30, 44, 4, color, 1)
    draw_circle(sp, 50, 44, 4, color, 1)
    # Center pad
    draw_circle(sp, 40, 38, 7, color, 1)

def draw_calendar(sp, r, g, b):
    """Calendar icon."""
    color = (r, g, b)
    light = (r, g, b, 40)
    # Calendar body
    draw_rect(sp, 18, 22, 45, 42, color, 2)
    # Fill light
    fill_rect(sp, 20, 24, 41, 38, color, 30)
    # Top bar
    fill_rect(sp, 18, 14, 45, 10, color, 255)
    draw_rect(sp, 18, 14, 45, 10, color, 1)
    # Date lines
    for row_y in [32, 40, 48, 56]:
        draw_line(sp, 24, row_y, 57, row_y, color, 1)
    # Top nubs
    fill_rect(sp, 26, 9, 8, 7, color)
    fill_rect(sp, 47, 9, 8, 7, color)

def draw_stats(sp, r, g, b):
    """Stats icon: bar chart."""
    color = (r, g, b)
    # Three bars of different heights
    bars = [(20, 18, 52), (38, 12, 42), (56, 14, 34)]
    for bx, bw, bottom_y in bars:
        fill_rect(sp, bx, bottom_y, bw, 62 - bottom_y, color)
    # Baseline
    fill_rect(sp, 16, 60, 50, 3, color)

def draw_mine(sp, r, g, b):
    """Mine icon: person silhouette."""
    color = (r, g, b)
    light = (r, g, b, 60)
    # Head circle
    draw_circle(sp, 40, 22, 10, color, 2)
    # Body arc (shoulders to mid)
    for angle in range(180, 360, 3):
        x = int(40 + 18 * math.cos(angle * math.pi / 180))
        y = int(42 + 12 * math.sin(angle * math.pi / 180))
        for dx in range(-1, 2):
            sp(x+dx, y, r, g, b)
    # Body fill
    for y in range(35, 58):
        for x in range(22, 59):
            dx = (x - 40) / 18
            dy = (y - 45) / 13
            if dx*dx + dy*dy < 0.85:
                sp(x, y, r, g, b, 50)
    # Bottom curve
    for angle in range(0, 180, 3):
        x = int(40 + 18 * math.cos(angle * math.pi / 180))
        y = int(42 + 12 * math.sin(angle * math.pi / 180))
        for dx in range(-1, 2):
            sp(x+dx, y, r, g, b)

# ===== Generate all icons =====

SIZE = 81
COLORS = {
    'inactive': '#999999',
    'active': '#7ac5a6'
}

ICONS = [
    ('tab-checkin', draw_checkin),
    ('tab-calendar', draw_calendar),
    ('tab-stats', draw_stats),
    ('tab-mine', draw_mine),
]

os.makedirs('images', exist_ok=True)

for name, draw_fn in ICONS:
    for variant, color_hex in COLORS.items():
        fname = f'{name}' if variant == 'inactive' else f'{name}-active'
        raw, sp = create_png_data(SIZE, SIZE)
        r, g, b = hex_to_rgb(color_hex)
        draw_fn(sp, r, g, b)
        write_png(f'images/{fname}.png', raw, SIZE, SIZE)
        print(f'Created images/{fname}.png ({SIZE}x{SIZE})')

print('\nAll 8 tab bar icons generated successfully!')
