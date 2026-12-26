import { nanoid } from 'nanoid';
import { isHexColor, normalizeHex } from '../scene/paint/palette';
import type { CatalogModule } from '../scene/types';

export const MAX_CUSTOM = 30; // ảnh nằm trong localStorage nên giới hạn số lượng
export const MAX_NAME = 60;
export const MAX_CATEGORY = 40;
export const MAX_TEXTURE_CHARS = 120_000;

export const DIM_RANGE: [number, number] = [50, 6000];
export const HEIGHT_RANGE: [number, number] = [50, 3000];
export const ELEVATION_RANGE: [number, number] = [0, 2700];
const MAX_PRICE = 10_000_000_000;

export interface ModuleDraft {
  name: string;
  category: string;
  mount: 'floor' | 'wall';
  width: number;
  depth: number;
  height: number;
  elevation: number; // chỉ dùng khi mount = 'wall'
  price: number;
  texture?: string;
  model?: string; // tham chiếu idb:...
  modelRotation?: number;
  kind?: 'opening' | 'person'; // thiếu = nội thất
  opening?: { type: 'door' | 'window'; style: 'swing' | 'double' | 'sliding' | 'open' | 'fixed' };
  person?: { pose: 'stand' | 'sit'; color: string };
  color?: string; // màu mặc định (#rrggbb)
}

export const OPENING_STYLES: Record<'door' | 'window', string[]> = {
  door: ['swing', 'double', 'sliding', 'open'],
  window: ['sliding', 'fixed'],
};
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const MIN_OPENING_WIDTH = 300;

export type BuildResult = { ok: true; module: CatalogModule } | { ok: false; error: string };

const clean = (s: string, max: number) => s.trim().replace(/\s+/g, ' ').slice(0, max);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const TEXTURE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const ID_RE = /^custom-[A-Za-z0-9_-]{4,24}$/;
const MODEL_REF_RE = /^idb:(custom-[A-Za-z0-9_-]{4,24})@[a-z0-9]{1,12}$/;
export const MODEL_ROTATIONS = [0, 90, 180, 270];

/** Tham chiếu tới file GLB trong IndexedDB. Mỗi lần đổi file có phiên bản mới để làm mới cache. */
export const makeModelRef = (id: string) => `idb:${id}@${Date.now().toString(36)}`;
export const modelKey = (ref: string): string | null => MODEL_REF_RE.exec(ref)?.[1] ?? null;

export const isTextureUrl = (t: unknown): t is string =>
  typeof t === 'string' && t.length <= MAX_TEXTURE_CHARS && TEXTURE_RE.test(t);

function checkRange(label: string, v: number, [lo, hi]: [number, number]): string | null {
  return isNum(v) && v >= lo && v <= hi ? null : `${label} phải từ ${lo} đến ${hi} mm`;
}

export function buildModule(d: ModuleDraft, id?: string): BuildResult {
  const name = clean(d.name, MAX_NAME);
  if (!name) return { ok: false, error: 'Nhập tên module' };
  const mount = d.kind === 'opening' ? 'wall' : d.kind === 'person' ? 'floor' : d.mount; // cửa luôn trên tường, người luôn đứng sàn
  if (d.kind !== undefined && d.kind !== 'opening' && d.kind !== 'person') return { ok: false, error: 'Loại module không hợp lệ' };
  if (d.kind === 'opening') {
    const o = d.opening;
    if (!o || !OPENING_STYLES[o.type]?.includes(o.style)) return { ok: false, error: 'Kiểu cửa không hợp lệ' };
    if (!(d.width >= MIN_OPENING_WIDTH)) return { ok: false, error: `Cửa rộng tối thiểu ${MIN_OPENING_WIDTH} mm` };
    if (!(d.depth >= 50 && d.depth <= 500)) return { ok: false, error: 'Độ dày tường từ 50 đến 500 mm' };
  }
  if (d.kind === 'person' && (!d.person || !['stand', 'sit'].includes(d.person.pose) || !COLOR_RE.test(d.person.color))) {
    return { ok: false, error: 'Thông tin người không hợp lệ' };
  }
  const err =
    checkRange('Dài', d.width, DIM_RANGE) ??
    checkRange('Rộng', d.depth, DIM_RANGE) ??
    checkRange('Cao', d.height, HEIGHT_RANGE) ??
    (mount === 'wall' ? checkRange(d.kind === 'opening' ? 'Cao bệ cửa' : 'Cách sàn', d.elevation, ELEVATION_RANGE) : null);
  if (err) return { ok: false, error: err };
  if (mount === 'wall' && d.elevation + d.height > ELEVATION_RANGE[1]) {
    return { ok: false, error: `Cách sàn + chiều cao không được vượt ${ELEVATION_RANGE[1]} mm (trần)` };
  }
  if (!isNum(d.price) || d.price < 0 || d.price > MAX_PRICE) return { ok: false, error: 'Giá không hợp lệ' };
  if (d.color !== undefined && !isHexColor(d.color)) return { ok: false, error: 'Màu mặc định không hợp lệ' };
  if (d.texture !== undefined && !isTextureUrl(d.texture)) return { ok: false, error: 'Ảnh không hợp lệ hoặc quá nặng' };
  if (d.model !== undefined && !MODEL_REF_RE.test(d.model)) return { ok: false, error: 'Mô hình 3D không hợp lệ' };
  const rotation = d.modelRotation ?? 0;
  if (!MODEL_ROTATIONS.includes(rotation)) return { ok: false, error: 'Hướng mô hình phải là 0, 90, 180 hoặc 270' };

  return {
    ok: true,
    module: {
      id: id ?? `custom-${nanoid(8)}`,
      name,
      category: clean(d.category, MAX_CATEGORY) || 'Khác',
      size: { width: Math.round(d.width), depth: Math.round(d.depth), height: Math.round(d.height) },
      mount,
      ...(mount === 'wall' ? { defaultElevation: Math.round(d.elevation) } : {}),
      ...(d.kind === 'opening' ? { kind: 'opening' as const, opening: { type: d.opening!.type, style: d.opening!.style } } : {}),
      ...(d.kind === 'person' ? { kind: 'person' as const, person: { pose: d.person!.pose, color: d.person!.color } } : {}),
      ...(d.texture ? { texture: d.texture } : {}),
      ...(d.color ? { color: normalizeHex(d.color) } : {}),
      ...(d.model ? { model: d.model, ...(rotation ? { modelRotation: rotation } : {}) } : {}),
      price: Math.round(d.price),
      custom: true,
    },
  };
}

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : null);

function parseOpening(v: unknown): ModuleDraft['opening'] {
  const o = asObj(v);
  if (!o || (o.type !== 'door' && o.type !== 'window') || typeof o.style !== 'string') return undefined;
  return OPENING_STYLES[o.type].includes(o.style) ? { type: o.type, style: o.style as 'swing' } : undefined;
}
function parsePerson(v: unknown): ModuleDraft['person'] {
  const o = asObj(v);
  if (!o || (o.pose !== 'stand' && o.pose !== 'sit') || typeof o.color !== 'string' || !COLOR_RE.test(o.color)) return undefined;
  return { pose: o.pose, color: o.color };
}

/** Nhận mảng hoặc { modules: [...] }. Mục sai bị bỏ; dữ liệu từ localStorage/file đều qua đây. */
/**
 * `keepModel`: chỉ true khi đọc từ localStorage (file GLB nằm trong IndexedDB của máy này).
 * File JSON nhập từ máy khác không mang theo file GLB nên bỏ tham chiếu mô hình.
 */
export function parseCustomModules(raw: unknown, keepModel = false): CatalogModule[] {
  const list = Array.isArray(raw) ? raw : asObj(raw)?.modules;
  if (!Array.isArray(list)) return [];
  const out: CatalogModule[] = [];
  for (const entry of list.slice(0, MAX_CUSTOM)) {
    const o = asObj(entry);
    const size = asObj(o?.size);
    if (!o || !size || typeof o.name !== 'string') continue;
    const res = buildModule(
      {
        name: o.name,
        category: typeof o.category === 'string' ? o.category : '',
        mount: o.mount === 'wall' ? 'wall' : 'floor',
        width: size.width as number,
        depth: size.depth as number,
        height: size.height as number,
        elevation: isNum(o.defaultElevation) ? o.defaultElevation : 0,
        price: o.price as number,
        texture: typeof o.texture === 'string' ? o.texture : undefined,
        model: keepModel && typeof o.model === 'string' ? o.model : undefined,
        modelRotation: isNum(o.modelRotation) && MODEL_ROTATIONS.includes(o.modelRotation) ? o.modelRotation : 0,
        kind: o.kind === 'opening' || o.kind === 'person' ? o.kind : undefined,
        opening: parseOpening(o.opening),
        person: parsePerson(o.person),
        color: isHexColor(o.color) ? o.color : undefined,
      },
      typeof o.id === 'string' && ID_RE.test(o.id) ? o.id : undefined,
    );
    if (res.ok) out.push(res.module);
  }
  return out;
}

/** Bản module mang đi được: bỏ tham chiếu mô hình GLB (file GLB nằm trong IndexedDB của máy này, không đi kèm JSON). */
export function portableModules(list: CatalogModule[]): CatalogModule[] {
  return list.map(({ model: _m, modelRotation: _r, ...rest }) => rest);
}

export function serializeModules(list: CatalogModule[]): string {
  return JSON.stringify({ app: 'interior-planner', version: 1, modules: portableModules(list) }, null, 2);
}
