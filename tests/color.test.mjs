import assert from 'node:assert/strict';
import { test } from 'node:test';

const { addRecentColor, contrastWithWhite, getTabColor, getTitleColor, parseColor, toHexString } = await import('@/utils/color');
const { PRESET_THEMES } = await import('@/constants/themes');

test('a picked colour goes to the front of the recent colours', () => {
  assert.deepEqual(addRecentColor(['#000000', '#ffffff'], '#ff0000'), ['#ff0000', '#000000', '#ffffff']);
});

test('picking a recent colour again moves it to the front instead of repeating it', () => {
  assert.deepEqual(addRecentColor(['#000000', '#ff0000', '#ffffff'], '#FF0000'), ['#ff0000', '#000000', '#ffffff']);
});

test('the recent colours keep only the newest eight', () => {
  const colors = ['#000001', '#000002', '#000003', '#000004', '#000005', '#000006', '#000007', '#000008'];
  assert.deepEqual(addRecentColor(colors, '#ff0000'), ['#ff0000', ...colors.slice(0, 7)]);
});

test('toHexString writes two lowercase digits per channel', () => {
  assert.equal(toHexString({ r: 255, g: 0, b: 10 }), '#ff000a');
});

test('a title is black on every built-in theme except the two dark ones', () => {
  const mainColors = PRESET_THEMES.map(({ mainColor }) => mainColor);

  assert.deepEqual(
    mainColors.filter((color) => getTitleColor(color) === '#ffffff'),
    ['#591234', '#313131'],
  );

  assert.ok(mainColors.every((color) => ['#000000', '#ffffff'].includes(getTitleColor(color))));
});

test('the title colour of a custom theme follows the same rule', () => {
  assert.equal(getTitleColor('rgb(89, 18, 52)'), '#ffffff');
  assert.equal(getTitleColor('rgb(0, 115, 198)'), '#000000');
  assert.equal(getTitleColor(' #313131'), '#ffffff');
  assert.equal(getTitleColor('#FC9'), '#000000');
  assert.equal(getTitleColor('#111'), '#ffffff');
});

test('black needs a contrast of at least 3 to 1', () => {
  assert.equal(getTitleColor('rgb(89, 89, 89)'), '#ffffff');
  assert.equal(getTitleColor('rgb(90, 90, 90)'), '#000000');
});

test('a colour that cannot be read gets a black title, as on the default theme', () => {
  for (const color of ['', 'transparent', 'rgb(1, 2)', '#12']) assert.equal(getTitleColor(color), '#000000', color);
});

function contrast(first, second) {
  const [higher, lower] = [contrastWithWhite(parseColor(first)), contrastWithWhite(parseColor(second))].sort((a, b) => b - a);
  return higher / lower;
}

test('the tabs can be read on every built-in theme, and only the three light ones with white tabs change', () => {
  for (const { mainColor, secondaryColor } of PRESET_THEMES) {
    const shown = getTabColor(secondaryColor, mainColor);
    assert.ok(contrast(shown, mainColor) >= 3, `${shown} on ${mainColor}`);
  }

  assert.deepEqual(
    PRESET_THEMES.filter(({ mainColor, secondaryColor }) => getTabColor(secondaryColor, mainColor) !== secondaryColor).map(({ mainColor }) => mainColor),
    ['#91b719', '#d7aa35', '#f3c89a'],
  );
});

test('the tabs change from white to black or from black to white, on custom themes too', () => {
  assert.equal(getTabColor('#fff', '#f3c89a'), 'rgb(0, 0, 0)');
  assert.equal(getTabColor('rgb(255, 255, 255)', 'rgb(250, 250, 250)'), 'rgb(0, 0, 0)');
  assert.equal(getTabColor('#000', 'rgb(20, 20, 20)'), 'rgb(255, 255, 255)');
  assert.equal(getTabColor('#000', '#7464ad'), '#000');
});

test('the tabs keep the colour of a theme whose colours cannot be read', () => {
  assert.equal(getTabColor('#fff', 'transparent'), '#fff');
  assert.equal(getTabColor('white', '#f3c89a'), 'white');
});
