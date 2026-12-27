import { type DB, by, find, sum, title, qty, mat } from '../records/domain';
export function pack(db: DB, width: number, height: number, gap: number) {
  const sheets: {
    material: string;
    depth: number;
    x: number;
    y: number;
    h: number;
    parts: { x: number; y: number; w: number; h: number; label: string }[];
    area: number;
    edge: number;
  }[] = [];
  for (const r of by(db, 'cut')) {
    const w = r['Dài (mm)'],
      h = r['Rộng (mm)'],
      depth = r['Dày (mm)'];
    if (w > width || h > height || !(width > 0 && height > 0 && gap >= 0))
      throw Error('Kiểm tra khổ tấm cho ' + r[title]);
    if (sum(by(db, 'cut'), (p) => p[qty]) > 5000) throw Error('Chọn tối đa 5.000 chi tiết mỗi lần');
    for (let i = 0; i < r[qty]; i++) {
      let s = [...sheets].reverse().find((t) => t.material === r[mat] && t.depth === depth);
      if (s && s.x + w > width) {
        s.y += s.h + gap;
        s.x = s.h = 0;
      }
      if (!s || s.y + h > height) {
        s = { material: r[mat], depth, x: 0, y: 0, h: 0, parts: [], area: 0, edge: 0 };
        sheets.push(s);
      }
      s.parts.push({ x: s.x, y: s.y, w, h, label: r[title] });
      s.x += w + gap;
      s.h = Math.max(s.h, h);
      s.area += w * h;
      const edge = String(r['Chỉ cạnh'] || '').toUpperCase();
      s.edge +=
        edge === '4'
          ? 2 * (w + h)
          : Number(edge.match(/([12])D/)?.[1] || 0) * w + Number(edge.match(/([12])R/)?.[1] || 0) * h;
    }
  }
  return sheets;
}
