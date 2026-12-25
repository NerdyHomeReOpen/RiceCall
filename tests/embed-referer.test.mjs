import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const WEBSITE = 'https://website.example';
const HEADERS = { 'User-Agent': 'RiceCall', 'Accept': '*/*' };

const OTHER_REQUESTS = {
  'another page of YouTube': ['https://www.youtube.com/', 'https://www.youtube.com/watch?v=abc', 'https://www.youtube.com/embedded/abc', 'https://www.youtube.com/s/player/embed/abc.js'],
  'what the player loads': ['https://i.ytimg.com/vi/abc/hqdefault.jpg', 'https://rr1.googlevideo.com/videoplayback?id=abc', 'https://www.google.com/embed/abc'],
  'the other embeds': ['https://player.twitch.tv/?channel=abc&parent=localhost', 'https://player.kick.com/abc'],
  'the services of RiceCall': [
    'https://main.example/user?userId=abc',
    'wss://main.example/socket.io/',
    'https://show.example/?channelId=abc',
    'https://main.example/images/embed/abc.webp',
    'app://-/index.html',
  ],
  'an address that only looks like YouTube': [
    'https://www.youtube.com.example.com/embed/x',
    'https://example.com/?u=https://www.youtube.com/embed/x',
    'https://example.com/https://www.youtube.com/embed/x',
    'https://example.com/#https://www.youtube.com/embed/x',
    'https://www.youtube.com@example.com/embed/x',
    'https://notwww.youtube.com/embed/x',
    'https://wwwxyoutube.com/embed/x',
    'https://www.youtube.com:8443/embed/x',
    'http://www.youtube.com/embed/x',
    'not an address',
  ],
};

async function startRequests(t) {
  const before = process.env.WEBSITE_PUBLIC_URL;
  process.env.WEBSITE_PUBLIC_URL = WEBSITE;
  t.after(() => (before === undefined ? delete process.env.WEBSITE_PUBLIC_URL : (process.env.WEBSITE_PUBLIC_URL = before)));
  const { requestHandlers } = await startApp(t);
  assert.equal(requestHandlers.length, 1);
  const [filter, listener] = requestHandlers[0];

  const send = (url, requestHeaders = HEADERS) => {
    const answers = [];
    listener({ url, requestHeaders }, (answer) => answers.push(answer));
    assert.equal(answers.length, 1, url);
    return answers[0].requestHeaders;
  };

  return { filter, send };
}

test('a YouTube video is requested with the website as its Referer', async (t) => {
  const { send } = await startRequests(t);
  for (const url of ['https://www.youtube.com/embed/abc', 'https://www.youtube.com/embed/abc?autoplay=1']) assert.deepEqual(send(url), { ...HEADERS, Referer: WEBSITE });
});

test('a Referer that the page sends itself is kept', async (t) => {
  const { send } = await startRequests(t);
  const headers = { ...HEADERS, Referer: 'http://localhost:3000/' };
  assert.deepEqual(send('https://www.youtube.com/embed/abc', headers), headers);
});

test('the main process is asked about embedded YouTube videos only', async (t) => {
  const { filter } = await startRequests(t);
  assert.deepEqual(filter, { urls: ['https://www.youtube.com/embed/*'], types: ['subFrame'] });
});

for (const [name, urls] of Object.entries(OTHER_REQUESTS)) {
  test(`the request is left as it is: ${name}`, async (t) => {
    const { send } = await startRequests(t);
    for (const url of urls) assert.deepEqual(send(url), HEADERS, url);
  });
}
