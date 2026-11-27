const PALETTE: Record<string, string> = {
  'Phòng khách': '#d6b48a',
  'Phòng ngủ': '#b8a9d9',
  'Bếp': '#9fc5b8',
};
export const colorFor = (category?: string) => (category && PALETTE[category]) || '#cbd5e1';
