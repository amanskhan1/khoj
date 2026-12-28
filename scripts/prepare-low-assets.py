"""Make smaller local texture copies for the low-cost playground profile.

Requires ImageMagick's `convert`; never changes the downloaded originals.
"""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1] / 'public/assets/quaternius'
size = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
if size not in (512, 1024):
    raise SystemExit('Texture size must be 512 or 1024')
LOW = ROOT / ('fast' if size == 512 else 'low')
LOW.mkdir(exist_ok=True)
models = ('Superhero_Male_FullBody.gltf', 'Superhero_Female_FullBody.gltf', 'Hair_SimpleParted.gltf')
textures = set()
for model in models:
    document = json.loads((ROOT / model).read_text())
    for image in document.get('images', []):
        if 'uri' in image:
            textures.add(image['uri'])
    for buffer in document.get('buffers', []):
        if 'uri' in buffer:
            buffer['uri'] = '../' + buffer['uri']
    (LOW / model).write_text(json.dumps(document))
    if model.startswith('Superhero_'):
        for material in document.get('materials', []):
            for key in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
                material.pop(key, None)
            pbr = material.get('pbrMetallicRoughness', {})
            pbr.pop('baseColorTexture', None)
            pbr.pop('metallicRoughnessTexture', None)
            pbr.update(baseColorFactor=[0.65, 0.68, 0.66, 1], metallicFactor=0, roughnessFactor=1)
        for key in ('textures', 'images', 'samplers'):
            document.pop(key, None)
        (LOW / model.replace('_FullBody.gltf', '_Geometry.gltf')).write_text(json.dumps(document, separators=(',', ':')))
for name in sorted(textures):
    subprocess.run(['convert', str(ROOT / name), '-resize', f'{size}x{size}>', str(LOW / name)], check=True)
print('Prepared', len(models), 'models and', len(textures), 'texture copies in', LOW)
