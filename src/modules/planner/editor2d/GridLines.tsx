import { Shape } from 'react-konva';
import type { Context } from 'konva/lib/Context';
import type { Shape as KShape } from 'konva/lib/Shape';

export interface View {
  scale: number; // px / mm
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

const STEPS = [100, 500, 1000, 5000, 10000];
const pickStep = (scale: number) => STEPS.find((s) => s * scale >= 14) ?? STEPS[STEPS.length - 1];

function drawLines(ctx: Context, shape: KShape, view: View, size: Size, step: number) {
  const x0 = -view.x / view.scale;
  const x1 = (size.width - view.x) / view.scale;
  const y0 = -view.y / view.scale;
  const y1 = (size.height - view.y) / view.scale;
  ctx.beginPath();
  for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) {
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
  }
  for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) {
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.fillStrokeShape(shape);
}

export function GridLines({ view, size }: { view: View; size: Size }) {
  const step = pickStep(view.scale);
  return (
    <>
      <Shape
        listening={false}
        stroke="#e5e7eb"
        strokeWidth={1}
        strokeScaleEnabled={false}
        sceneFunc={(ctx, shape) => drawLines(ctx, shape, view, size, step)}
      />
      <Shape
        listening={false}
        stroke="#d1d5db"
        strokeWidth={1}
        strokeScaleEnabled={false}
        sceneFunc={(ctx, shape) => drawLines(ctx, shape, view, size, step * 5)}
      />
    </>
  );
}
