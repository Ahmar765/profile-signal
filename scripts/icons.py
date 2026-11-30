"""Generate compact local PNG icons without third-party image packages."""
from pathlib import Path
import math
import struct
import zlib

root = Path(__file__).resolve().parents[1] / 'extension' / 'icons'
root.mkdir(exist_ok=True)

def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)

for size in (16, 32, 48, 128):
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            nx, ny = x / size, y / size
            color = (24, 43, 37, 255)
            # Three ascending signal bars, intentionally simple at toolbar sizes.
            for bx, height in ((.22, .23), (.43, .40), (.64, .58)):
                if bx <= nx < bx + .13 and .77 - height <= ny < .77:
                    color = (180, 229, 158, 255)
            row.extend(color)
        rows.append(b'\0' + row)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b''.join(rows))) + chunk(b'IEND', b'')
    (root / f'{size}.png').write_bytes(png)
print('Generated four extension icons.')
