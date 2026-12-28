# Indian police and modern clothing: asset assessment

## Existing assets

- `Universal Base Characters[Standard].zip`: the actual archive contains male and female **Superhero** full bodies in glTF and FBX. The two provided glTF bodies have zero morph targets. The archive does not contain a separate Regular body mesh; `Eyebrows_Regular` is a hairstyle/eyebrow asset, not a regular-proportioned body. No existing body has been replaced.
- `Modular Character Outfits - Fantasy[Standard].zip`: peasant/ranger arms, bodies, legs, footwear and accessories, not the required police/civilian garments. Recoloring them is not an adequate substitute.
- `Universal Animation Library[Standard].zip`: animations, not clothing.
- Blender was not found on PATH or in the common `/usr/bin`, `/usr/share`, `/opt`, Snap and user-local locations checked on this machine. Custom garment creation, skin weight transfer and export have therefore not been performed.

## Candidate downloads

Use `/mnt/ssd-storage/khoj/assets/` for manual downloads; keep the original file names. Do not replace existing ZIPs. Archive names for the first two packs were not exposed by the checked official pages, so they must be read from the manual download screen.

1. **Ultimate Modular Men Pack**, free download, CC0, [official page](https://quaternius.com/packs/ultimatemodularcharacters.html). Eleven animated modular characters and four swappable model sections are advertised. This is a candidate source for civilian parts, not a confirmed supply of the requested detailed garments. The exact rig, topology, proportions, matching with the existing 65-bone body and source rest pose have not been inspected. In Blender, likely tasks include separating usable pieces, fitting, weight transfer, body masking and exporting; compatibility must be measured after download.
2. **Ultimate Modular Women Pack**, free download, CC0, [official page](https://quaternius.com/packs/ultimatemodularwomen.html). Ten animated modular characters and four swappable sections are advertised, with a humanoid rig version. Exact clothing, rig equivalence and suitability for a kurti are unverified. Blender work and compatibility checks are the same as above.
3. **Indian Police Officer** from [Mint's official page](https://mint.gg/free-3d-models/indian-police-officer), optional reference, free CC0. The site describes a 1.5 MB static GLB with one mesh, no skeleton and no skin weights. Treat it as visual reference only. Turning it into an animated compatible garment would require separation/remodeling, a compatible bind pose, rigging and weight painting; its static shape must not be assumed to fit the current characters. The browser-download filename is not verified. Download is not essential to view the online reference.
4. **Universal Base Characters — Source**, optional paid alternative for regular-proportioned bodies, [official product page](https://quaternius.com/packs/universalbasecharacters.html), [official purchase listing](https://quaternius.itch.io/universal-base-characters/purchase). The product page advertises Regular male and female proportions and Universal Animation Library compatibility for the full kit; the already downloaded Standard archive does not contain those models. The listed `Universal Base Characters[Source].zip` costs US$19.99 at the time checked and includes source files, but actual rig and POC fit still need inspection before replacement. CC0 applies to the creator's pack. Purchase is optional, not required to continue the current scene, and the file has not been downloaded.

## Intended original police designs

Create a fictional **KHOJ District Police** identity rather than copying a real agency badge. The inspector and constable should both use separately skinned khaki short-sleeve collared shirts with two flap pockets, matching trousers, brown belts and formal footwear. Add removable peaked caps, nameplates and epaulettes; distinguish rank through original fictional shoulder tabs and nameplates. P01 and P02 use different hair/face and rank details. Accessories should be separate geometry with transform or skin binding appropriate to their moving parent bones.

## Integration gates

Before calling a garment complete: verify archive license, extract only into separate runtime directories, compare joint names and hierarchy, calculate rest/bind transforms, transfer and inspect weights, hide only body regions genuinely covered by the garment, retain hands/head, test idle/walk/run/turn/sit/talk for both body shapes, check repeated changes and renderer memory, and run a five-character foreground benchmark. The current prototype's bounding-box body mask is approximate and not an acceptable final anti-clipping solution by itself.
