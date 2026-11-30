# Working and thinking pose atlas

Generated with the built-in image_gen tool on30November2026. Selected output: `public/brand/ryan-jenn-work-v2.webp`,1536×1024,3columns×2rows. Rows Ryan/Jenn; columns thinking,working,handoff. Transparent raster3D-style artwork, not a new character mesh. Faces and proportions reference the approved chibi master.

## Pose generation

Use case: identity-preserve. Create a genuinely transparent 3D-style chibi pose atlas from the supplied APPROVED Ryan (left) and Jenn (right) identity master. Keep exactly their head-heavy chibi proportions, eyes, face shape, small closed-mouth smiles, hair silhouettes, black outfits, warm skin and detailed high fidelity 3D materials. No extra characters. This is not pixel art.
Canvas wide 3:2, ideally1536x1024; THREE equal columns by TWO equal rows, precisely SIX full-body figures in total, each fully inside one512x512 cell. Row1 Ryan, row2 Jenn. All equal visible height about440px, centered atcellx256, soles atlocaly480, hair topnear40. Large clear transparent gaps between cells; no crossing frames.
Column1 BOTH: thoughtful pose, one hand gently at chin, other hand relaxed by side, eyebrows and calm facial expression identical to reference.
Column2 BOTH: focused working pose, gaze slightly down and inward toward an imaginary small floating interface, both hands extended forward at waist height with relaxed fingers ready to type. No actual keyboard, no furniture or props rendered; we will add a translucent interface in website code. Same head scale and face.
Column3 BOTH: friendly handoff pose, one small open palm extended sideways as if passing work to a teammate, other hand relaxed. Same calm closed-mouth expression.
Three-quarter right-facing view for all cells, same camera and lighting; slight variations onlyin arm pose, no leg walking. Both feet remain clearly planted and separately visible with identical baseline in all6figures. Tiny torso,short legs; head about60% totalheight. Ryan: swept dark brown quiff,charcoalminiaturesuit,whiteshirt,blackshoes. Jenn: long dark wavy side-parted hair,blacksleevelessdress,goldhoops,blackankleboots.
Premium warm studio key with restrained purple/cyan edges, satin sculpted hair, matte textile. TRUE clear alpha,no painted background,no glows,no floor/contactshadows,no checklists/notepads/paper/tablets/UI,text,labels,watermark. Only six clean separated character cutouts, no hands crossing cell boundaries.

## Alpha cleanup

Use case: background-extraction. Edit this exact supplied six-character atlas. Keep every character pixel/pose/face/outfit/position/size/cell registration unchanged. Remove ALL backdrop, including the gray/mauve/cyan background glow, atmospheric haze, and soft colored clouds BETWEEN characters. Output true clean transparency: outside the six character silhouettes alpha must be zero, not partly transparent grey or colored haze. Keep only the actual hair, skin, clothing and shoes of the six figures, with normal antialiasing at their silhouette edges. Preserve the natural colored light ON the hair/clothes, but remove detached glow OUTSIDE the silhouettes. No redraw, no reposition, no new shadows. Preserve 1536x1024 dimensions and 3columns×2rows layout exactly. This is background removal only.

The selected cleaned master has58.7% pixels with alpha<10 and39.6% with alpha>=240. Each character uses fixed scale (485px reference height), foot baseline499, and measured shoe centers: Ryan298.5/268/257; Jenn298.5/268.5/257.5. Runtime registration prevents side-to-side foot drift when poses change. Thinking, typing and handoff poses are staged in code with a translucent work surface, task speech and a handoff packet.
