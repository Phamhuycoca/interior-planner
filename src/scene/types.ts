export type Vec2 = { x: number; y: number }; // mm

export interface Opening {
  id: string;
  type: 'door' | 'window';
  wallIndex: number; // cạnh thứ i của đa giác
  offset: number; // khoảng cách từ đầu cạnh
  width: number;
  height: number;
  sill: number; // độ cao so với sàn
}

/** Tham số hình dạng phòng (mm). Từ đây sinh ra đa giác sàn; thiếu thì là phòng tùy chỉnh. */
export type RoomLayout =
  | { kind: 'rect'; width: number; depth: number }
  | {
      kind: 'L';
      width: number;
      depth: number;
      notchWidth: number;
      notchDepth: number;
      corner: 'tl' | 'tr' | 'bl' | 'br'; // góc bị khuyết
    }
  | {
      kind: 'U';
      width: number;
      depth: number;
      notchWidth: number;
      notchDepth: number;
      opening: 'top' | 'bottom'; // phía có khe lõm
    };

export interface Room {
  layout?: RoomLayout;
  points: Vec2[]; // đa giác sàn, theo chiều kim đồng hồ (hệ y hướng xuống)
  height: number; // chiều cao trần
  openings: Opening[];
}

export interface Placement {
  id: string;
  moduleId: string;
  x: number;
  y: number; // mm, tâm module
  rotation: number; // độ, bội của 90
  width: number;
  depth: number;
  height: number;
  elevation: number; // 0 = đứng sàn, >0 = treo tường
  materials: Record<string, string>; // slot -> materialId
}

export interface Scene {
  version: 1;
  room: Room;
  items: Placement[];
}

export interface CatalogModule {
  id: string;
  name: string;
  category: string;
  size: { width: number; depth: number; height: number };
  limits?: {
    width?: [number, number];
    depth?: [number, number];
    height?: [number, number];
  };
  mount: 'floor' | 'wall';
  defaultElevation?: number;
  model?: string; // GLB: đường dẫn (vd /models/ghe.glb) hoặc 'idb:<id>@<ver>' (file người dùng tải lên); thiếu thì dựng hộp
  modelRotation?: number; // xoay mô hình quanh trục đứng (0/90/180/270) để mặt trước quay về +Z
  texture?: string; // ảnh mặt trước dán lên hộp (URL hoặc data URL)
  price: number;
  custom?: boolean; // module do người dùng tự thêm
}
