// Existing snapshots remain readable at /api/shares/[id]. New snapshots are retired.
export async function POST() {
  return Response.json({ error: "Tính năng tạo link HR đã ngừng. Hãy dùng địa chỉ website để xem hồ sơ mới nhất." },
    { status: 410, headers: { "Cache-Control": "no-store" } });
}
