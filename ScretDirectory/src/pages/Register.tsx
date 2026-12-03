
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";

interface Department {
  id: number;
  department_name: string;
  department_code?: string;
}

const Register = () => {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const response = await api.get("/departments");
        const result = response.data;

        const list = Array.isArray(result)
          ? result
          : Array.isArray(result.data)
            ? result.data
            : [];

        setDepartments(list);
      } catch (err) {
        console.error("โหลดแผนกไม่สำเร็จ", err);
        setError("โหลดรายชื่อแผนกไม่สำเร็จ กรุณาตรวจสอบ Backend");
      } finally {
        setLoadingDepartments(false);
      }
    };

    void loadDepartments();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!username.trim() || !fullName.trim()) {
      setError("กรุณากรอก Username และชื่อ-นามสกุล");
      return;
    }

    if (!departmentId) {
      setError("กรุณาเลือกแผนก");
      return;
    }

    if (password.length < 8) {
      setError("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }

    if (password !== confirmPassword) {
      setError("รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/users", {
        username: username.trim(),
        full_name: fullName.trim(),
        department_id: Number(departmentId),
        password,
        role: "user",
      });

      setSuccess(response.data?.message ?? "สมัครสมาชิกสำเร็จ");

      setUsername("");
      setFullName("");
      setDepartmentId("");
      setPassword("");
      setConfirmPassword("");

      window.setTimeout(() => {
        navigate("/");
      }, 1000);
    } catch (err: unknown) {
      console.error("สมัครสมาชิกไม่สำเร็จ", err);

      const requestError = err as {
        response?: {
          data?: {
            message?: string;
          };
        };
      };

      setError(
        requestError.response?.data?.message ??
          "สมัครสมาชิกไม่สำเร็จ กรุณาตรวจสอบข้อมูล"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100";

  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-700";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7fb] px-4 py-10">

      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-blue-200/40 blur-3xl" />

      <main className="relative z-10 w-full max-w-xl">

        {/* Logo and heading */}
        <div className="mb-7 text-center">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-900 text-white shadow-lg shadow-indigo-900/20">

            <svg
              className="h-9 w-9"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 3.75h7l5 5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14 4v5h5M8 13h8M8 17h8"
              />
            </svg>

          </div>

          <p className="mb-2 text-xs font-bold tracking-[0.2em] text-indigo-700">
            DOCUMENT MANAGEMENT SYSTEM
          </p>

          <h1 className="text-3xl font-extrabold text-slate-800">
            สมัครสมาชิก
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            สร้างบัญชีเพื่อเข้าใช้งานระบบรับ-ส่งเอกสาร
          </p>

        </div>

        {/* Register card */}
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5"
        >

          {/* Card header */}
          <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50 to-indigo-50 px-7 py-5 sm:px-9">

            <div className="flex items-center gap-3">

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl text-indigo-700 shadow-sm">
                👤
              </div>

              <div>
                <h2 className="font-bold text-slate-800">
                  ข้อมูลผู้ใช้งาน
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  กรุณากรอกข้อมูลให้ครบถ้วน
                </p>
              </div>

            </div>

          </div>

          <div className="space-y-5 p-7 sm:p-9">

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <span className="text-lg">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {/* Success */}
            {success && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
              >
                <span className="text-lg">✓</span>
                <span>{success}</span>
              </div>
            )}

            {/* Username */}
            <div>
              <label htmlFor="username" className={labelClass}>
                Username
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  @
                </span>

                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="กำหนดชื่อผู้ใช้งาน"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className={`${inputClass} pl-10`}
                  required
                />
              </div>
            </div>

            {/* Full name */}
            <div>
              <label htmlFor="fullName" className={labelClass}>
                ชื่อ-นามสกุล
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                  </svg>
                </span>

                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="กรอกชื่อและนามสกุล"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={`${inputClass} pl-11`}
                  required
                />
              </div>
            </div>

            {/* Department */}
            <div>
              <label htmlFor="department" className={labelClass}>
                แผนก
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="department"
                value={departmentId}
                onChange={(event) => setDepartmentId(event.target.value)}
                className={`${inputClass} cursor-pointer`}
                required
                disabled={loadingDepartments}
              >
                <option value="">
                  {loadingDepartments
                    ? "กำลังโหลดรายชื่อแผนก..."
                    : "เลือกแผนก"}
                </option>

                {departments.map((department) => (
                  <option
                    key={department.id}
                    value={department.id}
                  >
                    {department.department_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-slate-100" />
              <span className="text-xs font-semibold text-slate-400">
                ตั้งค่ารหัสผ่าน
              </span>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className={labelClass}>
                Password
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <rect x="4" y="10" width="16" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  </svg>
                </span>

                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`${inputClass} pl-11`}
                  minLength={8}
                  required
                />
              </div>

              <p className="mt-2 text-xs text-slate-400">
                รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร
              </p>
            </div>

            {/* Confirm password */}
            <div>
              <label htmlFor="confirmPassword" className={labelClass}>
                ยืนยัน Password
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <rect x="4" y="10" width="16" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    <path d="m9 15 2 2 4-4" />
                  </svg>
                </span>

                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                  className={`${inputClass} pl-11`}
                  minLength={8}
                  required
                />
              </div>

              {confirmPassword && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    password === confirmPassword
                      ? "text-emerald-600"
                      : "text-red-500"
                  }`}
                >
                  {password === confirmPassword
                    ? "✓ รหัสผ่านตรงกัน"
                    : "รหัสผ่านยังไม่ตรงกัน"}
                </p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading || loadingDepartments}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-800 px-5 py-3.5 font-bold text-white shadow-lg shadow-indigo-700/20 transition duration-200 hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-900 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  กำลังสมัครสมาชิก...
                </>
              ) : (
                <>
                  สร้างบัญชีผู้ใช้งาน
                  <span>→</span>
                </>
              )}
            </button>

            {/* Login link */}
            <div className="border-t border-slate-100 pt-5 text-center">

              <p className="text-sm text-slate-500">
                มีบัญชีผู้ใช้งานแล้ว?
                <Link
                  to="/"
                  className="ml-1 font-bold text-indigo-700 transition hover:text-indigo-900 hover:underline"
                >
                  เข้าสู่ระบบ
                </Link>
              </p>

            </div>

          </div>
        </form>

        {/* Footer */}
        <footer className="mt-7 text-center">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <span>🛡️</span>
            <span>ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์</span>
          </div>

          <p className="mt-2 text-[10px] tracking-widest text-slate-300">
            DOCUMENT MANAGEMENT SYSTEM
          </p>
        </footer>

      </main>
    </div>
  );
};

export default Register;