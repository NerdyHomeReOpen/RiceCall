import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getVideoUrl, joinAnnouncement, parseVideoUrl, readVideoForm, splitAnnouncement, toVideoForm } = await import('@/utils/announcement-video');
const { fromTags, toTags } = await import('@/utils/tag-converter');

const YOUTUBE_URLS = [
  'youtube.com/watch?v=aB3-x_Y9z01',
  'youtube.com/watch?list=PL1&v=aB3-x_Y9z01&index=2',
  'youtube.com/watch/?v=aB3-x_Y9z01#t=10',
  'youtu.be/aB3-x_Y9z01',
  'youtu.be/aB3-x_Y9z01?t=42',
  'youtube.com/shorts/aB3-x_Y9z01',
  'youtube.com/shorts/aB3-x_Y9z01/?feature=share',
  'youtube.com/live/aB3-x_Y9z01?si=abc',
  'youtube.com/embed/aB3-x_Y9z01',
  'm.youtube.com/watch?v=aB3-x_Y9z01',
  'music.youtube.com/watch?v=aB3-x_Y9z01&feature=share',
  'YouTube.COM/watch?v=aB3-x_Y9z01',
];

const CHANNEL_URLS = {
  tw: ['twitch.tv/some_Channel', 'twitch.tv/some_Channel/', 'twitch.tv/some_Channel?sr=a', 'Twitch.TV/some_Channel#chat'],
  kick: ['kick.com/some_Channel', 'kick.com/some_Channel/', 'kick.com/some_Channel?ref=b', 'KICK.com/some_Channel'],
};

const OTHERS = [
  '',
  '   ',
  'hello',
  'aB3-x_Y9z01',
  'https://evil.example/youtube.com/watch?v=x',
  'https://evil.example/?u=https://youtu.be/x',
  'https://youtube.com.evil.example/watch?v=x',
  'https://notyoutube.com/watch?v=x',
  'https://youtube.com@evil.example/watch?v=x',
  'https://evil.example#youtube.com/watch?v=x',
  'https://nottwitch.tv/someone',
  'https://m.twitch.tv.evil.example/someone',
  'https://kick.com.evil.example/someone',
  'javascript://youtube.com/watch?v=x',
  'https://vimeo.com/123',
  'https://youtube.com/',
  'https://youtube.com/watch',
  'https://youtube.com/watch?v=',
  'https://youtube.com/watch?v=a%20b',
  'https://youtube.com/watch?v=a"b',
  'https://youtube.com/@someone',
  'https://youtube.com/@someone/live',
  'https://youtube.com/playlist?list=PL1',
  'https://youtube.com/shorts/',
  'https://youtu.be/',
  'https://twitch.tv/',
  'https://twitch.tv/videos/123',
  'https://kick.com/',
  'https://kick.com/video/123',
];

test('every usual address of a YouTube video is recognized', () => {
  for (const url of YOUTUBE_URLS) {
    for (const start of ['https://', 'http://', 'HTTPS://', '']) assert.deepEqual(parseVideoUrl(start + url), { site: 'yt', id: 'aB3-x_Y9z01' }, start + url);
    if (!/^(m|music)\./.test(url)) assert.deepEqual(parseVideoUrl(`https://www.${url}`), { site: 'yt', id: 'aB3-x_Y9z01' }, url);
  }
});

test('the address of a Twitch or Kick channel is recognized', () => {
  for (const [site, urls] of Object.entries(CHANNEL_URLS)) {
    for (const url of urls) for (const start of ['https://', 'https://www.', 'www.', '']) assert.deepEqual(parseVideoUrl(start + url), { site, id: 'some_Channel' }, start + url);
  }
});

test('the address of a Twitch channel on a phone is recognized', () => {
  for (const url of ['m.twitch.tv/some_Channel', 'https://m.twitch.tv/some_Channel/', 'https://M.Twitch.tv/some_Channel?sr=a'])
    assert.deepEqual(parseVideoUrl(url), { site: 'tw', id: 'some_Channel' }, url);
});

test('spaces around an address do not matter', () => {
  assert.deepEqual(parseVideoUrl('  https://youtu.be/abc\n'), { site: 'yt', id: 'abc' });
});

test('other addresses are not recognized, even when they contain the name of a site', () => {
  for (const url of OTHERS) assert.equal(parseVideoUrl(url), null, url);
});

test('the address that the field shows for a saved video leads to the same video', () => {
  for (const video of [
    { site: 'yt', id: 'aB3-x_Y9z01' },
    { site: 'tw', id: 'some_channel' },
    { site: 'kick', id: 'some-one' },
  ])
    assert.deepEqual(parseVideoUrl(getVideoUrl(video)), video);
});

const YOUTUBE = "<yt data-yt='abc-1_2'></yt>";
const TWITCH = "<tw data-tw='some_channel'></tw>";
const KICK = "<kick data-kick='someone'></kick>";
const SIZED = "<yt data-yt='abc-1_2' width='400' height='300'></yt>";

test('the first video of an announcement goes to the field, and the others stay in the text', () => {
  const cases = {
    'no video': ['<p>a</p>', null, '<p>a</p>'],
    'nothing': ['', null, ''],
    'one video': [`<p>a</p>${YOUTUBE}<p>b</p>`, { site: 'yt', id: 'abc-1_2', size: null }, '<p>a</p><p>b</p>'],
    'three videos': [`${YOUTUBE}<p>a</p>${YOUTUBE}${YOUTUBE}`, { site: 'yt', id: 'abc-1_2', size: null }, `<p>a</p>${YOUTUBE}${YOUTUBE}`],
    'three sites': [`<p>a</p>${KICK}${TWITCH}<p>b</p>${YOUTUBE}`, { site: 'kick', id: 'someone', size: null }, `<p>a</p>${TWITCH}<p>b</p>${YOUTUBE}`],
    'with a size': [`${SIZED}<p>a</p>`, { site: 'yt', id: 'abc-1_2', size: { width: 400, height: 300 } }, '<p>a</p>'],
    'with double quotes': ['<tw data-tw="some_channel"></tw>', { site: 'tw', id: 'some_channel', size: null }, ''],
    'a video that is never shown': [`<yt data-yt='a b'></yt>${KICK}`, { site: 'kick', id: 'someone', size: null }, "<yt data-yt='a b'></yt>"],
  };

  for (const [name, [announcement, video, text]] of Object.entries(cases)) assert.deepEqual(splitAnnouncement(announcement), { video, text }, name);
});

test('the video is saved in front of the text, with its size if it has one', () => {
  assert.equal(joinAnnouncement({ video: null, text: '<p>a</p>' }), '<p>a</p>');
  assert.equal(joinAnnouncement({ video: { site: 'yt', id: 'abc-1_2', size: null }, text: '<p>a</p>' }), `${YOUTUBE}<p>a</p>`);
  assert.equal(joinAnnouncement({ video: { site: 'yt', id: 'abc-1_2', size: { width: 400, height: 300 } }, text: '' }), SIZED);
  for (const saved of [`${KICK}<p>a</p>${TWITCH}`, `${SIZED}<p>a</p>`, '<p>a</p>', '']) assert.equal(joinAnnouncement(splitAnnouncement(saved)), saved);
});

test('a size becomes the nearest one that is allowed', () => {
  const read = (width, height) => readVideoForm({ link: 'youtu.be/abc', isAutoSize: false, width, height })?.size;
  assert.deepEqual(read('400', '300'), { width: 400, height: 300 });
  assert.deepEqual(read('1', '1'), { width: 100, height: 60 });
  assert.deepEqual(read('99999', '99999'), { width: 1024, height: 768 });
  assert.deepEqual(read('', ''), { width: 400, height: 300 });
  assert.deepEqual(splitAnnouncement("<yt data-yt='abc' width='5' height='5000'></yt>").video.size, { width: 100, height: 768 });
  assert.equal(splitAnnouncement("<yt data-yt='abc' width='400'></yt>").video.size, null);
  assert.equal(splitAnnouncement("<yt data-yt='abc' width='1.5' height='50%'></yt>").video.size, null);
});

test('the field shows a saved video, and an empty field has none', () => {
  assert.deepEqual(toVideoForm(null), { link: '', isAutoSize: true, width: '400', height: '300' });
  assert.deepEqual(toVideoForm({ site: 'kick', id: 'someone', size: { width: 640, height: 360 } }), { link: 'https://kick.com/someone', isAutoSize: false, width: '640', height: '360' });
  assert.equal(readVideoForm(toVideoForm(null)), null);
  assert.equal(readVideoForm({ ...toVideoForm(null), link: 'hello' }), null);
  assert.deepEqual(readVideoForm({ ...toVideoForm(null), link: 'youtu.be/abc' }), { site: 'yt', id: 'abc', size: null });
});

test('a video in the text keeps its size when it goes through the editor', () => {
  for (const tag of [SIZED, "<tw data-tw='a' width='100' height='60'></tw>", "<kick data-kick='a' width='1024' height='768'></kick>"]) assert.equal(toTags(fromTags(tag)), tag);
});
