import { LANE_INFO, LANES } from '../core/lanes.ts';
import type { Grade, Result } from '../core/score.ts';
import { KAWUNG_PETAL } from './kawungPetal.ts';

export interface ScoreCardContent {
  /** Null when playing without a camera; the mark takes its place. */
  photo: HTMLCanvasElement | null;
  title: string;
  difficulty: string;
  result: Result;
}

/** 4:5, the tallest shape that social apps show without cropping. */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const PHOTO_HEIGHT = 810;
const MARGIN = 64;
const TILE = { y: 620, size: 340, radius: 28 };
const STATS_X = MARGIN + TILE.size + 44;

const COLORS = { ground: '#262b7f', track: '#14173f', text: '#f3f3ff', soft: '#c5c8f2' };
const GRADE_COLORS: Record<Grade, string> = {
  S: '#ffc21a',
  A: '#3ddc97',
  B: '#6cc7ff',
  C: '#ff6b57',
  D: '#c5c8f2',
};
const DISPLAY = '"Dela Gothic One", sans-serif';
const BODY = '"Plus Jakarta Sans Variable", sans-serif';

/** Draws the picture a player keeps after a song: their photo, grade, combo and score. */
export async function drawScoreCard(card: ScoreCardContent): Promise<Blob> {
  // A canvas does not wait for web fonts by itself.
  await Promise.all([
    document.fonts.load(`100px ${DISPLAY}`),
    document.fonts.load(`700 40px ${BODY}`),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the score card.');

  context.fillStyle = COLORS.ground;
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (card.photo) drawPhoto(context, card.photo);
  else drawPhotoStandIn(context);
  drawGrade(context, card.result.grade);
  drawText(context, card);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The score card could not be saved.'))),
      'image/jpeg',
      0.92,
    );
  });
}

function drawPhoto(context: CanvasRenderingContext2D, photo: HTMLCanvasElement): void {
  // Fill the frame and crop what does not fit, evenly on both sides.
  const scale = Math.max(CARD_WIDTH / photo.width, PHOTO_HEIGHT / photo.height);
  const [width, height] = [CARD_WIDTH / scale, PHOTO_HEIGHT / scale];
  const [x, y] = [(photo.width - width) / 2, (photo.height - height) / 2];
  context.drawImage(photo, x, y, width, height, 0, 0, CARD_WIDTH, PHOTO_HEIGHT);
}

function drawPhotoStandIn(context: CanvasRenderingContext2D): void {
  context.fillStyle = COLORS.track;
  context.fillRect(0, 0, CARD_WIDTH, PHOTO_HEIGHT);
  drawMark(context, 270, 100, 540);
}

function drawGrade(context: CanvasRenderingContext2D, grade: Grade): void {
  context.fillStyle = GRADE_COLORS[grade];
  context.beginPath();
  context.roundRect(MARGIN, TILE.y, TILE.size, TILE.size, TILE.radius);
  context.fill();

  context.fillStyle = COLORS.track;
  context.font = `270px ${DISPLAY}`;
  // Centre the ink of the letter, not its line box.
  const ink = context.measureText(grade);
  const inkWidth = ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft;
  const inkHeight = ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent;
  context.fillText(
    grade,
    MARGIN + (TILE.size - inkWidth) / 2,
    TILE.y + (TILE.size + inkHeight) / 2,
  );
}

function drawText(
  context: CanvasRenderingContext2D,
  { title, difficulty, result }: ScoreCardContent,
): void {
  const right = CARD_WIDTH - MARGIN;
  const write = (text: string, x: number, y: number, font: string, color = COLORS.text) => {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, x, y, right - x);
  };

  const comboLabel = result.fullCombo ? 'Full combo!' : 'Longest combo';
  write(comboLabel, STATS_X, 872, `700 38px ${BODY}`, COLORS.soft);
  write(String(result.maxCombo), STATS_X, 984, `120px ${DISPLAY}`);

  write(title, MARGIN, 1096, `60px ${DISPLAY}`);
  const score = `${difficulty}, ${result.score.toLocaleString('en')} points`;
  write(score, MARGIN, 1160, `700 40px ${BODY}`, COLORS.soft);

  drawMark(context, MARGIN, 1222, 72);
  write('Jepit', MARGIN + 92, 1274, `44px ${DISPLAY}`);
  const date = new Date().toLocaleDateString('en-GB', { dateStyle: 'long' });
  context.textAlign = 'right';
  context.font = `500 34px ${BODY}`;
  context.fillStyle = COLORS.soft;
  context.fillText(date, right, 1271);
  context.textAlign = 'left';
}

function drawMark(context: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const petal = new Path2D(KAWUNG_PETAL);
  context.save();
  context.translate(x, y);
  context.scale(size / 100, size / 100);
  for (const lane of LANES) {
    context.fillStyle = LANE_INFO[lane].color;
    context.fill(petal);
    context.translate(50, 50);
    context.rotate(Math.PI / 2);
    context.translate(-50, -50);
  }
  context.restore();
}
