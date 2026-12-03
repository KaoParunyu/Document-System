import { useCallback, useEffect, useState, type FormEvent } from "react";
import Navbar from "../../components/Navbar";
import api from "../../api/axios";

type IdType = number | string;
interface AdminUser {
  id: IdType;
  username: string;
  full_name?: string | null;
  name?: string | null;
  department_id?: IdType | null;
  department_name?: string | null;
  role?: string | null;
  is_active?: boolean;
}
interface Department {
  id: IdType;
  department_name?: string;
  name?: string;
}
interface Organization {
  id: IdType;
  organization_code?: string | null;
  organization_name: string;
  is_active?: boolean;
}
interface AuditLog {
  id: IdType;
  created_at?: string;
  action?: string;
  action_type?: string;
  username?: string;
  full_name?: string;
  user_name?: string;
  description?: string;
  details?: string;
}
type Tab = "users" | "organizations" | "reset" | "logs";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: unknown } } }).response;
    if (typeof response?.data?.message === "string") return response.data.message;
  }
  return error instanceof Error ? error.message : fallback;
};
const displayName = (user: AdminUser) =>
  user.full_name || user.name || user.username || `ผู้ใช้ ${user.id}`;
const formatDateTime = (value?: string) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
};
const unwrap = <T,>(payload: unknown, keys: string[]): T[] => {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of keys) if (Array.isArray(obj[key])) return obj[key] as T[];
  }
  return [];
};

export default function D1() {
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [logsPage, setLogsPage] = useState(1);
const [logsTotal, setLogsTotal] = useState(0);
const [logsTotalPages, setLogsTotalPages] = useState(0);
const [clearingLogs, setClearingLogs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [organizationSearch, setOrganizationSearch] = useState("");
  const [savingId, setSavingId] = useState<IdType | null>(null);
  const [organizationSaving, setOrganizationSaving] = useState(false);
  const [organizationActionId, setOrganizationActionId] = useState<IdType | null>(null);
  const [organizationFormOpen, setOrganizationFormOpen] = useState(false);
  const [editingOrganizationId, setEditingOrganizationId] = useState<IdType | null>(null);
  const [organizationCode, setOrganizationCode] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationMessage, setOrganizationMessage] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetAnswer, setResetAnswer] = useState("");
  const [resetReason, setResetReason] = useState("");
  const [resetting, setResetting] = useState(false);

  const loadUsers = useCallback(async () => {
    const [userResponse, departmentResponse] = await Promise.all([
      api.get("/users"),
      api.get("/departments"),
    ]);
    setUsers(unwrap<AdminUser>(userResponse.data, ["data", "users"]));
    setDepartments(unwrap<Department>(departmentResponse.data, ["data", "departments"]));
  }, []);

  const loadOrganizations = useCallback(async () => {
    // GET /organizations ส่งกลับเฉพาะหน่วยงานที่ is_active = TRUE
    const response = await api.get("/organizations");
    setOrganizations(unwrap<Organization>(response.data, ["data", "organizations"]));
  }, []);

const loadLogs = useCallback(async (page = 1) => {
  const response = await api.get("/audit-logs", {
    params: {
      page,
      limit: 25,
    },
  });

  const payload = response.data;

  setLogs(unwrap<AuditLog>(payload, ["data", "logs"]));

  setLogsTotal(Number(payload?.pagination?.total ?? 0));
  setLogsTotalPages(Number(payload?.pagination?.totalPages ?? 0));
  setLogsPage(Number(payload?.pagination?.page ?? page));
}, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      if (tab === "users") await loadUsers();
      if (tab === "organizations") await loadOrganizations();
if (tab === "logs") await loadLogs(logsPage);
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบ API"));
    } finally {
      setLoading(false);
    }
  }, [tab, loadUsers, loadOrganizations, loadLogs, logsPage]);

  useEffect(() => { void load(); }, [load]);

  const updateUser = async (user: AdminUser, field: "department_id" | "role", value: string) => {
    try {
      setSavingId(user.id);
      await api.patch(`/users/${user.id}`, {
        [field]: field === "department_id" ? (value || null) : value,
      });
      await loadUsers();
    } catch (err) {
      window.alert(getErrorMessage(err, "แก้ไขผู้ใช้งานไม่สำเร็จ"));
    } finally {
      setSavingId(null);
    }
  };

  const removeUser = async (user: AdminUser) => {
    const current = JSON.parse(localStorage.getItem("user") || "null") as { id?: IdType } | null;
    if (String(current?.id) === String(user.id)) {
      window.alert("ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้");
      return;
    }
    if (!window.confirm(`ยืนยันลบบัญชี ${displayName(user)} หรือไม่?`)) return;
    try {
      setSavingId(user.id);
      await api.delete(`/users/${user.id}`);
      await loadUsers();
      window.alert("ลบผู้ใช้งานสำเร็จ");
    } catch (err) {
      window.alert(getErrorMessage(err, "ลบผู้ใช้งานไม่สำเร็จ"));
    } finally {
      setSavingId(null);
    }
  };

  const openCreateOrganizationForm = () => {
    setEditingOrganizationId(null);
    setOrganizationCode("");
    setOrganizationName("");
    setOrganizationMessage("");
    setOrganizationFormOpen(true);
  };

  const openEditOrganizationForm = (organization: Organization) => {
    setEditingOrganizationId(organization.id);
    setOrganizationCode(organization.organization_code || "");
    setOrganizationName(organization.organization_name || "");
    setOrganizationMessage("");
    setOrganizationFormOpen(true);
  };

  const closeOrganizationForm = () => {
    if (organizationSaving) return;
    setOrganizationFormOpen(false);
    setEditingOrganizationId(null);
    setOrganizationCode("");
    setOrganizationName("");
    setOrganizationMessage("");
  };

  const saveOrganization = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const cleanName = organizationName.trim();
    const cleanCode = organizationCode.trim();

    if (!cleanName) {
      setOrganizationMessage("กรุณากรอกชื่อหน่วยงาน");
      return;
    }

    // Backend PUT กำหนดให้ส่งทั้ง organization_code และ organization_name
    if (editingOrganizationId !== null && !cleanCode) {
      setOrganizationMessage("กรุณากรอกรหัสหน่วยงาน");
      return;
    }

    try {
      setOrganizationSaving(true);
      setOrganizationMessage("");

      if (editingOrganizationId !== null) {
        await api.put(`/organizations/${editingOrganizationId}`, {
          organization_code: cleanCode,
          organization_name: cleanName,
        });
      } else {
        // ตอนเพิ่มใหม่ ไม่กรอกรหัสก็ได้ Backend จะสร้างรหัสให้อัตโนมัติ
        const payload: { organization_name: string; organization_code?: string } = {
          organization_name: cleanName,
        };
        if (cleanCode) payload.organization_code = cleanCode;
        await api.post("/organizations", payload);
      }

      await loadOrganizations();
      setOrganizationFormOpen(false);
      setEditingOrganizationId(null);
      setOrganizationCode("");
      setOrganizationName("");
      setOrganizationMessage("");
      window.alert(editingOrganizationId !== null ? "แก้ไขหน่วยงานสำเร็จ" : "เพิ่มหน่วยงานสำเร็จ");
    } catch (err) {
      setOrganizationMessage(getErrorMessage(err, "บันทึกข้อมูลหน่วยงานไม่สำเร็จ"));
    } finally {
      setOrganizationSaving(false);
    }
  };

  const deactivateOrganization = async (organization: Organization) => {
    const confirmed = window.confirm(
      `ยืนยันปิดใช้งานหน่วยงาน “${organization.organization_name}” หรือไม่?\n\nระบบจะไม่ลบแถวข้อมูลออกจากฐานข้อมูล แต่จะตั้ง is_active = FALSE และหน่วยงานนี้จะไม่แสดงในรายการเลือกใช้งาน`
    );
    if (!confirmed) return;

    try {
      setOrganizationActionId(organization.id);
      await api.delete(`/organizations/${organization.id}`);
      await loadOrganizations();
      window.alert("ปิดใช้งานหน่วยงานสำเร็จ");
    } catch (err) {
      window.alert(getErrorMessage(err, "ปิดใช้งานหน่วยงานไม่สำเร็จ"));
    } finally {
      setOrganizationActionId(null);
    }
  };

  const resetDocuments = async () => {
    if (resetAnswer.trim() !== "ภรัณยู น้อยฤทธิ์") {
      window.alert("คำตอบไม่ถูกต้อง");
      return;
    }
    if (!resetReason.trim()) {
      window.alert("กรุณาระบุเหตุผลในการรีเซ็ต");
      return;
    }
    try {
      setResetting(true);
      await api.post("/admin/reset-documents", {
        answer: resetAnswer.trim(),
        reason: resetReason.trim(),
      });
      setResetOpen(false);
      setResetAnswer("");
      setResetReason("");
      window.alert("รีเซ็ตระบบเอกสารสำเร็จ");
    } catch (err) {
      window.alert(getErrorMessage(err, "รีเซ็ตระบบไม่สำเร็จ"));
    } finally {
      setResetting(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [displayName(user), user.username, user.department_name || "", user.role || ""]
      .some((value) => String(value).toLowerCase().includes(q));
  });

  const filteredOrganizations = organizations.filter((organization) => {
    const q = organizationSearch.trim().toLowerCase();
    if (!q) return true;
    return [organization.organization_name, organization.organization_code || "", organization.id]
      .some((value) => String(value).toLowerCase().includes(q));
  });

  const departmentName = (user: AdminUser) => {
    if (user.department_name) return user.department_name;
    const dept = departments.find((item) => String(item.id) === String(user.department_id));
    return dept?.department_name || dept?.name || "-";
  };

  const tabClass = (value: Tab) =>
    `rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
      tab === value
        ? "bg-emerald-700 text-white shadow-sm"
        : "border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50"
    }`;
const clearAllLogs = async () => {
  const confirmed = window.confirm(
    "ยืนยันล้าง Audit Logs ทั้งหมดหรือไม่?\n\n" +
    "ประวัติทั้งหมด รวมถึงประวัติการล้างครั้งก่อน จะถูกลบถาวร\n" +
    "ไม่สามารถกู้คืนจากระบบได้"
  );

  if (!confirmed) return;

  try {
    setClearingLogs(true);

    const response = await api.delete("/audit-logs");

    setLogs([]);
    setLogsTotal(0);
    setLogsTotalPages(0);
    setLogsPage(1);

    window.alert(
      `${response.data?.message || "ล้างประวัติสำเร็จ"}\n` +
      `ลบทั้งหมด ${Number(response.data?.deletedCount ?? 0).toLocaleString("th-TH")} รายการ`
    );

    await loadLogs(1);
  } catch (err) {
    window.alert(getErrorMessage(err, "ล้างประวัติไม่สำเร็จ"));
  } finally {
    setClearingLogs(false);
  }
};
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-[1450px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-7">
          <p className="mb-1 text-sm font-semibold text-emerald-700">ADMINISTRATOR</p>
          <h1 className="text-2xl font-bold sm:text-3xl">จัดการระบบ</h1>
          <p className="mt-2 text-sm text-slate-500">
            จัดการผู้ใช้งาน หน่วยงาน รีเซ็ตระบบเอกสาร และตรวจสอบประวัติการใช้งาน
          </p>
        </header>

        <nav className="mb-6 flex flex-wrap gap-2">
          <button type="button" className={tabClass("users")} onClick={() => setTab("users")}>จัดการผู้ใช้งาน</button>
          <button type="button" className={tabClass("organizations")} onClick={() => setTab("organizations")}>จัดการหน่วยงาน</button>
          <button type="button" className={tabClass("reset")} onClick={() => setTab("reset")}>รีเซ็ตข้อมูลระบบ</button>
          <button type="button" className={tabClass("logs")} onClick={() => setTab("logs")}>ประวัติการใช้เว็บไซต์</button>
        </nav>

        {error && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <button type="button" onClick={() => void load()} className="font-semibold underline">ลองอีกครั้ง</button>
          </div>
        )}

        {tab === "users" && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold">ผู้ใช้งานทั้งหมด</h2>
                <p className="mt-1 text-xs text-slate-500">เปลี่ยนแผนก เปลี่ยน Role หรือลบบัญชี</p>
              </div>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ค้นหาชื่อหรือ Username..."
                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-600 sm:max-w-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-4">ผู้ใช้งาน</th>
                    <th className="px-5 py-4">แผนก</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">สถานะ</th>
                    <th className="px-5 py-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">กำลังโหลด...</td></tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">ไม่พบผู้ใช้งาน</td></tr>
                  ) : filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold">{displayName(user)}</p>
                        <p className="mt-1 text-xs text-slate-500">{user.username}</p>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          value={user.department_id == null ? "" : String(user.department_id)}
                          disabled={savingId === user.id}
                          onChange={(event) => void updateUser(user, "department_id", event.target.value)}
                          className="max-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">ไม่ระบุแผนก</option>
                          {departments.map((department) => (
                            <option key={department.id} value={String(department.id)}>
                              {department.department_name || department.name || `แผนก ${department.id}`}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-slate-400">{departmentName(user)}</p>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          value={user.role || "user"}
                          disabled={savingId === user.id}
                          onChange={(event) => void updateUser(user, "role", event.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          user.is_active === false ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                        }`}>
                          {user.is_active === false ? "ระงับใช้งาน" : "ใช้งาน"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          type="button"
                          disabled={savingId === user.id}
                          onClick={() => void removeUser(user)}
                          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >ลบผู้ใช้</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              ทั้งหมด {users.length.toLocaleString("th-TH")} บัญชี
            </div>
          </section>
        )}


        {tab === "organizations" && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold">จัดการหน่วยงาน</h2>
                <p className="mt-1 text-xs text-slate-500">
                  เพิ่ม แก้ไข และปิดใช้งานหน่วยงานที่ใช้ในเอกสาร
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={organizationSearch}
                  onChange={(event) => setOrganizationSearch(event.target.value)}
                  placeholder="ค้นหาชื่อหรือรหัสหน่วยงาน..."
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-600 sm:w-72"
                />
                <button
                  type="button"
                  onClick={openCreateOrganizationForm}
                  className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  + เพิ่มหน่วยงาน
                </button>
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={loading}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  รีเฟรช
                </button>
              </div>
            </div>

            {organizationFormOpen && (
              <form onSubmit={(event) => void saveOrganization(event)} className="border-b border-emerald-100 bg-emerald-50/50 p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-800">
                    {editingOrganizationId !== null ? "แก้ไขข้อมูลหน่วยงาน" : "เพิ่มหน่วยงานใหม่"}
                  </h3>
                  <span className="text-xs text-slate-500">ชื่อหน่วยงานไม่เกิน 200 ตัวอักษร / รหัสไม่เกิน 50 ตัวอักษร</span>
                </div>
                {organizationMessage && (
                  <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {organizationMessage}
                  </div>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="d1-organization-code" className="mb-1.5 block text-sm font-semibold text-slate-700">
                      รหัสหน่วยงาน {editingOrganizationId !== null ? "*" : "(ไม่บังคับ)"}
                    </label>
                    <input
                      id="d1-organization-code"
                      value={organizationCode}
                      onChange={(event) => setOrganizationCode(event.target.value)}
                      maxLength={50}
                      required={editingOrganizationId !== null}
                      placeholder={editingOrganizationId !== null ? "กรอกรหัสหน่วยงาน" : "เว้นว่างเพื่อให้ระบบสร้างรหัสอัตโนมัติ"}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="d1-organization-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                      ชื่อหน่วยงาน *
                    </label>
                    <input
                      id="d1-organization-name"
                      value={organizationName}
                      onChange={(event) => setOrganizationName(event.target.value)}
                      maxLength={200}
                      required
                      placeholder="เช่น กองแผนและโครงการ"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={organizationSaving}
                    onClick={closeOrganizationForm}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={organizationSaving || !organizationName.trim() || (editingOrganizationId !== null && !organizationCode.trim())}
                    className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {organizationSaving ? "กำลังบันทึก..." : "บันทึกหน่วยงาน"}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-4">รหัสหน่วยงาน</th>
                    <th className="px-5 py-4">ชื่อหน่วยงาน</th>
                    <th className="px-5 py-4">สถานะ</th>
                    <th className="px-5 py-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">กำลังโหลดหน่วยงาน...</td></tr>
                  ) : filteredOrganizations.length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">ไม่พบหน่วยงาน</td></tr>
                  ) : filteredOrganizations.map((organization) => (
                    <tr key={organization.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-slate-600">
                        {organization.organization_code || "-"}
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                        {organization.organization_name}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          ใช้งาน
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            disabled={organizationActionId === organization.id || organizationSaving}
                            onClick={() => openEditOrganizationForm(organization)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={organizationActionId === organization.id || organizationSaving}
                            onClick={() => void deactivateOrganization(organization)}
                            className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                          >
                            {organizationActionId === organization.id ? "กำลังดำเนินการ..." : "ปิดใช้งาน"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              หน่วยงานที่เปิดใช้งาน {organizations.length.toLocaleString("th-TH")} หน่วยงาน
              <p className="mt-1 text-slate-400">
                การปิดใช้งานเป็น Soft Delete (is_active = FALSE) ไม่ได้ลบข้อมูลหน่วยงานออกจากฐานข้อมูล
              </p>
            </div>
          </section>
        )}

        {tab === "reset" && (
          <section className="max-w-3xl rounded-2xl border border-red-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-xl">⚠️</div>
              <div>
                <h2 className="font-bold">รีเซ็ตระบบเอกสาร</h2>
                <p className="mt-1 text-sm text-slate-500">
                  ลบเอกสารทั้งหมดเพื่อให้ระบบเอกสารกลับไปเหมือนเริ่มใช้งานครั้งแรก
                </p>
              </div>
            </div>
            <div className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
              <p className="font-semibold">ข้อมูลที่จะถูกลบ</p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                <li>เอกสารและรายการส่งเอกสารทั้งหมด</li>
                <li>ไฟล์ PDF ที่เกี่ยวข้องกับเอกสาร</li>
                <li>ประวัติ Audit Log เดิม</li>
                <li>เลขทะเบียนเอกสารจะเริ่มนับใหม่</li>
              </ul>
              <p className="mt-3 font-semibold">บัญชีผู้ใช้ แผนก และการตั้งค่าจะยังคงอยู่</p>
              <p className="mt-1">ข้อมูลระบบทะเบียนคำสั่งจะไม่ถูกลบ</p>
            </div>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700"
            >รีเซ็ตระบบเอกสาร</button>
          </section>
        )}

        {tab === "logs" && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
<div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h2 className="font-bold">Audit Logs</h2>
    <p className="mt-1 text-xs text-slate-500">
      ประวัติการดำเนินการในระบบทั้งหมด
    </p>
    <p className="mt-1 text-xs font-medium text-slate-600">
      ทั้งหมด {logsTotal.toLocaleString("th-TH")} รายการ
    </p>
  </div>

  <div className="flex flex-wrap gap-2">
    <button
      type="button"
      onClick={() => void loadLogs(logsPage)}
      disabled={loading || clearingLogs}
      className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
    >
      รีเฟรช
    </button>

    <button
      type="button"
      onClick={() => void clearAllLogs()}
      disabled={clearingLogs || logsTotal === 0}
      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
    >
      {clearingLogs ? "กำลังล้าง..." : "ล้างประวัติทั้งหมด"}
    </button>
  </div>
</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-4">วันและเวลา</th>
                    <th className="px-5 py-4">ผู้ดำเนินการ</th>
                    <th className="px-5 py-4">กิจกรรม</th>
                    <th className="px-5 py-4">รายละเอียด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">กำลังโหลด...</td></tr>
                  ) : logs.length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">ยังไม่มีประวัติ</td></tr>
                  ) : logs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{formatDateTime(log.created_at)}</td>
                      <td className="px-5 py-4 text-sm">{log.full_name || log.username || log.user_name || "-"}</td>
                      <td className="px-5 py-4 text-sm font-medium">{log.action || log.action_type || "-"}</td>
                      <td className="px-5 py-4 text-sm text-slate-600">{log.description || log.details || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
  <p className="text-xs text-slate-500">
    หน้า {logsPage.toLocaleString("th-TH")} จาก{" "}
    {logsTotalPages.toLocaleString("th-TH")}
    {" · "}
    แสดง {logs.length.toLocaleString("th-TH")} รายการ
    จากทั้งหมด {logsTotal.toLocaleString("th-TH")} รายการ
  </p>

  <div className="flex gap-2">
    <button
      type="button"
      disabled={logsPage <= 1 || loading}
      onClick={() => void loadLogs(logsPage - 1)}
      className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
    >
      ก่อนหน้า
    </button>

    <button
      type="button"
      disabled={logsPage >= logsTotalPages || loading}
      onClick={() => void loadLogs(logsPage + 1)}
      className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
    >
      ถัดไป
    </button>
  </div>
</div>
          </section>
        )}
      </main>

      {resetOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-6 py-5">
              <h2 className="text-lg font-bold text-red-700">ยืนยันรีเซ็ตระบบเอกสาร</h2>
              <p className="mt-1 text-sm text-slate-500">กรุณาตอบคำถามเพื่อยืนยัน</p>
            </div>
            <div className="space-y-4 p-6">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">คำถาม</p>
                <p className="mt-1 font-semibold">ผู้สร้างระบบนี้คือใคร?</p>
              </div>
              <input
                value={resetAnswer}
                onChange={(event) => setResetAnswer(event.target.value)}
                placeholder="กรอกชื่อและนามสกุล"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
              />
              <div>
                <label className="mb-2 block text-sm font-medium">เหตุผลในการรีเซ็ต</label>
                <textarea value={resetReason} onChange={(event) => setResetReason(event.target.value)}
                  rows={2} placeholder="ระบุเหตุผล..." className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600" />
              </div>
              <p className="text-xs text-red-600">ข้อมูลเอกสารและไฟล์ที่เกี่ยวข้องจะถูกลบถาวร</p>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-5">
              <button type="button" disabled={resetting} onClick={() => {
                setResetOpen(false); setResetAnswer(""); setResetReason("");
              }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-600">ยกเลิก</button>
              <button type="button" disabled={resetting || !resetAnswer.trim() || !resetReason.trim()}
                onClick={() => void resetDocuments()}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {resetting ? "กำลังรีเซ็ต..." : "ยืนยันรีเซ็ต"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
