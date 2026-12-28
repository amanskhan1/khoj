# Character skeleton and outfit audit

The original ZIPs remain unchanged. This is a structural audit, not a visual animation or binding validation.

## Male
- Base body and peasant body have 65 and 65 joints; names equal: True; differing internal parent links: 0.
- Largest body/animation local rest quaternion differences: neck_01 17.1°, thumb_04_leaf_l 15.8°, thumb_04_leaf_r 15.8°, spine_03 14.2°, thumb_01_r 12.8°.
- Largest body/clothing local rest quaternion differences: thumb_01_r 16.9°, thumb_01_l 16.9°, thumb_04_leaf_l 14.4°, thumb_04_leaf_r 14.4°, thigh_r 13.6°.
- Body meshes: Face, Face.001, Sphere.005_Retopology.004. The main body includes the head and torso in the same mesh.

## Female
- Base body and peasant body have 65 and 65 joints; names equal: True; differing internal parent links: 0.
- Largest body/animation local rest quaternion differences: neck_01 23.2°, Head 14.6°, spine_03 11.6°, foot_r 9.5°, foot_l 9.5°.
- Largest body/clothing local rest quaternion differences: Head 14.5°, lowerarm_r 12.1°, lowerarm_l 12.1°, clavicle_r 11.6°, clavicle_l 11.6°.
- Body meshes: Eyebrows, Eyes, Superhero_Female. The main body includes the head and torso in the same mesh.

The Standard outfit archive contains separate arms, body, legs and feet for peasant and ranger outfits under its glTF Modular Parts directory. Its license states CC0 1.0. Matching joint names do not establish skinning compatibility. Safe integration still needs body masking/separation, bind-pose validation, and movement/pose visual tests. The archive’s Legacy README warns that retaining a complete base body causes clothing overlap; that warning is specifically in the Legacy folder.

Animation clips are now adjusted from source to target local rest transforms and cached per model and clip. An automated check confirms finite values, but visual correctness is not established for every animation. Hair and outfit meshes bind to matching body bones while retaining their own inverse bind matrices; fit on both sexes and all poses still requires visual validation. The experimental outfit mask removes only body triangles wholly inside outfit bounding boxes and may leave clipping or gaps.
