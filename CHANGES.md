# Drop In configurator: changes (17 Dec)

1. **Dimensions in inches.** W × D × H is shown in the caption and the info line. In 3D there are dimension lines with labels. In the 2D plan, width and depth are marked. The Dimensions button turns them on and off.
2. **Adding sections in 3D.** At every free end of a sofa there is a + and a dashed footprint on the floor. Clicking + adds a seat and opens Build your own. Clicking a section in 3D selects it (outline) and shows Rotate / Remove / Arm / Back.
3. **2D and 3D in one view.** A 3D | 2D plan switch at the top of the gallery. The plan is a top view with the same + and section selection. The small plan has been removed from the Build your own panel.
4. **No photos or renders.** Everything is built from GLB: the main view, all 8 size cards (snapshots in the chosen fabric) and the PDF. Sizes with tables are laid out from the three sections plus simple stand-in tables (code in `dropin-viewer.mjs`, `table()`), until NBF sends table models. Their composition is in `dropin.json` → `presets[].layout / tables`, in cm.
5. **Render button (stand-in).** It shows progress, then a still of the current view at 1600×1200, with Download. This is where the real render service will connect.

Card dimensions are now calculated from the models, so they no longer disagree with Build your own. Analytics: new events `cfg_view_mode` and `cfg_render`; `cfg_360` has been renamed to `cfg_3d`.

Files: `embed/nbf.js`, `embed/dropin-viewer.mjs`, `assets/clients/nbf/dropin.json`. `index.html` is the demo page.

## Build your own, round 2 (17 Dec, evening)

- **Pieces are shown as pictures.** Each piece card in Build your own is a 3D snapshot of the module in the chosen fabric. Under it are the name, one line on what it is ("Seat with a back, no arms" / "Back on two sides; turns or closes an end" / "Ottoman: no back, no arms"), the width and the price.
- **Pieces between sections.** There is a small + on every seam between sections: in the row, in the wings, and between a corner and the first seat of its wing. It appears in 3D and on the 2D plan. The + at the ends stays as it was. Any + opens a chooser with the three pieces. A piece that can't go in that spot is greyed out, with the reason in a tooltip; for example, a corner only goes at an end.
- **The selected section** is shown as a card with its picture. Its actions now have clear names: Rotate / Make it a corner / Make it an armless seat / Make it an ottoman / Add a back / Remove.
- Logic: `placed()` in nbf.js. An end goes through `M.add`. A seam inserts into `row` or `wings[side]`, then runs `M.check`. New analytics event: `cfg_chooser`.

## Phone and the + (17 Dec, late evening)

- **Loveseat is the default** (`defaultPreset` in dropin.json and `data-preset` on the page).
- **The + show only in Build your own.** They appear after you press "+ Build your own" or tap a section, and go away on Done. Under the view there is a bar: "Building · tap + to add a piece · Done". When a section is selected, the bar holds its picture and actions instead: Rotate / To corner / To ottoman / Remove.
- **Bigger + on phones.** End + is 44 px and between-sections + is 36 px on touch screens, each with a larger invisible tap area. They are white with an accent border and fill in when pressed. In the 2D plan they are drawn at the screen's real size, so they don't shrink on a phone.
- **Phone layout.** The gallery is square, the camera frames the sofa tighter, and the toolbar sits in a row above the view so it no longer covers the model. On a narrow screen, Dimensions becomes "W×H". While building on a phone, the 3D dimension lines hide (W×D×H stays in the caption under the view) so the + have room.

## 17 Dec, 19:15

- Dimensions are off by default; the Dimensions button turns them on.
- Depth (D) is now drawn on the left side, both in 3D and on the 2D plan, so it no longer crowds the height (H).

## 17 Dec, 19:40

- The + show only while the pointer is over the sofa or a +, or while a section is selected. They hide 0.9 s after the pointer leaves. The same rule applies on the 2D plan. On a phone they appear after you tap the sofa.
- Fixed: after Render, the dashed + footprints on the floor stayed visible.
- The Render progress now takes 1.7 s.

To put it online: upload this folder as it is to any static host (index.html at the root). Nothing runs on a server.

## 21 Dec: building like a game, new materials, baked shadows

- **Building like a game.** The floating + are gone. Free places are now marks on the floor: a dashed square at the ends, and a ring between sections, in front of the seam. Pointing at a mark shows a see-through preview of the piece in its real place. The wheel changes the piece (Armless / Backless / Corner, only the ones that fit there), and a click places it. Pointing at a section and scrolling swaps it for the next piece that fits. The wheel zooms everywhere else. A hint by the pointer says what will happen.
- **On a phone or the 2D plan.** Tapping a mark shows the preview with a bar: ‹ piece › · Add $ · Cancel. A picked section has ‹ › arrows to swap it.
- **Upholstery.** A Fabric | Vinyl switch:
  - Vinyl: Chestnut, Black, Gray.
  - Fabric: Orange, Navy, Green, Light Gray.
  - The colours are matched to NBF's renders. The textures are tileable, at the same scale on every module (`assets/clients/nbf/uph/`).
  - Vinyl uses a pebbled grain, clearcoat and studio reflections. Fabric is micro-suede with sheen.
  - Material settings are in `dropin.json` → `upholstery`, colours in `fabrics[].tint`.
- **Baked shadows.** Each GLB has an ambient-occlusion map, baked in Blender Cycles (2048 px, with a floor under the piece). It goes on a second UV set (TEXCOORD_1) as `occlusionTexture`, on every material. The upholstery's UV0 was redone as box mapping at one scale (1 unit = 45 cm), so the texture no longer stretches or changes scale from module to module.
- The scripts are in the Archivizer working folder (bake.py, assemble.mjs, textures.py).

## 21 Dec, afternoon: dragging pieces, cleaner view

- **Tray under the view.** The pieces (Armless / Backless / Corner, with picture and price) now sit right under the 3D view. Drag one onto the sofa: marks that take it are accent-coloured, the ones that don't are blue. The piece snaps to the nearest mark that takes it (within about 150 px) with a see-through preview, and drops there. Tapping a piece adds it at the first free end. A piece with no place in the layout is blue in the tray.
- **The Build your own panel on the right is gone.** Undo / Reset / Done are in the bar under the view.
- **Marks show only while a piece is dragged.** When Build your own opens, they also show for about 2.5 s as a hint, then fade out. They no longer get in the way when you are just looking at the sofa.
- **No more overlapping marks.** A ring between sections moves out or slides along the seam to the nearest free spot, so it never sits on an end mark or another ring.
- **Selection.** The orange box is gone; the selected section glows softly, and a section under the pointer a little.
- **Fabric is the default** (Orange), and Fabric comes first in the switch.

## 21 Dec, 16:10: click instead of drag

- **Showing the +.** A click on the sofa shows them; a click beside it (in 3D or on the plan) hides them. Done hides them too.
- **End marks.** The dashed rectangles at the ends are the buttons, with a + drawn into them in perspective.
- **Between sections.** The + no longer sits on the product: it is a small round button above the sofa, on a thin leader line up from the seam, like a callout.
- **Choosing a piece.** A click on any + chooses the place. The bar says "At the right end / Between sections · choose a piece below · Cancel". In the tray, the pieces that fit there are normal and the ones that don't are blue. Pointing at a piece shows it see-through in place, and a click adds it. Dragging still works.
- **2D.** The + at the ends is now the same size as the + between sections.

## 21 Dec, 16:20: the + between sections

- The + now show as soon as the pointer is on the sofa, with no need to open Build your own first. They fade out about a second after the pointer leaves. On a phone they appear after a tap on the sofa, and a tap beside it hides them.
- The + between sections are small dark dots with a white +, sitting right on each seam just above the backrest; the leader line is gone.

## 21 Dec, 16:30

- The + show after a click on the sofa (not on hover); a click beside it hides them.
- Between sections, the + is raised above the sofa on a leader line, so it never covers the product.
- A selected section is no longer lightened. It gets an accent outline on the floor under it and a name tag in front of it ("Armless seat"). The hint by the pointer shows only while the + are on.

## 21 Dec, 16:35

- A click on a + puts the piece in at once (the one shown see-through; the wheel can change it before the click). The new piece is then selected, so ‹ › under the view swap it.
- Every seam gets its +, the loveseat included (the floor-collision filter for rings is gone, as the + now stand above the sofa). Where two + would touch on screen, one steps aside.

## 21 Dec, 16:40

- **Change a section from the tray.** Tap a section, then pick from the tray below: its current piece is outlined, pieces that can't go in its place are blue, and a tap swaps it (Undo works).
- **+ between sections back on the floor.** A ring lies in front of each seam. Where it would touch an end mark, a section or another ring, it takes the nearest free spot (further out, or slid along the seam); it is never dropped. A click on a + still puts the shown piece in at once.

## 21 Dec · Inserting a seat between neighbours

- Round + buttons sit on the cushion joints. The 3D view and plan use the same shared edge, including where a wing joins a corner. Dashed outlines still extend the ends.
- The buttons follow the sofa as it turns. Closely spaced buttons make room for each other, with a short line to the joint when needed.
- Tap + to insert in one step. Undo and Done stay available while the new seat is selected.

## 21 Dec · Clear view of the upholstery

- In 3D the round + buttons now sit outside the sofa. Short lines point to the joints. While these controls are shown, the camera leaves space for them even when zoomed in.
- Removed the floating seat name and hover text. When you scroll over a +, the tray below the model highlights the piece that will be inserted.

## 21 Dec · Single row below the sofa

- The three piece cards share one row with a larger Rotate button when an armless or backless seat is selected. It turns the selection 90° clockwise. Corners still follow the layout.
- Removed the extra action bars, instructions and caption. Click an empty area of the view or press Escape to finish editing.
