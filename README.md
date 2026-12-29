# Print Export (Figma plugin)

Exports one or many frames as:

- **Print PDF**: final size, optional bleed, optional crop marks, CMYK, all vector.
- **Illustrator .ai**: opens with plain paths and clipping paths, with no broken opacity
  masks. The artboard is the trim size and the artwork runs into the bleed.
- **One multi-page PDF**: every selected frame as a page, each page at its own size.

Everything runs locally inside Figma. Nothing is uploaded.

## Install (once)

1. Open the **Figma desktop app**.
2. Go to Menu → **Plugins → Development → Import plugin from manifest…**
3. Pick `manifest.json` in this folder.

## Use

1. Select **frames** (or components or instances), or select a whole **Section** or group.
   Every frame inside it is listed, in reading order on the canvas.
2. Open Plugins → Development → **Print Export**.
3. Untick any frames you don't want (**All** / **None** to toggle them all).
4. **Size**: *Size from frame* (the default) prints each frame at 1 px = 1 pt, so an
   842 × 595 px frame becomes A4 landscape. Or pick a preset or a custom width, and every
   frame is scaled to that width while keeping its own proportions. **Show in** switches the
   sizes in the list between in, cm, mm and ft.
5. **Bleed** and **Crop marks** are separate switches. Turn both off for a plain PDF.
6. **Output**: *Separate files* gives a print PDF and/or an .ai per frame, named after the
   frame (`Arsana - 297x210mm CMYK.pdf`, `Arsana.ai`). Duplicate names get ` 2`, ` 3`.
   *One multi-page PDF* gives a single file named after the Section.
7. Click **Export**. If Figma allows it, you pick a folder once and every file is saved
   there. Otherwise each file downloads on its own. One frame failing doesn't stop the
   others: the summary lists what went wrong.

### Getting real bleed

The plugin grows a temporary copy of the frame by the bleed and exports that copy, so
anything that hangs over the frame edge is printed into the bleed. Let backgrounds, tapes,
photos and other edge elements run past the frame. The frame's own fill extends
automatically.

### Colours

The **CMYK colour table** (in the panel, saved between sessions) maps exact hex colours to
your print values. It starts with rich black and paper white; add your brand colours as `#HEX = C M Y K`. Any colour not in the
table uses a standard conversion, and the panel lists those colours after export so you can
add exact values.

Gradients are converted too. Each colour stop goes through the table, so a gradient between
two brand colours uses your exact brand CMYK values at both ends. Gradients that fade to
transparent keep their fade as an opacity mask, which Illustrator reads correctly. Images are
left in RGB and reported, because the printer's software converts those.

## What it fixes

Figma's PDF export uses alpha soft masks and many nested groups. Illustrator turns those into
opacity masks that hide everything, which is the "everything turns white" problem. The plugin
replaces each simple mask with an ordinary clipping path, flattens the groups, drops Figma's
invisible text layer, converts colours, and sets the TrimBox and BleedBox.

## Tests

`node --test tests/*.test.js` (Node 18+). The tests load the inline scripts from `ui.html`
and `code.js`, so there is nothing to build.
