// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateField } from './DateField';
import { displayDate, overdue, validDate } from '../shared/dates';
import { date, due, status, title, validate } from '../modules/records/domain';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DateField', () => {
  it('shows a Vietnamese date and keeps legacy appointments date-only unless time is enabled', () => {
    const change = vi.fn();
    const { rerender } = render(<DateField value="2026-12-27" withTime onChange={change} />);
    expect(screen.getByDisplayValue('27/12/2026')).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(change).toHaveBeenCalledWith('2026-12-27T08:00');
    rerender(<DateField value="2026-12-27T14:35" withTime onChange={change} />);
    expect(screen.getByDisplayValue('27/12/2026 14:35')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(change).toHaveBeenLastCalledWith('2026-12-27');
  });

  it('splits the date and time on narrow screens', () => {
    const media = window.matchMedia('');
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      ...media,
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    render(<DateField value="2026-12-27T14:35" withTime />);
    expect(screen.getByDisplayValue('27/12/2026')).toBeTruthy();
    expect(screen.getByDisplayValue('14:35')).toBeTruthy();
  });

  it('allows time only for appointments and rejects invalid calendar values', () => {
    const row = {
      kind: 'repair',
      id: 'r',
      [title]: 'Kiểm tra',
      [status]: 'Đang làm',
      'Thiết bị': 'm',
      [date]: '2026-12-27',
      [due]: '2026-12-27T14:35',
    };
    const db = [{ kind: 'machine', id: 'm' }];
    expect(() => validate(db, row)).not.toThrow();
    expect(() => validate(db, { ...row, [date]: row[due] })).toThrow();
    expect(validDate('2026-02-29')).toBe(false);
    expect(validDate('2028-02-29T24:00', true)).toBe(false);
    expect(displayDate(row[due])).toBe('27/12/2026 14:35');
  });

  it('uses Vietnam time for timed deadlines and end of day for date-only deadlines', () => {
    const now = Date.parse('2026-12-27T07:00:00Z');
    expect(overdue('2026-12-27T13:59', now)).toBe(true);
    expect(overdue('2026-12-27T14:01', now)).toBe(false);
    expect(overdue('2026-12-27', now)).toBe(false);
    expect(overdue('2026-12-27', Date.parse('2026-12-27T17:00:00Z'))).toBe(true);
  });
});
