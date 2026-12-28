#!/usr/bin/env python3
"""Inventory local glTF assets without loading them into a browser or changing originals."""
import json, struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]
base=root/'public/assets/quaternius'
startup={base/'fast/Superhero_Male_FullBody.gltf',base/'clips/Idle_Loop.glb'}
model=json.loads((base/'fast/Superhero_Male_FullBody.gltf').read_text())
for item in model.get('buffers',[])+model.get('images',[]):
    uri=item.get('uri','')
    if uri and not uri.startswith('data:'): startup.add((base/'fast'/uri).resolve())
startup={p.resolve() for p in startup}
rows=[]
for p in sorted(base.rglob('*')):
    if not p.is_file(): continue
    row={'file':str(p.relative_to(root)),'bytes':p.stat().st_size,'startup':p.resolve() in startup}
    suffix=p.suffix.lower()
    try:
        if suffix=='.png':
            data=p.read_bytes()[:24]
            w,h=struct.unpack('>II',data[16:24]);row.update(width=w,height=h,rgba8_base_bytes=w*h*4,rgba8_with_mipmaps_bytes=round(w*h*4*4/3))
        elif suffix in ('.gltf','.glb'):
            if suffix=='.gltf': j=json.loads(p.read_text())
            else:
                with p.open('rb') as f:
                    header=f.read(20); magic,version,length,chunklen,chunktype=struct.unpack('<4sIIII',header)
                    if magic!=b'glTF' or chunktype!=0x4e4f534a: raise ValueError('invalid GLB JSON chunk')
                    j=json.loads(f.read(chunklen))
            acc=j.get('accessors',[])
            triangles=0
            for mesh in j.get('meshes',[]):
                for prim in mesh.get('primitives',[]):
                    if prim.get('mode',4)==4:
                        index=prim.get('indices',prim.get('attributes',{}).get('POSITION'))
                        if index is not None: triangles+=acc[index]['count']//3
            animations=j.get('animations',[])
            keys=sum(acc[a['samplers'][c['sampler']]['input']]['count'] for a in animations for c in a.get('channels',[]))
            row.update(triangles=triangles,materials=len(j.get('materials',[])),skins=len(j.get('skins',[])),bones_per_skin=[len(s.get('joints',[])) for s in j.get('skins',[])],animation_clips=len(animations),animation_channel_keyframes=keys)
    except (ValueError,KeyError,struct.error,json.JSONDecodeError) as e: row['audit_error']=str(e)
    rows.append(row)
for p in sorted((root/'assets').glob('*.zip')):
    rows.append({'file':str(p.relative_to(root)),'bytes':p.stat().st_size,'startup':False,'note':'Original downloaded archive; contents not enumerated here'})
out={'notes':['Startup means default normal play with one male character, animations enabled, hair disabled. Safe mode and cached requests differ. Images listed in glTF may include unused images.', 'Triangle count covers triangle primitives, not lines or strips. Keyframes sum animation input key counts over channels; shared input accessors are counted per channel.', 'Texture memory is an uncompressed RGBA8 estimate per image; driver formats, mipmaps, sharing and actual GPU allocation may differ.'],'assets':rows}
(root/'docs').mkdir(exist_ok=True)
(root/'docs/asset-inventory.json').write_text(json.dumps(out,indent=2)+'\n')
print(f'Inventoried {len(rows)} files in docs/asset-inventory.json')
