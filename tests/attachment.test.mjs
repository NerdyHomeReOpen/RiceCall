// What happens to a file before it is sent: a picture is made smaller and loses where it was taken, and what cannot be sent is refused with the reason.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getTransferredFiles, prepareAttachment, refuseDroppedFile } = await import('@/utils/attachment');
const { ATTACHMENT_MAX_SIZE_BYTES } = await import('@/shared/limits');
const fileOf = (name, type = '', size = 10) => new File([new Uint8Array(size)], name, { type });

// A browser that can read pictures of this size, and writes them in the format it is told or in its own.
function readPictures(t, { width = 800, height = 600, writes = 'image/webp', size = 5 } = {}) {
  const calls = { read: [], drawn: [], written: [], closed: 0 };

  globalThis.createImageBitmap = async (file, options) => {
    calls.read.push([file.name, options]);
    if (width === null) throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
    return { width, height, close: () => void calls.closed++ };
  };

  globalThis.OffscreenCanvas = class {
    constructor(...canvas) {
      this.canvas = canvas;
    }

    getContext = () => ({ drawImage: (_, ...place) => void calls.drawn.push([...this.canvas, ...place]) });

    convertToBlob = async (options) => {
      calls.written.push(options);
      return new Blob([new Uint8Array(size)], { type: writes });
    };
  };

  t.after(() => {
    delete globalThis.createImageBitmap;
    delete globalThis.OffscreenCanvas;
  });

  return calls;
}

test('a picture becomes a WebP, the way round it was taken', async (t) => {
  const calls = readPictures(t);
  const { file, fileName, isPicture } = await prepareAttachment(fileOf('My photo.final.JPG', 'image/jpeg'));
  assert.deepEqual([file.type, file.size, fileName, isPicture], ['image/webp', 5, 'My photo.final.webp', true]);
  assert.deepEqual(calls.read, [['My photo.final.JPG', { imageOrientation: 'from-image' }]]);
  assert.deepEqual(calls.written, [{ type: 'image/webp', quality: 0.8 }]);
  assert.equal(calls.closed, 1);
});

for (const [width, height, drawn] of [
  [800, 600, [800, 600]],
  [4096, 4096, [4096, 4096]],
  [8192, 6144, [4096, 3072]],
  [3000, 12000, [1024, 4096]],
  [20000, 2, [4096, 1]],
]) {
  test(`a picture of ${width}x${height} is drawn at ${drawn.join('x')}`, async (t) => {
    const calls = readPictures(t, { width, height });
    await prepareAttachment(fileOf('a.png', 'image/png'));
    assert.deepEqual(calls.drawn, [[...drawn, 0, 0, ...drawn]]);
  });
}

test('a browser that writes another format gives the picture that ending', async (t) => {
  readPictures(t, { writes: 'image/png' });
  assert.equal((await prepareAttachment(fileOf('a.jpg', 'image/jpeg'))).fileName, 'a.png');
});

test('a GIF and a WebP can move, so they stay as they are, and so does what is no picture', async (t) => {
  const calls = readPictures(t);

  for (const [file, isPicture] of [
    [fileOf('a.gif', 'image/gif'), true],
    [fileOf('a.webp', 'image/webp'), true],
    [fileOf('a.pdf', 'application/pdf'), false],
  ]) {
    assert.deepEqual(await prepareAttachment(file), { file, fileName: file.name, isPicture });
  }

  assert.deepEqual(calls.read, []);
});

test('a picture that the browser cannot read is sent like any other file', async (t) => {
  readPictures(t, { width: null });

  for (const file of [fileOf('a.svg', 'image/svg+xml'), fileOf('a.heic', 'image/heic')]) {
    assert.deepEqual(await prepareAttachment(file), { file, fileName: file.name, isPicture: false });
  }
});

test('a name without an ending gets one, and the longest one stays short enough', async (t) => {
  readPictures(t);
  assert.equal((await prepareAttachment(fileOf('photo', 'image/png'))).fileName, 'photo.webp');
  const { fileName } = await prepareAttachment(fileOf(`${'a'.repeat(251)}.png`, 'image/png'));
  assert.equal(fileName.length, 255);
  assert.ok(fileName.endsWith('a.webp'));
});

for (const [name, refusal] of [
  ['setup.exe', 'attachment-program-unsupported'],
  ['SETUP.EXE', 'attachment-program-unsupported'],
  ['setup.exe. .', 'attachment-program-unsupported'],
  ['holiday.mp4', 'attachment-video-unsupported'],
  ['Holiday.MOV', 'attachment-video-unsupported'],
  ['setup.exe.zip', undefined],
  ['exercise', undefined],
]) {
  test(`${name}: ${refusal ?? 'can be sent'}`, async () => {
    assert.equal((await prepareAttachment(fileOf(name))).refusalKey, refusal);
  });
}

test('the size counts that is sent', async (t) => {
  readPictures(t);
  assert.equal((await prepareAttachment(fileOf('a.zip', '', ATTACHMENT_MAX_SIZE_BYTES))).refusalKey, undefined);
  assert.equal((await prepareAttachment(fileOf('a.zip', '', ATTACHMENT_MAX_SIZE_BYTES + 1))).refusalKey, 'attachment-too-large');
  assert.equal((await prepareAttachment(fileOf('a.png', 'image/png', ATTACHMENT_MAX_SIZE_BYTES + 1))).refusalKey, undefined);
  readPictures(t, { size: ATTACHMENT_MAX_SIZE_BYTES + 1 });
  assert.equal((await prepareAttachment(fileOf('a.png', 'image/png'))).refusalKey, 'attachment-too-large');
});

test('an empty file is refused', async () => {
  assert.equal((await prepareAttachment(fileOf('a.txt', '', 0))).refusalKey, 'message:invalid-file');
});

// As a browser gives what is dropped or pasted.
const transferOf = (types, items) => ({ types, items: items.map(([kind, file, isDirectory = false]) => ({ kind, getAsFile: () => file, webkitGetAsEntry: () => (file ? { isDirectory } : null) })) });

test('the files that are dropped are taken, and folders are not', () => {
  const [a, b, folder] = ['a.txt', 'b.txt', 'folder'].map((name) => fileOf(name));

  assert.deepEqual(
    getTransferredFiles(
      transferOf(
        ['Files'],
        [
          ['file', a],
          ['file', folder, true],
          ['file', b],
        ],
      ),
    ),
    [a, b],
  );
});

test('a file that is copied is taken, although its name comes with it as a text', () => {
  const file = fileOf('a.txt');

  assert.deepEqual(
    getTransferredFiles(
      transferOf(
        ['text/plain', 'Files'],
        [
          ['string', null],
          ['file', file],
        ],
      ),
    ),
    [file],
  );
});

test('a picture that is copied from a page is taken', () => {
  const file = fileOf('image.png', 'image/png');

  assert.deepEqual(
    getTransferredFiles(
      transferOf(
        ['text/html', 'Files'],
        [
          ['string', null],
          ['file', file],
        ],
      ),
    ),
    [file],
  );
});

test('a text that is copied from an office program is a text, and not the picture of it', () => {
  const file = fileOf('image.png', 'image/png');

  assert.deepEqual(
    getTransferredFiles(
      transferOf(
        ['text/plain', 'text/html', 'text/rtf', 'Files'],
        [
          ['string', null],
          ['string', null],
          ['string', null],
          ['file', file],
        ],
      ),
    ),
    [],
  );
});

test('a file that is dropped where nothing takes it does not replace the page, and anything else that is dragged is left alone', () => {
  for (const [types, defaultPrevented, refused] of [
    [['Files'], false, true],
    [['Files'], true, false],
    [['moveUserEvent/userIds'], false, false],
  ]) {
    let isPrevented = false;
    const event = { defaultPrevented, dataTransfer: { types, dropEffect: 'copy' }, preventDefault: () => void (isPrevented = true) };
    refuseDroppedFile(event);
    assert.deepEqual([isPrevented, event.dataTransfer.dropEffect], refused ? [true, 'none'] : [false, 'copy']);
  }
});
