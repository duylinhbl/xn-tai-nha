// Bộ biểu tượng nét (SVG) dùng chung. Chỉ giao_dien.js import tệp này.
const P = {
  lich: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cong: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  chuong: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  nguoi: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  viec: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4v-1h6v1M8 11l2 2 4-4M8 17h8"/>',
  dt: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  tien: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4M18 10v4"/>',
  bieu: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  banh: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  thoat: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  lui: '<path d="M15 18l-6-6 6-6"/>',
  xong: '<path d="M5 12l5 5 9-10"/>',
  ong: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/>',
  khoa: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};
export const hinh = (ten, lop = '') => `<svg class="hinh ${lop}" viewBox="0 0 24 24" aria-hidden="true">${P[ten] || ''}</svg>`;
