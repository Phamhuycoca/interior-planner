import { useMemo } from 'react';
import type { CatalogModule } from '../scene/types';
import { useCustomModules } from './customModuleStore';
import mock from './mock.json';

// Module có sẵn (mock). Sau này thay bằng gọi API, giữ nguyên chữ ký.
export const builtinModules = mock as unknown as CatalogModule[];

/** Tra module theo id, ngoài React (dùng trong actions). */
export function findModule(id: string): CatalogModule | undefined {
  return builtinModules.find((m) => m.id === id) ?? useCustomModules.getState().modules.find((m) => m.id === id);
}

export function useCatalog() {
  const custom = useCustomModules((s) => s.modules);
  return useMemo(() => {
    const modules = [...builtinModules, ...custom];
    return { modules, byId: new Map(modules.map((m) => [m.id, m])) };
  }, [custom]);
}
