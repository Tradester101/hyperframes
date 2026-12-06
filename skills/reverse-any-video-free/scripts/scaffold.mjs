#!/usr/bin/env node
// Scaffold a reverse project from `measure probe --json` and `measure cuts --json`:
// a root index.html at the original's exact size, rate and length, the original's
// sound as one <audio>, and one empty scene per shot, each starting on its cut's frame.
//
// node scaffold.mjs --probe probe.json --cuts cuts.json --video <file in project> [--dir .] [--force]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { isMainModule } from "./lib/main-module.mjs";

/** Parse "30", "29.97" or "30000/1001" into a number of frames per second. */
export function parseFps(text) {
  const raw = String(text).trim();
  const [num, den] = raw.split("/");
  const value = den === undefined ? Number(num) : Number(num) / Number(den);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`Unreadable frame rate: ${raw}`);
  return value;
}

/** Seconds of a frame, rounded DOWN to 6 decimals so a clip never lands a frame late. */
export function frameTime(frame, fps) {
  return Math.floor((frame / fps) * 1e6) / 1e6;
}

/**
 * Shots as frame ranges: every cut frame starts a shot; the film is `frames` long.
 * Cut frames outside (0, frames) and repeats are dropped.
 */
export function shotsFromCuts(cutFrames, frames) {
  const starts = [
    0,
    ...[...new Set(cutFrames)].filter((f) => f > 0 && f < frames).sort((a, b) => a - b),
  ];
  return starts.map((start, i) => ({ start, end: i + 1 < starts.length ? starts[i + 1] : frames }));
}

function pad(n) {
  return String(n).padStart(2, "0");
}

export function rootHtml({ width, height, fpsText, fps, frames, video, hasAudio, shots }) {
  const duration = frameTime(frames, fps);
  const hosts = shots
    .map((shot, i) => {
      const id = `shot-${pad(i + 1)}`;
      const start = frameTime(shot.start, fps);
      const end = frameTime(shot.end, fps);
      const length = Math.round((end - start) * 1e6) / 1e6;
      return `      <!-- ${id}: frames ${shot.start}-${shot.end - 1} -->
      <div
        id="${id}"
        data-composition-id="${id}"
        data-composition-src="compositions/${id}.html"
        data-start="${start}"
        data-duration="${length}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="${width}"
        data-height="${height}"
      ></div>`;
    })
    .join("\n");
  const audio = hasAudio
    ? `
      <!-- The original's own sound, untouched, over the whole film. -->
      <audio
        id="original-sound"
        class="clip"
        src="${video}"
        data-start="0"
        data-duration="${duration}"
        data-track-index="0"
      ></audio>`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      html,
      body {
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: #000;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${duration}"
      data-width="${width}"
      data-height="${height}"
      data-fps="${fpsText}"
    >${audio}
${hosts}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, ${duration});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}

export function shotHtml({ id, width, height, length }) {
  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
    }
  </style>
  <!-- Rebuild this shot here: components in HTML, sub-assets cut with measure extract. -->
  <div id="root" data-composition-id="${id}" data-width="${width}" data-height="${height}"></div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set({}, {}, ${length});
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

function readJson(path) {
  const text = readFileSync(path, "utf8");
  // The CLI may print a notice after the JSON: keep the first object only.
  const end = text.lastIndexOf("\n}");
  return JSON.parse(end >= 0 ? text.slice(text.indexOf("{"), end + 2) : text);
}

function main() {
  const { values } = parseArgs({
    options: {
      probe: { type: "string" },
      cuts: { type: "string" },
      video: { type: "string" },
      dir: { type: "string", default: "." },
      force: { type: "boolean", default: false },
    },
  });
  if (!values.probe || !values.cuts || !values.video) {
    console.error(
      "usage: scaffold.mjs --probe probe.json --cuts cuts.json --video <file> [--dir .] [--force]",
    );
    process.exit(2);
  }
  const probe = readJson(values.probe);
  const cuts = readJson(values.cuts);
  const fpsText = String(probe.fps_text ?? probe.fps);
  const fps = parseFps(fpsText);
  const frames = Number(probe.frames);
  if (!Number.isInteger(frames) || frames <= 0) throw new Error("probe.frames is missing");
  const shots = shotsFromCuts(
    (cuts.cuts ?? []).map((c) => Number(c.frame)),
    frames,
  );
  const dir = resolve(values.dir);
  const video = basename(values.video);
  if (!existsSync(join(dir, video))) {
    throw new Error(`${video} is not in ${dir}: run init --video first`);
  }
  mkdirSync(join(dir, "compositions"), { recursive: true });
  const written = [];
  // A built scene is kept unless --force: "wx" creates only, so nothing sits between check and write.
  const write = (path, text, keep) => {
    try {
      writeFileSync(path, text, { flag: keep ? "wx" : "w" });
    } catch (error) {
      if (keep && error?.code === "EEXIST") return;
      throw error;
    }
    written.push(path);
  };
  write(
    join(dir, "index.html"),
    rootHtml({
      width: probe.width,
      height: probe.height,
      fpsText,
      fps,
      frames,
      video,
      hasAudio: probe.audio !== false,
      shots,
    }),
    false,
  );
  shots.forEach((shot, i) => {
    const id = `shot-${pad(i + 1)}`;
    const length = Math.round((frameTime(shot.end, fps) - frameTime(shot.start, fps)) * 1e6) / 1e6;
    write(
      join(dir, "compositions", `${id}.html`),
      shotHtml({ id, width: probe.width, height: probe.height, length }),
      !values.force,
    );
  });
  console.log(
    JSON.stringify(
      {
        ok: true,
        canvas: { width: probe.width, height: probe.height, fps: fpsText },
        duration: frameTime(frames, fps),
        shots: shots.map((s, i) => ({
          id: `shot-${pad(i + 1)}`,
          frames: [s.start, s.end - 1],
          start: frameTime(s.start, fps),
          end: frameTime(s.end, fps),
        })),
        written,
      },
      null,
      1,
    ),
  );
}

if (isMainModule(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: String(error?.message ?? error) }));
    process.exit(1);
  }
}
