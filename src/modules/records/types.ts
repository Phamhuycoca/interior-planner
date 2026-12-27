import type { DB } from './domain';
export type Action = (args: Record<string, any>) => Promise<boolean>;
export type Draft = { kind: string; id?: string; data: Record<string, any> };
export type Context = {
  db: DB;
  rows: DB;
  role: string;
  k: string;
  act: Action;
  go: (path: string) => void;
  edit: (d: Draft) => void;
  layout: any;
};
