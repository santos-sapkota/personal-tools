import type { Note } from '../rules/note';

const WIDTH = 1080;
const MARGIN = 72;
const LINE_HEIGHT = 84;
const TITLE_SIZE = 64;
const TEXT_SIZE = 40;
const FONT = 'Figtree, system-ui, "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif';

/** Draws the note as a picture, so it looks the same on every phone it is sent to. */
export async function drawNote(note: Note): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const setFont = (weight: number, size: number) => {
    context.font = `${weight} ${size}px ${FONT}`;
  };

  // The longest line decides the text size, so nothing is ever cut off.
  setFont(400, TEXT_SIZE);
  const longest = Math.max(...note.lines.map((line) => context.measureText(line).width));
  const textSize = Math.min(TEXT_SIZE, (TEXT_SIZE * (WIDTH - 2 * MARGIN)) / longest);

  canvas.width = WIDTH;
  canvas.height = 2 * MARGIN + TITLE_SIZE + (note.lines.length + 2.4) * LINE_HEIGHT;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#211b1d';

  let y = MARGIN + TITLE_SIZE;
  setFont(700, TITLE_SIZE);
  context.fillText(note.title, MARGIN, y);
  y += LINE_HEIGHT * 0.4;
  setFont(400, textSize);
  for (const line of note.lines) {
    y += LINE_HEIGHT;
    context.fillText(line, MARGIN, y);
  }
  setFont(700, TEXT_SIZE + 6);
  context.fillText(note.total, MARGIN, y + LINE_HEIGHT * 1.6);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (picture) => (picture ? resolve(picture) : reject(new Error('No picture'))),
      'image/png',
    ),
  );
}
