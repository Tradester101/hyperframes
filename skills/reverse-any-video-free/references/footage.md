# Footage: people, live action, painted shots

The Pro route re-shoots people and painted shots with HeyGen. The free route keeps the original's footage for those shots and rebuilds everything drawn over it, so the drawn layers stay editable and the footage is clean of them. Tell the person, in their language, which shots keep the original footage.

## One clip per shot

1. Cut each footage shot on its own, at its measured cut frames: `npx hyperframes measure extract <video> --from <start> --to <end> -o assets/shots/shot-NN.mp4`. Never one clip across a cut, jump cuts and punch-ins included: each shot is its own clip, so the cut stays a cut you can move.
2. Place it in its shot's scene, full frame, `muted`, `data-start="0"`, `data-duration` the shot's length. The film's sound is the root's one `<audio>`, never the clip's.
3. Where only part of the frame is footage (a picture-in-picture, a phone screen, a video inside a card), cut that box only with `--roi x,y,w,h` and build the frame around it in HTML.

## Clean the drawn things out of it

Text, captions, stickers and logos burned into the footage are rebuilt in HTML over it, so they must leave the clip first, or they show twice.

- **Small or medium boxes** (a caption, a lower third, a logo bug): ffmpeg's `delogo` over each box, only while it is on screen, then re-encode:

  ```bash
  ffmpeg -i assets/shots/shot-NN.mp4 -vf "delogo=x=X:y=Y:w=W:h=H:enable='between(t,A,B)',delogo=…" \
    -c:v libx264 -crf 14 -pix_fmt yuv420p -an assets/shots/shot-NN-clean.mp4
  ```

  Box coordinates are in the clip's pixels and `A`, `B` in the clip's own seconds (shot time, not film time). Pad each box by 4–8 px and make it cover the whole line, descenders and shadow included: `delogo` fills from the box's border, so a border that crosses a letter leaves a bright streak. `delogo` smears; that is fine under rebuilt text that covers the same box, and wrong anywhere it shows.

- **A still background behind the text** (the camera does not move): a clean plate from frames where the text is absent (a temporal median, `ffmpeg -i shot.mp4 -vf "tmix=frames=15"` over a still stretch, or `cv2.inpaint` on one frame) laid over the text box, under the rebuilt text.
- **Large text across a moving person:** cleaning costs more than it gives. Keep it in the footage, do not rebuild it on top, and list it in `REVERSE.md` as burned in.
- Compare a cleaned frame with the original's at full size before you build on it (`npx hyperframes measure extract assets/shots/shot-NN-clean.mp4 --at t -o /tmp/check.png`).

## Text behind a person

Where the original's text passes behind someone: cut them out of the clip (`npx hyperframes remove-background assets/shots/shot-NN-clean.mp4 -o assets/shots/shot-NN-cutout.webm`, free and local) and stack clip, text, cutout. Both clips `data-start="0"` and `data-media-start="0"` so they decode in sync.

## Camera moves on footage

- A punch-in or slow zoom that is digital (the same pixels, larger) is a scale on the clip's wrapper, not a new clip: measure the face or an object box at the move's start and end (`npx hyperframes measure face <video> --start a --end b`, or `measure curve` on a stable shape) and tween `scale`, `x`, `y` between them with the ease `measure curve` fits.
- A real camera move stays in the footage.

## Painted or 3D-animated films

The character, the world and the camera are one picture. Build in code what code can carry: text and handwriting, logos, the end card, light on top of the picture (flashes, glows), and a camera move over a still world (the world as layers cut from clean frames, the camera measured). Everything else is the original's shot, cleaned as above. `REVERSE.md` lists which shots are footage and which layers are code.

## Grading

Footage keeps the original's look as it is. If a cleaned or cut clip came out darker or flatter than the original (a re-encode, a different pixel format), match it with `npx hyperframes media-treatment` (`/media-use`), never CSS filters.
