import { useUiStyles } from '../../../styles/antd';
import { useEffect, useState } from 'react';
import { InputNumber, Typography } from 'antd';
import { useUi } from '../ui/store';
import { useControlSize } from '../../../shared/useMedia';

interface Common {
  value: number; // theo đơn vị hiển thị
  unit: string;
  decimals?: number;
  min: number;
  max: number;
  /** Trả về false nếu thay đổi bị từ chối: ô nhập sẽ quay về giá trị cũ. */
  onCommit: (v: number) => unknown;
}

/** Nhập số: gõ tự do, chốt khi rời ô hoặc Enter; ngoài dải thì kẹp lại kèm thông báo. */
function useNumberDraft({ value, unit, decimals = 0, min, max, onCommit }: Common) {
  const [draft, setDraft] = useState<number | null>(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    if (draft === null || !Number.isFinite(draft)) return setDraft(value);
    const f = 10 ** decimals;
    const rounded = Math.round(draft * f) / f;
    const clamped = Math.min(max, Math.max(min, rounded));
    if (clamped !== rounded) {
      useUi.getState().showToast(`Cho phép từ ${min.toFixed(decimals)} đến ${max.toFixed(decimals)} ${unit}`);
    }
    setDraft(clamped);
    // so với giá trị hiện tại ở cùng độ chính xác hiển thị, để chỉ rời ô (không sửa gì) thì không tạo thay đổi
    if (clamped !== Math.round(value * f) / f && onCommit(clamped) === false) setDraft(value);
  };
  return { draft, setDraft, commit, decimals };
}

interface Props extends Common {
  label: string;
  hint?: string;
}

export function NumField(props: Props) {
  const { styles: uiStyles } = useUiStyles();
  const { label, hint, unit } = props;
  const sz = useControlSize();
  const { draft, setDraft, commit, decimals } = useNumberDraft(props);
  return (
    <div className="field">
      <div className="field-row">
        <span className="lbl">{label}</span>
        <InputNumber
          size={sz}
          aria-label={label}
          className={uiStyles.grow}
          controls={false}
          value={draft}
          precision={decimals}
          suffix={unit}
          onChange={setDraft}
          onBlur={commit}
          onPressEnter={commit}
        />
      </div>
      {hint && (
        <Typography.Text type="secondary" className="hint">
          {hint}
        </Typography.Text>
      )}
    </div>
  );
}

/** Ô nhập gọn (nhãn ngắn nằm trong ô) để xếp nhiều ô trên một hàng. */
export function MiniNumField(props: Common & { prefix: string; ariaLabel: string }) {
  const { styles: uiStyles } = useUiStyles();
  const sz = useControlSize();
  const { draft, setDraft, commit, decimals } = useNumberDraft(props);
  return (
    <InputNumber
      size={sz}
      aria-label={props.ariaLabel}
      className={uiStyles.numberInput}
      controls={false}
      value={draft}
      precision={decimals}
      prefix={props.prefix}
      onChange={setDraft}
      onBlur={commit}
      onPressEnter={commit}
    />
  );
}
