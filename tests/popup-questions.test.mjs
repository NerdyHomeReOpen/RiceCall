// A popup that asks something is closed once the window that asked says that it is done with. Until then it can be answered again.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createQuestions } = await import('@/main/popup/questions');

test('the asker hears the answer, and the popup hears whether it is done with', async () => {
  const questions = createQuestions();
  const asked = questions.wait('popup');
  const answered = questions.answer('popup', 'yes');
  const { data, replyId } = await asked;
  assert.equal(data, 'yes');
  assert.equal(await questions.reply(replyId, true), null);
  assert.equal(await answered, true);
});

test('a popup that is not done with can be answered again', async () => {
  const questions = createQuestions();
  const asked = questions.wait('popup');
  const first = questions.answer('popup', 'wrong');
  const next = questions.reply((await asked).replyId, false);
  assert.equal(await first, false);
  const second = questions.answer('popup', 'right');
  const answer = await next;
  assert.equal(answer.data, 'right');
  void questions.reply(answer.replyId, true);
  assert.equal(await second, true);
});

test('a popup that is closed gives no answer, also while its asker is still busy', async () => {
  const questions = createQuestions();
  const asked = questions.wait('popup');
  questions.drop('popup');
  assert.equal(await asked, null);
  const again = questions.wait('popup');
  void questions.answer('popup', 'x');
  const { replyId } = await again;
  questions.drop('popup');
  assert.equal(await questions.reply(replyId, false), null);

  // Nobody waits for the next popup with this name.
  assert.equal(await questions.answer('popup', 'y'), true);
});

test('a popup whose asker is gone is done with', async () => {
  const questions = createQuestions();
  void questions.wait('popup');
  questions.abandon('popup');
  assert.equal(await questions.answer('popup', 'x'), true);
  void questions.wait('other');
  const answered = questions.answer('other', 'x');
  questions.abandon('other');
  assert.equal(await answered, true);
});
