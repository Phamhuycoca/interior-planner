import './app/styles/index.scss';
import { useEffect, useState } from 'react';
import { App, Select, Button } from 'antd';
import Editor from './app/App';
import { restoreDraft, startAutosave, browserKV, DRAFT_KEY, type KV } from './project/autosave';
import { exportProject, openProject, parseProject } from './project/project';
import { by, find, title } from '../records/domain';
import { useStyles } from '../../styles/orbit';
import type { Context } from '../records/types';
export default function Planner({ db, go, uid, act }: Context & { uid: string }) {
  const { styles } = useStyles();
  const { modal, message } = App.useApp();
  const [id, set] = useState(new URLSearchParams(location.search).get('project') || undefined);
  const project = find(db, id || '');
  useEffect(() => {
    const key = DRAFT_KEY + ':' + uid;
    const kv: KV = {
      getItem: () => browserKV.getItem(key),
      setItem: (_, v) => browserKV.setItem(key, v),
      removeItem: () => browserKV.removeItem(key),
    };
    restoreDraft(kv);
    return startAutosave(kv);
  }, [uid]);
  function load(raw: unknown) {
    const parsed = parseProject(raw);
    if (!parsed.ok) return message.error(parsed.error);
    modal.confirm({
      title: 'Thay bản đang vẽ bằng thiết kế đã lưu?',
      onOk: () => {
        openProject(parsed);
      },
    });
  }
  return (
    <div className={styles.planner}>
      <div className={styles.bar}>
        <Button onClick={() => go('admin')}>← Orbit</Button>
        <Select
          className={styles.search}
          placeholder="Chọn công trình"
          value={id}
          onChange={set}
          showSearch={{ optionFilterProp: 'label' }}
          options={by(db, 'project').map((r) => ({ value: r.id, label: r[title] }))}
        />
        <Button disabled={!project?.drawing} onClick={() => load(project?.drawing)}>
          Mở bản lưu
        </Button>
        <Button
          type="primary"
          disabled={!project}
          onClick={() =>
            modal.confirm({
              title: 'Lưu thiết kế vào ' + project?.[title] + '?',
              content: project?.drawing ? 'Bản đã lưu sẽ được thay thế.' : 'Lưu bản vẽ dưới dạng JSON.',
              onOk: async () => {
                await act({ op: 'planner', id, drawing: JSON.parse(exportProject().text) });
              },
            })
          }
        >
          Lưu vào công trình
        </Button>
        {browserKV.getItem(DRAFT_KEY) && (
          <Button
            onClick={() =>
              modal.confirm({
                title: 'Khôi phục bản nháp cũ trên máy?',
                onOk: () => {
                  restoreDraft();
                },
              })
            }
          >
            Bản nháp cũ
          </Button>
        )}
      </div>
      <section>
        <Editor />
      </section>
    </div>
  );
}
