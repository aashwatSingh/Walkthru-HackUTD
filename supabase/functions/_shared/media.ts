// Is this stored file really a photo or a video? A name ending in .jpg proves nothing: without this check a web
// page or an empty file saved as .jpg counted as evidence, and an inspection could be submitted with nothing to
// look at. This reads the file's own structure. It cannot tell whether the photo shows the room.
const MIN_PHOTO_SIDE = 100; // pixels; the app sends about 1024
const MIN_VIDEO_BYTES = 1_000;

/** Width and height of a JPEG, or null if the bytes are not one or hold headers without the picture. */
export function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let size: { width: number; height: number } | null = null;
  for (let i = 2; i + 4 <= b.length;) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; } // padding between segments
    const length = (b[i + 2] << 8) | b[i + 3];
    if (length < 2) return null;
    // SOF0 to SOF15 hold the dimensions, except C4, C8 and CC, which are something else
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && i + 9 <= b.length) {
      size = { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    }
    if (marker === 0xda) { // the image data starts here
      // Every 8 x 8 block takes at least 2 bits, so far less than that means the picture is missing or cut off.
      return size && b.length - (i + 2 + length) >= (size.width * size.height) / 64 / 4 ? size : null;
    }
    i += 2 + length;
  }
  return null;
}

/** What to tell the student when the file can't be evidence, or null when it can. */
export function fileProblem(bytes: Uint8Array, path: string): string | null {
  if (path.endsWith('.jpg')) {
    const size = jpegSize(bytes);
    return size && Math.min(size.width, size.height) >= MIN_PHOTO_SIDE ? null : 'That file is not a photo. Take the photo again.';
  }
  const mp4 = String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp';
  const webm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  return bytes.length >= MIN_VIDEO_BYTES && (path.endsWith('.mp4') ? mp4 : webm) ? null : 'That file is not a video. Record it again.';
}
