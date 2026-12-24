import { expect, test } from 'vitest';
import { readTags } from '../../src/library/tags';

/** The smallest MP3 the tag reader accepts: ID3v2.3 text frames, then two silent MPEG frames. */
function taggedMp3(frames: Record<string, string>): File {
  const text = new TextEncoder();
  const body = Object.entries(frames).flatMap(([id, value]) => {
    const data = [0, ...text.encode(value)];
    return [...text.encode(id), 0, 0, 0, data.length, 0, 0, ...data];
  });
  const size = [21, 14, 7, 0].map((shift) => (body.length >> shift) & 0x7f);
  const audio = new Uint8Array(417 * 2);
  for (const at of [0, 417]) audio.set([0xff, 0xfb, 0x90, 0x00], at);
  const head = new Uint8Array([...text.encode('ID3'), 3, 0, 0, ...size, ...body]);
  return new File([head, audio], 'untitled.mp3', { type: 'audio/mpeg' });
}

test('the tags of a file are read, not guessed from its path', async () => {
  const file = taggedMp3({
    TIT2: 'So What',
    TPE1: 'Miles Davis',
    TPE2: 'Miles Davis Sextet',
    TALB: 'Kind of Blue',
    TRCK: '3/5',
    TPOS: '2/2',
    TCON: 'Jazz',
    TYER: '1959',
  });
  expect(await readTags(file, 'untitled.mp3')).toMatchObject({
    title: 'So What',
    artist: 'Miles Davis',
    albumArtist: 'Miles Davis Sextet',
    album: 'Kind of Blue',
    trackNo: 3,
    discNo: 2,
    genre: 'Jazz',
    year: 1959,
  });
});
