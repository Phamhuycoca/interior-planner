import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPartition, commitOutline, flipOpening, paintItemRegion, paintRoomRegion, placeModule, setItemColor, setItemRotation,
} from '../scene/actions';
import {
  cleanProjectName, exportProject, newProject, openProject, parseProject, PROJECT_VERSION, serializeProject, slugify,
  usedCustomModules, useProject,
} from './project';
import { emptyScene, useScene } from '../scene/store';
import { useCustomModules } from '../catalog/customModuleStore';
import { buildModule, makeModelRef } from '../catalog/customModules';
import { findModule } from '../catalog/useCatalog';
import { useUi } from '../ui/store';

const scene = () => useScene.getState().scene;
const items = () => scene().items;
const add = (id: string, at: { x: number; y: number }, thr = 0) => placeModule(findModule(id)!, at, thr);

const customDoor = () => {
  const r = buildModule(
    { name: 'Cửa riêng', category: 'Cửa', mount: 'wall', width: 800, depth: 150, height: 2000, elevation: 0, price: 1, kind: 'opening', opening: { type: 'door', style: 'swing' }, color: '#7c3aed' },
    'custom-door0001',
  );
  if (!r.ok) throw new Error(r.error);
  return r.module;
};

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useProject.setState({ name: '' });
  useUi.setState({ paintMode: false, roomEdit: false, alignWalls: true });
});

/** Dựng một thiết kế đầy đủ: phòng vẽ tự do bo góc, vách, nội thất có màu/vùng, cửa lật mặt, người, sàn/tường có màu. */
function buildRichDesign() {
  commitOutline([{ x: 0, y: 0, radius: 400 }, { x: 6000, y: 0 }, { x: 6500, y: 4000 }, { x: 0, y: 4000 }]);
  const pid = addPartition()!;
  paintRoomRegion({ kind: 'partition', id: pid }, '#b91c1c');
  paintRoomRegion({ kind: 'floor' }, '#d6b48a');
  paintRoomRegion({ kind: 'wall', index: 1 }, '#334455');
  useCustomModules.setState({ modules: [customDoor()] });
  add('sofa-3', { x: 1800, y: 3300 });
  setItemColor(items()[0].id, '#b88a5a');
  paintItemRegion(items()[0].id, 'front', '#1e3a8a');
  add('door-1', { x: 3000, y: 100 }, 12);
  flipOpening(items()[1].id);
  add('person-m', { x: 4200, y: 3000 });
  setItemRotation(items()[2].id, 135);
  add('custom-door0001', { x: 5000, y: 100 }, 12);
}

describe('tên và tên file', () => {
  it('tên dự án gọn gàng, tối đa 80 ký tự', () => {
    expect(cleanProjectName('  Căn   hộ  2PN  ')).toBe('Căn hộ 2PN');
    expect(cleanProjectName('a'.repeat(200))).toHaveLength(80);
  });
  it('tên file bỏ dấu tiếng Việt và ký tự lạ', () => {
    expect(slugify('Căn hộ Đà Nẵng 2PN!')).toBe('can-ho-da-nang-2pn');
    expect(slugify('../../etc/passwd')).toBe('etc-passwd');
    expect(slugify('###')).toBe('');
  });
});

describe('lưu -> mở dự án', () => {
  it('thiết kế đầy đủ đi qua file và quay về y hệt (phòng, vách, màu, vùng, cửa, người, góc xoay)', () => {
    buildRichDesign();
    const before = structuredClone(scene());
    const text = serializeProject('Căn hộ A', scene(), useCustomModules.getState().modules);
    const parsed = parseProject(JSON.parse(text));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.name).toBe('Căn hộ A');
    expect(parsed.scene).toEqual(before);
    expect(parsed.scene.items.map((i) => i.kind)).toEqual([undefined, 'opening', 'person', 'opening']);
    expect(parsed.scene.items[1]).toMatchObject({ flip: true, rotation: 180 });
    expect(parsed.scene.room.paint).toEqual({ floor: '#d6b48a', walls: { '1': '#334455' } });
  });

  it('chỉ mang theo module tự tạo mà thiết kế đang dùng; module có sẵn và module không dùng thì không; bỏ tham chiếu GLB', () => {
    const used = customDoor();
    const unused = { ...customDoor(), id: 'custom-unused01', name: 'Không dùng' };
    const glb = buildModule({ name: 'Ghế', category: 'X', mount: 'floor', width: 600, depth: 600, height: 900, elevation: 0, price: 1, model: makeModelRef('custom-glb00001'), modelRotation: 90 }, 'custom-glb00001');
    if (!glb.ok) throw new Error(glb.error);
    useCustomModules.setState({ modules: [used, unused, glb.module] });
    add('door-1', { x: 3000, y: 100 }, 12);
    add('custom-door0001', { x: 1200, y: 100 }, 12);
    placeModule(glb.module, { x: 2000, y: 2000 }, 0);

    const picked = usedCustomModules(scene(), useCustomModules.getState().modules);
    expect(picked.map((m) => m.id)).toEqual(['custom-door0001', 'custom-glb00001']);
    const file = JSON.parse(serializeProject('', scene(), useCustomModules.getState().modules));
    expect(file.modules.map((m: { id: string }) => m.id)).toEqual(['custom-door0001', 'custom-glb00001']);
    expect(file.modules[1].model).toBeUndefined(); // file GLB không đi theo JSON
    expect(file.modules[1].modelRotation).toBeUndefined();
  });

  it('dùng cho đúng việc: file mẫu / file module / dữ liệu rác bị từ chối kèm lý do', () => {
    expect(parseProject(null)).toMatchObject({ ok: false });
    expect(parseProject([1])).toMatchObject({ ok: false });
    expect(parseProject({ app: 'interior-planner', templates: [] })).toMatchObject({ ok: false, error: expect.stringMatching(/không phải file dự án/) });
    expect(parseProject({ kind: 'project' })).toMatchObject({ ok: false, error: expect.stringMatching(/phiên bản/) });
    expect(parseProject({ kind: 'project', version: PROJECT_VERSION + 1, scene: {} })).toMatchObject({ ok: false, error: expect.stringMatching(/mới hơn/) });
    expect(parseProject({ kind: 'project', version: 1, scene: { room: { height: 2700 } } })).toMatchObject({ ok: false, error: expect.stringMatching(/căn phòng/) });
  });

  it('phần sai bị bỏ, phần đúng giữ: module lỗi, id trùng, màu/vùng lạ, vách ngoài phòng', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    add('coffee-table', { x: 1000, y: 1000 });
    const file = JSON.parse(serializeProject('x', scene(), []));
    const dup = { ...file.scene.items[0] }; // trùng id với module đầu
    file.scene.items.push(dup, { ...file.scene.items[1], id: 'bad', width: -5 }, 'rác', null);
    file.scene.items[0].color = 'url(x)';
    file.scene.items[0].paint = { front: '#112233', '<x>': '#445566' };
    file.scene.room.partitions = [{ id: 'out', a: { x: 100, y: 100 }, b: { x: 9000, y: 100 }, thickness: 100 }];
    file.modules = [{ name: 'hỏng' }, 5];
    const p = parseProject(file);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.scene.items.map((i) => i.id)).toEqual([file.scene.items[0].id, file.scene.items[1].id]);
    expect(p.scene.items[0].color).toBeUndefined();
    expect(p.scene.items[0].paint).toEqual({ front: '#112233' });
    expect(p.scene.room.partitions).toBeUndefined();
    expect(p.modules).toEqual([]);
  });

  it('giới hạn số module trong một dự án', () => {
    const file = JSON.parse(serializeProject('x', emptyScene(), []));
    const proto = { id: '', moduleId: 'sofa-3', x: 2000, y: 1500, rotation: 0, width: 100, depth: 100, height: 100, elevation: 0, materials: {} };
    file.scene.items = Array.from({ length: 800 }, (_, i) => ({ ...proto, id: `i${i}` }));
    const p = parseProject(file);
    expect(p.ok && p.scene.items.length).toBe(500);
  });
});

describe('mở dự án vào ứng dụng', () => {
  it('thay thiết kế, đặt tên, xóa lịch sử hoàn tác, bỏ chọn', () => {
    buildRichDesign();
    useScene.getState().select(items()[0].id);
    const file = JSON.parse(serializeProject('Bản A', scene(), useCustomModules.getState().modules));

    newProject();
    add('coffee-table', { x: 1000, y: 1000 });
    const p = parseProject(file);
    if (!p.ok) throw new Error(p.error);
    const res = openProject(p);
    expect(res.items).toBe(4);
    expect(items()).toHaveLength(4);
    expect(useProject.getState().name).toBe('Bản A');
    expect(useScene.temporal.getState().pastStates).toHaveLength(0);
    expect(useScene.getState().selectedId).toBeNull();
  });

  it('module tự tạo kèm theo được thêm vào thư viện nhưng KHÔNG ghi đè bản người dùng đã sửa', () => {
    const original = customDoor();
    useCustomModules.setState({ modules: [original] });
    add('custom-door0001', { x: 1200, y: 100 }, 12);
    const file = JSON.parse(serializeProject('x', scene(), useCustomModules.getState().modules));

    // máy khác: chưa có module -> được thêm
    useCustomModules.setState({ modules: [] });
    let p = parseProject(file);
    if (!p.ok) throw new Error(p.error);
    expect(openProject(p)).toMatchObject({ importedModules: 1, missingModules: 0 });
    expect(useCustomModules.getState().modules.map((m) => m.name)).toEqual(['Cửa riêng']);

    // đã có bản chỉnh sửa riêng -> giữ nguyên
    useCustomModules.setState({ modules: [{ ...original, name: 'Bản của tôi' }] });
    p = parseProject(file);
    if (!p.ok) throw new Error(p.error);
    expect(openProject(p)).toMatchObject({ importedModules: 0 });
    expect(useCustomModules.getState().modules[0].name).toBe('Bản của tôi');
  });

  it('thiết kế dùng module không còn trong thư viện: vẫn mở, báo số loại bị thiếu', () => {
    add('coffee-table', { x: 1000, y: 1000 });
    const file = JSON.parse(serializeProject('x', scene(), []));
    file.scene.items[0].moduleId = 'custom-da-xoa-1';
    const p = parseProject(file);
    if (!p.ok) throw new Error(p.error);
    expect(openProject(p)).toMatchObject({ items: 1, missingModules: 1 });
    expect(items()[0].moduleId).toBe('custom-da-xoa-1');
  });

  it('dự án mới: phòng trống, tên rỗng, hoàn tác sạch', () => {
    buildRichDesign();
    useProject.getState().setName('Cũ');
    newProject();
    expect(scene()).toEqual(emptyScene());
    expect(useProject.getState().name).toBe('');
    expect(useScene.temporal.getState().pastStates).toHaveLength(0);
  });

  it('exportProject: tên file theo tên dự án; mặc định "du-an.json"', () => {
    expect(exportProject().filename).toBe('du-an.json');
    useProject.getState().setName('Căn hộ Q7');
    const out = exportProject();
    expect(out.filename).toBe('can-ho-q7.json');
    expect(JSON.parse(out.text)).toMatchObject({ kind: 'project', name: 'Căn hộ Q7' });
  });
});
