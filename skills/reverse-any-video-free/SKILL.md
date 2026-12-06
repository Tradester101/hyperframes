---
name: reverse-any-video-free
description: Rebuild a video file as an editable HyperFrames project with free, local tools only (no HyperFrames Pro, no HeyGen credits), checked against the original frame by frame. Use to reverse, recreate, remake or copy a video without Pro, or «recrea este video», «haz uno igual a este», «copia este video».
---

**Running the CLI:** every `npx hyperframes <command>` here means `node <SKILLS>/hyperframes/scripts/plugin-cli.mjs <command>` run in the project, where `<SKILLS>` holds this skill's folder ([rules](../hyperframes/references/plugin-installation.md)). Bundled helpers run the same way with `--script <absolute path>`, or with plain `node`.

# Reverse a video, free

The result is a HyperFrames project whose render matches the original frame for frame and stays editable. Build to the `/hyperframes` contract and work the way you normally would, with ffmpeg, python and your own eyes. Reverse videos the person has the right to use.

This is the free route. Everything here runs on this machine without a sign-in: `measure`, `diff`, `init`, `lint`, `check`, `snapshot`, `render`, `transcribe` (local engines), `remove-background`, `preview`. It never runs `reverse start`, `cloud render`, `media-use generate`, `transcribe --engine heygen` or any `billing` or `auth` command. What it gives up against `/reverse-any-video` (Pro): people and painted shots are not re-shot by HeyGen; they keep the original's footage, cleaned (`references/footage.md`). If the person has Pro and wants re-shot people, use `/reverse-any-video` instead.

Speak to the person in their language, warm and short, with no file paths or tool names. Before starting say, in one line, that this takes about 20–50 minutes for a clip under a minute and that shots with people keep the original footage.

## Open the project

1. Given a link, download it with `yt-dlp` if installed (`yt-dlp -f "bv*+ba/b" --merge-output-format mp4 -o ref.mp4 <url>`), else ask for the file.
2. `npx hyperframes init <project> --video <video> --keep-original --skip-transcribe --skip-skills --non-interactive`: it copies the video in untouched. `init` refuses a folder that already holds files, so keep the video outside `<project>` until then.
3. In `<project>`: `npx hyperframes measure probe <video> --json > .hyperframes/probe.json` and `npx hyperframes measure cuts <video> --json > .hyperframes/cuts.json`. Read the probe's `notes` (VFR, HDR, odd size) and fix what it names before building.
4. `node <SKILLS>/reverse-any-video-free/scripts/scaffold.mjs --probe .hyperframes/probe.json --cuts .hyperframes/cuts.json --video <video>`: it rewrites `index.html` at the original's exact size, rate and length (`init`'s default canvas is wrong for most videos), plays the original's sound as one `<audio>` over the whole film, and mounts one empty scene per shot (shot-01, shot-02… in the compositions folder), each starting on its cut's frame. Re-run it with `--force` only before you have built anything: it overwrites the scenes.
5. Look at each cut it used (`npx hyperframes measure frames <video> --range a,b` a few frames either side). A flash or a fast move can list as a cut and a dissolve can hide one: merge or split shots by hand in `index.html`, keeping times as frame ÷ fps rounded down (frame 83 at 30 fps is `2.766666`; `2.767` lands a frame late).

## The original decides the frame

- The root is the probe's size exactly; `data-fps` is its rate (NTSC stays a fraction: `30000/1001`); the length is frames ÷ fps, not the audio's.
- The sound is the original's: one `<audio>` of the original file, never extracted or re-encoded; every `<video>` clip is `muted`.
- Read consecutive frames wherever something changes: each cut, entrance, exit and transition, a few frames either side (`npx hyperframes measure frames <video> --range a,b --roi x,y,w,h`). `npx hyperframes measure events <video> --map` lists every appear, disappear, flash and change with its frame; `measure frames <video> --events` gives a strip for each. Sheets a second apart miss 1–3-frame timing, direction, blurs and one-frame flashes.
- Moves: `npx hyperframes measure curve <video> --start a --end b --roi <box>` fits the ease, duration and overshoot of one element's move; use what it prints, not a guessed `power2`.
- Colours: `npx hyperframes measure look <video> --at t --grid 8x6` for the backdrop; `measure ink <video> --at t --roi <box>` for a line of text's ink box and colour. Over busy footage `measure ink` can return the whole region as ink; then threshold the text's own colour (white text: every channel above about 235) on a frame and on your `snapshot --at t` at the same moment, compare each line's top, bottom, left and right, and adjust `font-size`, `top`, `line-height` and `letter-spacing` until they agree within 3 px. Two or three rounds usually do it.

## Every layer

- **A component** (text, captions, stickers, cards, UI, charts, maps, shapes) is rebuilt in HTML and GSAP inside its shot's scene.
- **A sub-asset** placed inside the frame (a photo, a clip, an album cover, a logo, a product shot) is cut from the original on its own box: `npx hyperframes measure extract <video> --at t --roi x,y,w,h -o assets/<name>.png` for a still, `--from a --to b` with `.mp4` for a clip, taken where it is largest and cleanest. It prints where to place it in film time; inside a shot's scene subtract the shot's start. Never draw a logo by hand.
- **Footage** (a person, live action, a painted or 3D-animated shot): `references/footage.md`. Only there may a clip fill the frame, and only for the shot it belongs to.
- **Captions:** words from `npx hyperframes transcribe <video> --language <code> --json` (local Whisper or Parakeet; names can come out wrong, so fix them by ear), switch frames from the caption band's pixels (`measure events <video> --roi <band>`), never from the voice.

What decides whether drawn things match is in `references/match.md`: text sized from its ink, hard switches, the backdrop, motion blur, and recipes for glass, gradient, sweeping fills and outlines. Look at every large word through its whole life before you build it.

## Check as you go, then once at the end

1. While building, check moments without rendering: `npx hyperframes diff <video> . --at t,t,…` (or `--range a,b` for every frame of a stretch). Fix what it names before moving to the next shot.
2. When every shot has content: `npx hyperframes lint` and `npx hyperframes check`, and fix their errors. Keep what the original itself does (its colours, its tiny text) even when `check` flags it.
3. Render locally: `npx hyperframes render --fps <data-fps> -o renders/rebuild.mp4` in the foreground with a 10-minute timeout; a longer film: `setsid nohup npx hyperframes render --fps <data-fps> -o renders/rebuild.mp4 > render.log 2>&1 &` and wait on the log. Never `cloud render`.
4. `npx hyperframes diff <video> renders/rebuild.mp4`: it lists cuts you miss or add, the duration, the sound's offset, stretches where content is missing, and the worst moments with the failing cell beside the original's. Fix what it names that you can see (a missing cut or element, a wrong time, size, weight or colour), render and diff once more, then stop. A third pass rarely pays.

Work alone: one agent holding the whole film beats subagents that each re-watch it.

## Hand it over

1. Write a short `REVERSE.md`: what is rebuilt in code, what is cut from the original (sub-assets, footage shots, and any burned-in text cleaned from them), what is approximate (a substituted font), and the last diff's numbers. A command in it is a note, not a script.
2. Run the last diff again with `--sbs` and share the side-by-side video (original | yours).
3. `npx hyperframes preview --background` on the project; give its link and say in one line that they can keep editing there. Pass on its Framey line as `/hyperframes` does.

Resuming (a `REVERSE.md` or half-built project): read `REVERSE.md` and the scenes, run `diff <video> . --at` over a few moments, and continue from the first shot that is still empty or failing. Never re-run the scaffold over built scenes.
