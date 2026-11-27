import { useEffect, useState } from 'react';
import { InputNumber, Typography } from 'antd';
import { useUi } from './store';
import { useControlSize } from './useMedia';

interface Props {
  label: string;
  value: number; // theo đơn vị hiển thị
  unit: string;
  decimals?: number;
  min: number;
  max: number;
  hint?: string;
  /** Trả về false nếu thay đổi bị từ chối: ô nhập sẽ quay về giá trị cũ. */
  onCommit: (v: number) => unknown;
}

export function NumField({ label, value, unit, decimals = 0, min, max, hint, onCommit }: Props) {
  const sz = useControlSize();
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
    if (clamped !== value && onCommit(clamped) === false) setDraft(value);
  };

  return (
    <div className="field">
      <div className="field-row">
        <span className="lbl">{label}</span>
        <InputNumber
          size={sz}
          aria-label={label}
          style={{ flex: 1 }}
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
