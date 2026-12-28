// Cuts the pictures of the controls into one file per state: `node scripts/cut-control-images.cjs`.
// A picture holds all states of a control side by side, but CSS `border-image` always stretches a whole file.
// The pixels stay as they are; tests/control-images.test.mjs compares them.
const { mkdirSync, rmSync } = require('node:fs');

const { join } = require('node:path');
const PUBLIC_FOLDER = join(__dirname, '../public');
const CELL_FOLDER = 'ctrl/cells';
const STATES = ['normal', 'hover', 'active', 'disabled', 'selected'];

const cutStates = (control, picture, width, height, states = STATES.slice(0, 4)) =>
  states.map((state) => ({ name: `${control}-${state}`, picture, left: STATES.indexOf(state) * width, top: 0, width, height }));

// The tabs of the main window have a second row for the selected tab. The states beside each other look the same.
const cutTab = (control, picture, width, height, states) => states.map((state) => ({ name: `${control}-${state}`, picture, left: 0, top: state === 'selected' ? height : 0, width, height }));

// The scrollbar picture has rows for the upper arrow, the thumb, the lower arrow and the track. It exists for vertical bars only, so a horizontal one gets it turned.
const cutScrollbar = (part, row, states) =>
  states.flatMap((state) => {
    const cell = { picture: 'ctrl/ScrollBarV.png', left: STATES.indexOf(state) * 12, top: row * 15, width: 12, height: 15 };

    return [
      { ...cell, name: `${part}-vertical-${state}` },
      { ...cell, name: `${part}-horizontal-${state}`, isTurned: true },
    ];
  });

// The frames of an avatar have no transparency: magenta around the round corners and white where the avatar goes stand for it.
const cutAvatarFrame = (state, left) => ({ name: `friend-avatar-${state}`, picture: 'im/LogoBorder.png', left, top: 0, width: 42, height: 42, isOpenFrame: true });

const CELLS = [
  ...cutStates('button', 'ctrl/basebutton_bg.png', 24, 24),
  ...cutStates('button-blue', 'im/btn-blue.png', 80, 28, ['normal', 'hover', 'active']),
  ...cutStates('button-green', 'im/btn-green.png', 80, 28, ['normal', 'hover', 'active']),
  ...cutStates('button-silver', 'im/btn-sliver.png', 80, 28, ['normal', 'hover', 'active']),
  ...cutStates('invite-button', 'channel/icon_invite.png', 70, 34, ['normal', 'hover', 'active']),
  ...cutStates('request-button-left', 'notice_button_left.png', 44, 28, ['normal', 'hover', 'active']),
  ...cutStates('request-button-right', 'notice_button_right.png', 44, 28, ['normal', 'hover', 'active']),
  ...cutStates('tool-button', 'ctrl/toolbutton_bg.png', 26, 26, ['hover', 'active']),
  ...cutStates('message-tool-button', 'toolbutton_bg.png', 26, 26, ['hover', 'active']),
  ...cutStates('combobox', 'ctrl/combobox_bg.png', 100, 21),
  ...cutStates('login-combobox', 'login_combobox_bg.png', 100, 21, ['normal', 'hover', 'active']),
  ...cutStates('login-button', 'login_btn_bg.png', 24, 42, ['normal', 'hover', 'active']),
  ...cutStates('menu-item', 'ctrl/menu_item_hover_bg.png', 34, 18, ['hover']),
  ...cutStates('tab', 'ctrl/tabitem_bg.png', 34, 28, ['normal', 'hover', 'active', 'selected']),
  // The five states stand below each other. Only the last one, of the chosen page, has anything to see: a line at the top and one at the bottom.
  { name: 'setting-tab-selected', picture: 'setting_tab.png', left: 0, top: 100, width: 50, height: 25 },
  ...cutStates('home-button', 'home_btn.png', 22, 22, ['hover', 'active']),
  ...cutTab('main-tab', 'tab_item_mainframe.png', 21, 31, ['selected']),
  ...cutTab('home-tab', 'tab_item_homeview.png', 34, 36, ['selected']),
  ...cutTab('friend-tab', 'friend_tab_item_bg.png', 34, 36, ['normal', 'selected']),
  ...cutStates('mic-button', 'channel/mic_state_normal.png', 154, 50, ['normal', 'hover', 'active']),
  ...cutStates('mic-button-menu', 'channel/mic_state_menu.png', 154, 50, ['normal', 'hover', 'active']),
  ...cutStates('mic-button-queuing', 'channel/mic_state_queuing.png', 154, 50, ['normal', 'hover', 'active']),
  ...cutStates('mic-button-speaking', 'channel/mic_state_speaking.png', 154, 50, ['normal', 'hover', 'active']),
  ...cutTab('profile-tab', 'im/userpage_tab.png', 220, 38, ['normal', 'selected']),
  ...cutStates('profile-avatar', 'im/avatar_border.png', 88, 88, ['normal', 'hover']),
  { name: 'channel-tab-selected', picture: 'channel/switch_line.png', left: 0, top: 10, width: 70, height: 10 },
  { name: 'channel-item-hover', picture: 'channel/item_bgk.png', left: 0, top: 0, width: 16, height: 16 },
  { name: 'channel-item-selected', picture: 'channel/item_bgk.png', left: 16, top: 0, width: 16, height: 16 },
  cutAvatarFrame('online', 0),
  cutAvatarFrame('offline', 42),
  ...cutScrollbar('scrollbar-thumb', 1, ['normal', 'hover', 'active']),
  ...cutScrollbar('scrollbar-track', 3, ['hover']),
  // Columns of the slider: the empty track, a lighter bar that is not used, and the bar up to the thumb. The four states below each other look the same.
  { name: 'slider-horizontal-track', picture: 'ctrl/SliderBar.png', left: 84, top: 0, width: 28, height: 12 },
  { name: 'slider-vertical-track', picture: 'ctrl/SliderBar_V.png', left: 0, top: 0, width: 12, height: 28 },
  { name: 'slider-vertical-bar', picture: 'ctrl/SliderBar_V.png', left: 24, top: 0, width: 12, height: 28 },
];

// Mirrors the cell along its diagonal, so left and top change places.
function turn(pixels, width, height) {
  const turned = Buffer.alloc(pixels.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) pixels.copy(turned, (x * height + y) * 4, (y * width + x) * 4, (y * width + x + 1) * 4);
  }

  return turned;
}

const OPEN_COLORS = [0xff00ffff, 0xffffffff];

function open(pixels) {
  for (let offset = 0; offset < pixels.length; offset += 4) {
    if (OPEN_COLORS.includes(pixels.readUInt32BE(offset))) pixels.writeUInt32BE(0, offset);
  }

  return pixels;
}

async function cutImages() {
  const sharp = require('sharp');
  const folder = join(PUBLIC_FOLDER, CELL_FOLDER);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });

  for (const { name, picture, left, top, width, height, isTurned, isOpenFrame } of CELLS) {
    const pixels = await sharp(join(PUBLIC_FOLDER, picture)).ensureAlpha().extract({ left, top, width, height }).raw().toBuffer();
    if (isOpenFrame) open(pixels);
    const raw = isTurned ? { width: height, height: width, channels: 4 } : { width, height, channels: 4 };

    await sharp(isTurned ? turn(pixels, width, height) : pixels, { raw })
      .png({ compressionLevel: 9 })
      .toFile(join(folder, `${name}.png`));
  }

  process.stdout.write(`${CELLS.length} pictures in public/${CELL_FOLDER}\n`);
}

module.exports = { CELLS, CELL_FOLDER };
if (require.main === module) void cutImages();
