"""Create a compact GLB containing only the POC's animation clips.

The user-supplied animation GLB remains unchanged. This exporter copies the
referenced accessors and buffer views without resampling animation keyframes.
"""
import json
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[1] / 'public/assets/quaternius'
SOURCE = ROOT / 'UAL1_Standard.glb'
CLIPS = {'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
         'Idle_Talking_Loop', 'Sitting_Enter', 'Sitting_Idle_Loop',
         'Sitting_Talking_Loop', 'Sitting_Exit', 'Interact'}
if len(sys.argv) > 2 or (len(sys.argv) == 2 and sys.argv[1] not in CLIPS):
    raise SystemExit('Pass one supported clip name, or no argument for all clips')
if len(sys.argv) == 2:
    CLIPS = {sys.argv[1]}
    DESTINATION = ROOT / 'clips' / (sys.argv[1] + '.glb')
    DESTINATION.parent.mkdir(exist_ok=True)
else:
    DESTINATION = ROOT / 'UAL1_playground.glb'

data = SOURCE.read_bytes()
magic, version, total = struct.unpack_from('<4sII', data, 0)
if magic != b'glTF' or version != 2 or total != len(data):
    raise ValueError('Expected a complete glTF 2.0 binary')
json_size, json_type = struct.unpack_from('<I4s', data, 12)
if json_type != b'JSON':
    raise ValueError('Missing JSON chunk')
document = json.loads(data[20:20 + json_size])
bin_offset = 20 + json_size
bin_size, bin_type = struct.unpack_from('<I4s', data, bin_offset)
if bin_type != b'BIN\x00':
    raise ValueError('Missing binary chunk')
binary = data[bin_offset + 8:bin_offset + 8 + bin_size]
animations = [clip for clip in document['animations'] if clip.get('name') in CLIPS]
if {clip.get('name') for clip in animations} != CLIPS:
    raise ValueError('Some required animation clips are missing')
accessor_ids = sorted({sampler[key] for clip in animations for sampler in clip['samplers'] for key in ('input', 'output')})
old_accessors, old_views = document['accessors'], document['bufferViews']
if any('sparse' in old_accessors[i] or 'bufferView' not in old_accessors[i] for i in accessor_ids):
    raise ValueError('Unexpected animation accessor format')
view_ids = sorted({old_accessors[i]['bufferView'] for i in accessor_ids})
view_map = {old: new for new, old in enumerate(view_ids)}
accessor_map = {old: new for new, old in enumerate(accessor_ids)}
new_binary = bytearray()
views = []
for i in view_ids:
    view = dict(old_views[i])
    if view.get('buffer', 0) != 0:
        raise ValueError('Unexpected external animation buffer')
    while len(new_binary) % 4:
        new_binary.append(0)
    start, length = view.get('byteOffset', 0), view['byteLength']
    view['byteOffset'] = len(new_binary)
    new_binary.extend(binary[start:start + length])
    views.append(view)
accessors = []
for i in accessor_ids:
    accessor = dict(old_accessors[i])
    accessor['bufferView'] = view_map[accessor['bufferView']]
    accessors.append(accessor)
for clip in animations:
    for sampler in clip['samplers']:
        sampler['input'] = accessor_map[sampler['input']]
        sampler['output'] = accessor_map[sampler['output']]
for node in document['nodes']:
    for key in ('mesh', 'skin', 'weights'):
        node.pop(key, None)
for key in ('materials', 'meshes', 'skins'):
    document.pop(key, None)
document.update(animations=animations, accessors=accessors, bufferViews=views,
                buffers=[{'byteLength': len(new_binary)}])
encoded = json.dumps(document, separators=(',', ':')).encode()
encoded += b' ' * (-len(encoded) % 4)
new_binary.extend(b'\x00' * (-len(new_binary) % 4))
total = 12 + 8 + len(encoded) + 8 + len(new_binary)
DESTINATION.write_bytes(struct.pack('<4sII', b'glTF', 2, total) +
                        struct.pack('<I4s', len(encoded), b'JSON') + encoded +
                        struct.pack('<I4s', len(new_binary), b'BIN\x00') + new_binary)
print(f'{SOURCE.name}: {len(data):,} bytes; {DESTINATION.name}: {total:,} bytes; {len(animations)} clips')
