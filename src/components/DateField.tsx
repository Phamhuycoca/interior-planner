import { Checkbox, DatePicker, Flex, TimePicker } from 'antd';
import { useState } from 'react';
import type { DatePickerProps } from 'antd';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import { useMedia } from '../shared/useMedia';
import { useUiStyles } from '../styles/antd';

type Props = Omit<
  DatePickerProps,
  'value' | 'onChange' | 'format' | 'showTime' | 'defaultValue' | 'multiple'
> & {
  value?: string;
  onChange?: (value: string) => void;
  withTime?: boolean;
};

export function DateField({ value, onChange, withTime = false, ...props }: Props) {
  const { styles } = useUiStyles();
  const mobile = useMedia('(max-width: 560px)');
  const [timePreference, setIncludeTime] = useState(true);
  const includeTime = value ? value.includes('T') : timePreference;
  const showTime = withTime && !mobile && includeTime;
  const selected = value ? dayjs(value).locale('vi') : null;
  const picker = (
    <DatePicker
      className={styles.fullWidth}
      placeholder={showTime ? 'Chọn ngày giờ' : 'Chọn ngày'}
      {...props}
      multiple={false}
      value={selected}
      inputReadOnly={mobile}
      format={showTime ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY'}
      showTime={showTime ? { format: 'HH:mm' } : false}
      onChange={(next) => {
        if (!next) return onChange?.('');
        const suffix = withTime && mobile ? value?.slice(10) || '' : '';
        onChange?.(next.format(showTime ? 'YYYY-MM-DDTHH:mm' : 'YYYY-MM-DD') + suffix);
      }}
    />
  );
  if (!withTime) return picker;
  if (!mobile)
    return (
      <Flex vertical gap={4}>
        {picker}
        <Checkbox
          disabled={props.disabled}
          checked={includeTime}
          onChange={(e) => {
            const checked = e.target.checked;
            setIncludeTime(checked);
            if (value) onChange?.(value.slice(0, 10) + (checked ? 'T08:00' : ''));
          }}
        >
          Kèm giờ
        </Checkbox>
      </Flex>
    );
  return (
    <Flex gap={8}>
      {picker}
      <TimePicker
        aria-label="Giờ hẹn"
        placeholder="Giờ hẹn"
        inputReadOnly
        format="HH:mm"
        disabled={!selected || props.disabled}
        value={value?.includes('T') ? selected : null}
        onChange={(time) => {
          setIncludeTime(!!time);
          if (value) onChange?.(value.slice(0, 10) + (time ? time.format('THH:mm') : ''));
        }}
      />
    </Flex>
  );
}
