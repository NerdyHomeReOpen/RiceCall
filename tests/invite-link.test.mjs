import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, { WEBSITE_PUBLIC_URL: 'https://ricecall.com', WEBSITE_PUBLIC_DEV_URL: 'https://dev.ricecall.example' });

const { Env } = await import('@/utils/env');
const { isInviteLink } = await import('@/utils/invite-link');

test('invite links of the production website are recognised, also on the old domain', async () => {
  await Env.load('prod');
  assert.ok(isInviteLink('https://ricecall.com/join?serverDisplayId=10'));
  assert.ok(isInviteLink('http://ricecall.com.tw/join?serverDisplayId=10'));
  assert.ok(!isInviteLink('https://dev.ricecall.example/join?serverDisplayId=10'));
});

test('invite links of the test server are recognised after switching to it', async () => {
  await Env.load('dev');
  assert.ok(isInviteLink('https://dev.ricecall.example/join?serverDisplayId=10'));
  assert.ok(isInviteLink('https://ricecall.com/join?serverDisplayId=10'));
});

test('other links are not invite links', () => {
  for (const href of [
    '',
    '/join?serverDisplayId=10',
    'ricecall://join',
    'https://ricecall.com/joined',
    'https://ricecall.com.evil.example/join',
    'https://evil.example/join?u=https://ricecall.com/join',
  ]) {
    assert.ok(!isInviteLink(href), href);
  }
});
