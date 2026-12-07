import assert from "node:assert/strict";
import { it } from "node:test";

import { frameTime, parseFps, rootHtml, shotsFromCuts } from "./scaffold.mjs";

it("reads integer, decimal and NTSC frame rates", () => {
  assert.equal(parseFps("30"), 30);
  assert.equal(parseFps("29.97"), 29.97);
  assert.ok(Math.abs(parseFps("30000/1001") - 29.97003) < 1e-4);
  assert.throws(() => parseFps("abc"));
});

it("rounds frame times down so a shot never starts a frame late", () => {
  assert.equal(frameTime(83, 30), 2.766666);
  assert.equal(frameTime(30, 30), 1);
});

it("turns cut frames into back-to-back shots covering the whole film", () => {
  assert.deepEqual(shotsFromCuts([30, 0, 30, 90, 75], 90), [
    { start: 0, end: 30 },
    { start: 30, end: 75 },
    { start: 75, end: 90 },
  ]);
  assert.deepEqual(shotsFromCuts([], 60), [{ start: 0, end: 60 }]);
});

it("writes the original's size, rate, length and sound on the root", () => {
  const html = rootHtml({
    width: 1080,
    height: 1920,
    fpsText: "30000/1001",
    fps: 30000 / 1001,
    frames: 300,
    video: "ref.mp4",
    hasAudio: true,
    shots: [{ start: 0, end: 300 }],
  });
  assert.match(html, /data-width="1080"/);
  assert.match(html, /data-height="1920"/);
  assert.match(html, /data-fps="30000\/1001"/);
  assert.match(html, /data-duration="10.01"/);
  assert.match(html, /<audio\s+id="original-sound"[\s\S]*src="ref.mp4"/);
  assert.match(html, /data-composition-src="compositions\/shot-01.html"/);
});
