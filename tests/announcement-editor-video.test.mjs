import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBox } from './editor-stubs.mjs';

const YOUTUBE = "<yt data-yt='abc-1_2'></yt>";
const TWITCH = "<tw data-tw='some_channel'></tw>";
const KICK = "<kick data-kick='someone'></kick>";

for (const [name, video] of Object.entries({ YouTube: YOUTUBE, Twitch: TWITCH, Kick: KICK })) {
  test(`a ${name} video in the text is still there after the text was edited`, async (t) => {
    const box = await openBox(t, 'announcement', `${YOUTUBE}<p>first</p>${video}<p>last</p>`);
    await box.moveBehind('last');
    await box.type('!');
    assert.equal(await box.saved(), `${YOUTUBE}<p>first</p>${video}<p>last!</p>`);
  });
}
