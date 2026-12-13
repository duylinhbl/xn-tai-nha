// Tiện ích dùng chung cho các bài kiểm thử (không cần cài thư viện nào)
let loi = 0, dat = 0;
export const kiem = (dk, ten) => { if (dk) { dat++; console.log('  ✓ ' + ten); } else { loi++; console.log('  ✗ ' + ten); } };
export const ket = ten => { console.log((loi ? '✗ ' : '✓ ') + ten + ': ' + dat + ' đạt, ' + loi + ' lỗi'); process.exit(loi ? 1 : 0); };
export async function nem(f) { try { await f(); return null; } catch (e) { return e.message; } }
