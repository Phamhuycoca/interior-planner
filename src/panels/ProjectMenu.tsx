import { useRef, useState } from 'react';
import { App, Button, Dropdown, Input, Modal, Tooltip } from 'antd';
import { FileAddOutlined, FolderOpenOutlined, SaveOutlined, EditOutlined } from '@ant-design/icons';
import { MAX_PROJECT_NAME, newProject, openProject, useProject } from '../scene/project';
import { describeOpen, isDesignEmpty, readProjectFile, saveProjectFile } from '../scene/projectIo';
import { useUi } from '../ui/store';

const toast = (m: string) => useUi.getState().showToast(m);

/** Menu Dự án: mới, mở từ file, lưu ra file, đặt tên. Thiết kế còn được tự lưu nháp trong trình duyệt. */
export function ProjectMenu() {
  const { modal } = App.useApp();
  const name = useProject((s) => s.name);
  const setName = useProject((s) => s.setName);
  const fileRef = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');

  const confirmReplace = (title: string, okText: string, run: () => void) => {
    if (isDesignEmpty()) return run();
    modal.confirm({
      title,
      content: 'Thiết kế hiện tại sẽ bị thay thế. Hãy lưu ra file trước nếu muốn giữ lại.',
      okText,
      cancelText: 'Hủy',
      okButtonProps: { danger: true },
      onOk: run,
    });
  };

  const onFile = async (file: File) => {
    const parsed = await readProjectFile(file);
    if (!parsed.ok) return toast(parsed.error);
    confirmReplace('Mở dự án này?', 'Mở dự án', () => toast(describeOpen(parsed.name || file.name, openProject(parsed))));
  };

  return (
    <>
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            { key: 'new', icon: <FileAddOutlined />, label: 'Dự án mới' },
            { key: 'open', icon: <FolderOpenOutlined />, label: 'Mở dự án từ file…' },
            { key: 'save', icon: <SaveOutlined />, label: 'Lưu dự án ra file' },
            { type: 'divider' },
            { key: 'rename', icon: <EditOutlined />, label: 'Đặt tên dự án…' },
          ],
          onClick: ({ key }) => {
            if (key === 'new') {
              confirmReplace('Tạo dự án mới?', 'Xóa và tạo mới', () => {
                newProject();
                toast('Đã tạo dự án mới');
              });
            } else if (key === 'open') fileRef.current?.click();
            else if (key === 'save') saveProjectFile();
            else {
              setDraft(name);
              setRenaming(true);
            }
          },
        }}
      >
        <Tooltip title={name ? `Dự án: ${name}` : 'Dự án (tự lưu nháp trong trình duyệt)'}>
          <Button icon={<FolderOpenOutlined />} aria-label={name ? `Dự án: ${name}` : 'Dự án'}>
            <span className="btn-label project-name">{name || 'Dự án'}</span>
          </Button>
        </Tooltip>
      </Dropdown>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Chọn file dự án"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // cho phép chọn lại cùng file
          if (file) void onFile(file);
        }}
      />

      <Modal
        open={renaming}
        title="Đặt tên dự án"
        okText="Lưu tên"
        cancelText="Hủy"
        onOk={() => {
          setName(draft);
          setRenaming(false);
        }}
        onCancel={() => setRenaming(false)}
      >
        <Input
          autoFocus
          value={draft}
          maxLength={MAX_PROJECT_NAME}
          placeholder="Ví dụ: Căn hộ 2PN - Quận 7"
          aria-label="Tên dự án"
          onChange={(e) => setDraft(e.target.value)}
          onPressEnter={() => {
            setName(draft);
            setRenaming(false);
          }}
        />
      </Modal>
    </>
  );
}
