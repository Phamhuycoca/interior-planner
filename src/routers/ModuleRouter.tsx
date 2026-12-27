import { lazy, Suspense } from 'react';
import { Spin } from 'antd';
import { Dashboard } from '../modules/dashboard/Dashboard';
import { Designer } from '../modules/system/Designer';
import { Cutting } from '../modules/engineering/Cutting';
import { Records } from '../modules/records/Records';
import type { Context } from '../modules/records/types';
const Planner = lazy(() => import('../modules/planner/Planner'));
export function ModuleRouter({ context, uid }: { context: Context; uid: string }) {
  switch (context.k) {
    case 'planner':
      return (
        <Suspense fallback={<Spin fullscreen />}>
          <Planner {...context} uid={uid} />
        </Suspense>
      );
    case 'admin':
      return <Dashboard {...context} />;
    case 'layout':
      return <Cutting {...context} />;
    case 'interface-designer':
      return <Designer {...context} />;
    default:
      return <Records {...context} />;
  }
}
