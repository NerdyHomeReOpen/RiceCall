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

const OLD_ANNOUNCEMENTS = {
  'without a video': '<p>a</p><p>b</p>',
  'with one video in the middle': `<p>a</p>${KICK}<p>b</p>`,
  'with three videos of three sites': `<p>a</p>${TWITCH}<p>b</p>${KICK}${YOUTUBE}`,
  'that is not HTML': `**a**\n\n\nb ${YOUTUBE}`,
  'with a video of a set size': "<yt data-yt='abc' width='640' height='360'></yt><p>a</p>",
};

for (const [name, announcement] of Object.entries(OLD_ANNOUNCEMENTS)) {
  test(`an announcement ${name} does not change when it is only opened`, async (t) => {
    const box = await openBox(t, 'announcement', announcement);
    assert.equal(await box.saved(), announcement);
    assert.equal(box.changes(), 0);
  });
}

test('the editor holds the text without the video of the field', async (t) => {
  const box = await openBox(t, 'announcement', `<p>a</p>${KICK}<p>b</p>${YOUTUBE}`);
  assert.equal(box.field('video-link').value, 'https://kick.com/someone');
  assert.doesNotMatch(box.shown(), /data-kick/);
  assert.match(box.shown(), /data-yt="abc-1_2"/);
  await box.moveBehind('b');
  await box.type('!');
  assert.equal(await box.saved(), `${KICK}<p>a</p><p>b!</p>${YOUTUBE}`);
});

test('a link becomes the video, and an empty field removes it', async (t) => {
  const box = await openBox(t, 'announcement', '<p>a</p>');
  await box.fill('video-link', ' https://youtu.be/abc-1_2?t=5 ');
  assert.equal(await box.saved(), `${YOUTUBE}<p>a</p>`);
  assert.equal(box.isValid(), true);
  await box.fill('video-link', '');
  assert.equal(await box.saved(), '<p>a</p>');
  assert.equal(box.isValid(), true);
});

test('a link that is not recognized is reported below the field, and is no video', async (t) => {
  const box = await openBox(t, 'announcement', `${YOUTUBE}<p>a</p>`);
  assert.ok(!box.text().includes('video-link-invalid'));
  await box.fill('video-link', 'https://evil.example/youtube.com/watch?v=x');
  assert.equal(box.isValid(), false);
  assert.ok(box.text().includes('video-link-invalid'));
  assert.equal(await box.saved(), '<p>a</p>');
  await box.type('b');
  assert.equal(box.isValid(), false, 'after the text changed');
  await box.fill('video-link', 'kick.com/someone');
  assert.equal(box.isValid(), true);
  assert.ok(!box.text().includes('video-link-invalid'));
});

test('the size can be set once the automatic size is off', async (t) => {
  const box = await openBox(t, 'announcement', `${KICK}<p>a</p>`);
  const isDisabled = (name) => 'disabled' in box.field(name).attributes;
  assert.deepEqual(['video-width', 'video-height'].map(isDisabled), [true, true]);
  await box.click('video-auto-size');
  assert.deepEqual(['video-width', 'video-height'].map(isDisabled), [false, false]);
  assert.equal(await box.saved(), "<kick data-kick='someone' width='400' height='300'></kick><p>a</p>");
  await box.fill('video-width', '6x4.0');
  await box.fill('video-height', '5');
  assert.equal(box.field('video-width').value, '640');
  assert.equal(box.field('video-height').value, '5', 'not corrected while it is typed');
  assert.equal(await box.saved(), "<kick data-kick='someone' width='640' height='60'></kick><p>a</p>");
  await box.leave('video-height');
  assert.equal(box.field('video-height').value, '60');
  await box.click('video-auto-size');
  assert.equal(await box.saved(), `${KICK}<p>a</p>`);
});

const SIZED = {
  YouTube: "<yt data-yt='abc-1_2' width='640' height='360'></yt>",
  Twitch: "<tw data-tw='some_channel' width='400' height='300'></tw>",
  Kick: "<kick data-kick='someone' width='1024' height='768'></kick>",
};

for (const [name, video] of Object.entries(SIZED)) {
  test(`an old ${name} video in the announcement of a group keeps its place and its size after the text was edited`, async (t) => {
    const box = await openBox(t, 'serverAnnouncement', `<p>first</p>${video}<p>last</p>`);
    assert.match(box.shown(), /<iframe/);
    await box.moveBehind('last');
    await box.type('!');
    assert.equal(await box.saved(), `<p>first</p>${video}<p>last!</p>`);
    assert.equal(box.isValid(), true);
  });
}

test('the editor of a group has no fields for a video, and shows a video at the top like any other', async (t) => {
  const box = await openBox(t, 'serverAnnouncement', `${SIZED.YouTube}<p>a</p>${KICK}`);
  assert.deepEqual(['video-link', 'video-width', 'video-height', 'video-auto-size'].filter(box.field), []);
  assert.match(box.shown(), /data-yt="abc-1_2".*data-kick="someone"/);
  assert.equal(box.changes(), 0);
  await box.moveBehind('a');
  await box.type('!');
  assert.equal(await box.saved(), `${SIZED.YouTube}<p>a!</p>${KICK}`);
});

test('an old video can be taken out of the announcement of a group', async (t) => {
  const box = await openBox(t, 'serverAnnouncement', `<p>a</p>${SIZED.Twitch}<p>b</p>`);

  await box.commands((editor) => {
    let position = 0;
    editor.state.doc.descendants((node, pos) => void (node.type.name === 'tw' && (position = pos)));
    editor.chain().setNodeSelection(position).deleteSelection().run();
  });

  assert.equal(await box.saved(), '<p>a</p><p>b</p>');
});
