import { RequireAdmin } from "@/components/admin/RequireAdmin";
import { AdminLayout } from "@/components/admin/AdminLayout";

/** Khung khu cô giáo: kiểm tra quyền rồi mới hiện các trang con. */
export default function AdminArea() {
  return <RequireAdmin><AdminLayout /></RequireAdmin>;
}
