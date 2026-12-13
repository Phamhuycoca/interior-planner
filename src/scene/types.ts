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

/** Đỉnh của phòng vẽ tự do (mm). `radius` > 0 thì bo tròn góc tại đỉnh này. */
export interface OutlineVertex extends Vec2 {
  radius?: number;
}

/** Vách ngăn: đoạn tường dày nằm trong phòng, chặn nội thất. */
export interface Partition {
  id: string;
  a: Vec2;
  b: Vec2;
  thickness: number; // mm
  height?: number; // mm; thiếu = cao tới trần
  color?: string; // màu vách (#rrggbb)
}

/** Tham số hình dạng phòng (mm). Từ đây sinh ra đa giác sàn; thiếu thì là phòng tùy chỉnh. */
export type RoomLayout =
  | { kind: 'poly'; vertices: OutlineVertex[] } // phòng vẽ tự do: số đỉnh bất kỳ, cạnh xiên, bo góc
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

/** Màu các bề mặt phòng. Tường đánh số theo cạnh của đa giác sàn (chỉ số cạnh i nối đỉnh i -> i+1). */
export interface RoomPaint {
  floor?: string;
  wall?: string; // màu chung của mọi tường
  walls?: Record<string, string>; // màu riêng từng tường (chỉ số cạnh -> màu), ưu tiên hơn `wall`
}

export interface Room {
  paint?: RoomPaint;
  layout?: RoomLayout;
  partitions?: Partition[];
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
  elevation: number; // 0 = đứng sàn, >0 = treo tường (cửa sổ: độ cao bệ cửa)
  elevation: number; // 0 = đứng sàn, >0 = treo tường (cửa sổ: độ cao bệ cửa)
  materials: Record<string, string>; // slot -> materialId
  kind?: 'opening' | 'person'; // thiếu = nội thất. 'opening' = cửa đi/cửa sổ nằm trên tường; 'person' = người (tham chiếu tỉ lệ)
  swing?: 'single' | 'double'; // cửa đi có cánh mở: chừa vùng quét cánh, đồ đạc không được chắn
  hinge?: 'left' | 'right'; // phía bản lề của cửa 1 cánh (nhìn từ mặt trước)
  flip?: boolean; // cửa: đổi mặt trước (cánh mở ra phía ngược lại)
  color?: string; // màu riêng của module này (#rrggbb); thiếu = màu mặc định của module/nhóm
  paint?: Record<string, string>; // màu theo từng vùng (id vùng -> #rrggbb), ưu tiên hơn `color`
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
  color?: string; // màu mặc định (#rrggbb); thiếu = theo nhóm
  kind?: 'opening' | 'person'; // thiếu = nội thất
  opening?: { type: 'door' | 'window'; style: 'swing' | 'double' | 'sliding' | 'open' | 'fixed' };
  person?: { pose: 'stand' | 'sit'; color: string };
  color?: string; // màu mặc định (#rrggbb); thiếu = theo nhóm
  kind?: 'opening' | 'person'; // thiếu = nội thất
  opening?: { type: 'door' | 'window'; style: 'swing' | 'double' | 'sliding' | 'open' | 'fixed' };
  person?: { pose: 'stand' | 'sit'; color: string };
}
