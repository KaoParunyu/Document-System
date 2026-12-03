import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import {
  extractDepartments,
  getPagePath,
  getUserDepartmentPage,
  isAdminUser,
  type AuthUser,
  type DepartmentRecord,
} from "../utils/departmentRouting";

interface LoginResponse {
  message?: string;
  user: AuthUser;
  token?: string;
}

const Login = () => {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("กรุณากรอก Username และ Password");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post<LoginResponse>("/users/login", {
        username: username.trim(),
        password,
      });

      const { user, token } = response.data;

      if (!user?.id || !user?.full_name) {
        throw new Error("Backend ไม่ได้ส่งข้อมูลผู้ใช้กลับมาอย่างถูกต้อง");
      }

      // เก็บ Token ก่อนเรียก API อื่น เพื่อให้ Axios interceptor ใช้งานได้
      if (token) {
        localStorage.setItem("token", token);
      } else {
        localStorage.removeItem("token");
      }

      // Admin เข้า Home (ธุรการ) ก่อน และได้รับสิทธิ์เข้า /d1 ผ่าน Route Guard
      if (isAdminUser(user)) {
        localStorage.setItem("user", JSON.stringify(user));
        navigate("/home", { replace: true });
        return;
      }

      // ใช้ department_id ที่ยืนยันแล้วก่อน
      // ปัจจุบัน department_id = 5 คือกองแผนและโครงการ (D2)
      let resolvedUser: AuthUser = { ...user };
      let departmentPage = getUserDepartmentPage(resolvedUser);

      // ถ้ายังจับคู่จาก ID/ชื่อที่มากับ Login ไม่ได้ ค่อยค้นชื่อจาก /departments
      if (!departmentPage) {
        if (user.department_id === null || user.department_id === undefined) {
          throw new Error("บัญชีนี้ยังไม่ได้กำหนดแผนก กรุณาติดต่อผู้ดูแลระบบ");
        }

        const departmentResponse = await api.get("/departments");
        const departments: DepartmentRecord[] = extractDepartments(
          departmentResponse.data
        );

        const ownDepartment = departments.find(
          (department) => String(department.id) === String(user.department_id)
        );

        if (!ownDepartment?.department_name) {
          throw new Error(
            `ไม่พบข้อมูลแผนก ID ${user.department_id} กรุณาตรวจสอบตาราง departments`
          );
        }

        resolvedUser = {
          ...user,
          department_name: ownDepartment.department_name,
        };
        departmentPage = getUserDepartmentPage(resolvedUser);
      }

      if (!departmentPage) {
        throw new Error(
          resolvedUser.department_name
            ? `ยังไม่ได้กำหนดหน้าใช้งานสำหรับแผนก "${resolvedUser.department_name}"`
            : "ไม่สามารถระบุหน้าแผนกของบัญชีนี้ได้ กรุณาติดต่อผู้ดูแลระบบ"
        );
      }

      localStorage.setItem("user", JSON.stringify(resolvedUser));
      navigate(getPagePath(departmentPage), { replace: true });
    } catch (err: unknown) {
      console.error("เข้าสู่ระบบไม่สำเร็จ", err);
      localStorage.removeItem("user");
      localStorage.removeItem("token");

      const requestError = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };

      setError(
        requestError.response?.data?.message ??
          requestError.message ??
          "เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบ Username และ Password"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7fb] px-4 py-10">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blue-100/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-indigo-100/60 blur-3xl" />

      <main className="relative z-10 w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-[#142d4e] to-[#1e4978] text-white shadow-xl shadow-blue-900/20">
            <svg className="h-11 w-11" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 3.75h7l5 5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14 4v5h5M8 13h8M8 17h8" />
            </svg>
          </div>
          <p className="mt-5 text-xs font-bold tracking-[0.25em] text-[#194675]">
            DOCUMENT MANAGEMENT SYSTEM
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-800 sm:text-3xl">
            ระบบรับ-ส่งเอกสาร จร.ทร.
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60"
        >
          <div className="bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978] px-7 py-6 text-white sm:px-9">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-xl">🔐</div>
              <div>
                <h2 className="text-xl font-bold">เข้าสู่ระบบ</h2>
                <p className="mt-1 text-xs text-blue-100">กรุณากรอกข้อมูลเพื่อเข้าใช้งานระบบ</p>
              </div>
            </div>
          </div>

          <div className="space-y-5 px-7 py-8 sm:px-9">
            {error && (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <span className="text-lg">⚠️</span>
                <p>{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="username" className="mb-2 block text-sm font-bold text-slate-700">
                ชื่อผู้ใช้งาน (Username)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">👤</span>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="กรอกชื่อผู้ใช้งาน"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-bold text-slate-700">
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔒</span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="กรอกรหัสผ่าน"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-14 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 transition hover:text-blue-700"
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                >
                  {showPassword ? "ซ่อน" : "แสดง"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#194675] to-[#245b91] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition duration-200 hover:-translate-y-0.5 hover:from-[#142d4e] hover:to-[#194675] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  กำลังตรวจสอบข้อมูล...
                </>
              ) : (
                <>
                  เข้าสู่ระบบ <span className="text-lg">→</span>
                </>
              )}
            </button>

            <div className="border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-500">ยังไม่มีบัญชีผู้ใช้งาน?</p>
              <Link to="/register" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-[#194675] transition hover:text-blue-700 hover:underline">
                สมัครสมาชิก <span>→</span>
              </Link>
            </div>
          </div>
        </form>

        <footer className="mt-7 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold tracking-wider text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            DOCUMENT MANAGEMENT SYSTEM
          </div>
          <p className="mt-2 text-xs text-slate-400">ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์</p>
        </footer>
      </main>
    </div>
  );
};

export default Login;
