import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../scene/geometry/geometry';
import { buildRoomPoints, layoutLimits, normalizeLayout, ROOM_TEMPLATES, validateLayout } from './roomTemplates';
import { isSimplePolygon } from '../scene/geometry/polygon';
import { validatePartition } from '../scene/geometry/roomShape';
import { polygonSign } from '../scene/geometry/to3d';
import type { RoomLayout, Vec2 } from '../scene/types';

const area = (pts: Vec2[]) =>
  Math.abs(pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a.x * b.y - b.x * a.y; }, 0)) / 2;
const axisAligned = (pts: Vec2[]) =>
  pts.every((a, i) => { const b = pts[(i + 1) % pts.length]; return (a.x === b.x) !== (a.y === b.y); });

describe('buildRoomPoints', () => {
  it('mọi mẫu: đi theo chiều kim đồng hồ, cạnh thẳng, đơn giản, diện tích hợp lý', () => {
    for (const t of ROOM_TEMPLATES) {
      const pts = buildRoomPoints(t.layout);
      expect(polygonSign(pts)).toBe(1);
      expect(isSimplePolygon(pts)).toBe(true);
      expect(validateLayout(t.layout)).toBeNull();
      const l = normalizeLayout(t.layout);
      if (l.kind === 'poly') {
        expect(pts.length).toBeGreaterThanOrEqual(l.vertices.length);
        expect(area(pts)).toBeGreaterThan(2_000_000);
      } else {
        expect(axisAligned(pts)).toBe(true);
        const cut = l.kind === 'rect' ? 0 : l.notchWidth * l.notchDepth;
        expect(area(pts)).toBe(l.width * l.depth - cut);
        expect(Math.max(...pts.map((p) => p.x))).toBe(l.width);
        expect(Math.max(...pts.map((p) => p.y))).toBe(l.depth);
      }
    }
  });

  it('vách ngăn của mẫu nằm trong phòng của mẫu', () => {
    for (const t of ROOM_TEMPLATES.filter((x) => x.partitions)) {
      const pts = buildRoomPoints(t.layout);
      for (const w of t.partitions!) expect(validatePartition({ ...w, id: 'x' }, { points: pts })).toBeNull();
    }
  });

  it('chữ L: góc khuyết nằm đúng góc đã chọn', () => {
    const base: RoomLayout = { kind: 'L', width: 6000, depth: 5000, notchWidth: 2000, notchDepth: 2000, corner: 'br' };
    const probe = {
      tl: { x: 100, y: 100 }, tr: { x: 5900, y: 100 }, bl: { x: 100, y: 4900 }, br: { x: 5900, y: 4900 },
    };
    for (const corner of ['tl', 'tr', 'bl', 'br'] as const) {
      const pts = buildRoomPoints({ ...base, corner });
      expect(polygonSign(pts)).toBe(1);
      for (const c of ['tl', 'tr', 'bl', 'br'] as const) {
        expect(pointInPolygon(probe[c], pts)).toBe(c !== corner);
      }
    }
  });

  it('chữ U: khe ở giữa, phía trên hoặc dưới', () => {
    const base: RoomLayout = { kind: 'U', width: 6000, depth: 5000, notchWidth: 2000, notchDepth: 2000, opening: 'top' };
    const top = buildRoomPoints(base);
    expect(pointInPolygon({ x: 3000, y: 500 }, top)).toBe(false);
    expect(pointInPolygon({ x: 3000, y: 4500 }, top)).toBe(true);
    expect(pointInPolygon({ x: 500, y: 500 }, top)).toBe(true);
    const bottom = buildRoomPoints({ ...base, opening: 'bottom' });
    expect(polygonSign(bottom)).toBe(1);
    expect(pointInPolygon({ x: 3000, y: 4500 }, bottom)).toBe(false);
    expect(pointInPolygon({ x: 3000, y: 500 }, bottom)).toBe(true);
  });
});

describe('normalizeLayout', () => {
  it('kẹp kích thước vào dải hợp lệ', () => {
    expect(normalizeLayout({ kind: 'rect', width: 999999, depth: 10 })).toEqual({ kind: 'rect', width: 30000, depth: 1500 });
  });
  it('phần khuyết không được ăn hết phòng', () => {
    const l = normalizeLayout({ kind: 'L', width: 3000, depth: 3000, notchWidth: 2900, notchDepth: 2900, corner: 'br' });
    expect(l.kind === 'L' && l.notchWidth).toBe(2000);
    expect(l.kind === 'L' && l.notchDepth).toBe(2000);
  });
  it('chữ U: giữ mỗi bên tối thiểu 1 m', () => {
    const l = normalizeLayout({ kind: 'U', width: 6000, depth: 5000, notchWidth: 5500, notchDepth: 2000, opening: 'top' });
    expect(l.kind === 'U' && l.notchWidth).toBe(4000);
  });
  it('idempotent trên các mẫu có sẵn', () => {
    for (const t of ROOM_TEMPLATES) {
      const once = normalizeLayout(t.layout);
      expect(normalizeLayout(once)).toEqual(once);
    }
  });
  it('layoutLimits khớp normalize', () => {
    const l: RoomLayout = { kind: 'L', width: 6000, depth: 5000, notchWidth: 2500, notchDepth: 2000, corner: 'br' };
    expect(layoutLimits(l).notchWidth).toEqual([500, 5000]);
    expect(layoutLimits(l).notchDepth).toEqual([500, 4000]);
  });
});
