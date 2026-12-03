
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../api/axios";
import { isAdminUser, readStoredUser } from "../utils/departmentRouting";

interface DocumentItem {
  id: number | string;
  title?: string;
  registration_number?: number;
  registration_year?: number;
  urgency?: string;
}

interface ApiResponse {
  data?: DocumentItem[] | {
    data?: DocumentItem[];
  };
}

export default function Home() {
  const [documentCount, setDocumentCount] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    // แสดงเมนูจัดการระบบเฉพาะ Admin เท่านั้น
    setIsAdmin(isAdminUser(readStoredUser()));

    const fetchDocuments = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get<DocumentItem[] | ApiResponse>(
          "/documents"
        );

        const responseData = response.data;

        let documents: DocumentItem[] = [];

        if (Array.isArray(responseData)) {
          documents = responseData;
        } else if (Array.isArray(responseData.data)) {
          documents = responseData.data;
        } else if (
          responseData.data &&
          !Array.isArray(responseData.data) &&
          Array.isArray(responseData.data.data)
        ) {
          documents = responseData.data.data;
        } else {
          throw new Error("รูปแบบข้อมูลเอกสารจาก API ไม่ถูกต้อง");
        }

        if (active) {
          setDocumentCount(documents.length);
        }
      } catch (err) {
        console.error("โหลดข้อมูลเอกสารไม่สำเร็จ:", err);

        if (active) {
          setError("ไม่สามารถโหลดข้อมูลเอกสารได้");
          setDocumentCount(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchDocuments();

    return () => {
      active = false;
    };
  }, []);

  const connectionStatus = loading
    ? "กำลังตรวจสอบ"
    : error
      ? "เชื่อมต่อไม่สำเร็จ"
      : "เชื่อมต่อสำเร็จ";

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar />

      <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-6 lg:px-8">

        {/* BREADCRUMB */}
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-400">
          <span className="font-semibold text-[#194675]">
            หน้าหลัก
          </span>
          <span>/</span>
          <span>ระบบบริหารจัดการเอกสาร</span>
        </div>

        {/* WELCOME */}
        <section className="relative mb-7 overflow-hidden rounded-2xl bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978] px-6 py-8 text-white shadow-lg sm:px-9 sm:py-10">

          <div className="relative z-10 max-w-3xl">

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-[0.2em] text-blue-200">
                DOCUMENT MANAGEMENT SYSTEM
              </span>

              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold tracking-wider text-blue-100">
                OFFICIAL SYSTEM
              </span>
            </div>

            <h1 className="text-2xl font-extrabold leading-tight sm:text-4xl">
              ระบบรับ-ส่งเอกสาร จร.ทร.
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
              ยินดีต้อนรับเข้าสู่ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
              สำหรับลงรับ ตรวจสอบ ค้นหา และติดตามเอกสาร
              ภายในหน่วยงานอย่างเป็นระบบ
            </p>

            <div className="mt-6 flex flex-wrap gap-3">

              <Link
                to="/indepartment"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#194675] shadow-md transition hover:-translate-y-0.5 hover:bg-blue-50"
              >
                <span>🔒</span>
                เอกสารลับ
                <span>→</span>
              </Link>

              <Link
                to="/topsecret"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <span>🔐</span>
                เอกสารลับมาก
                <span>→</span>
              </Link>

              <Link
                to="/alldocuments"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <span>📁</span>
                เอกสารทั้งหมด
                <span>→</span>
              </Link>

              {isAdmin && (
                <Link
                  to="/d1"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/50 bg-emerald-500/20 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-500/35"
                >
                  <span>⚙️</span>
                  จัดการระบบ
                  <span>→</span>
                </Link>
              )}

            </div>
          </div>

          {/* DECORATION */}
          <div className="pointer-events-none absolute -right-12 -top-16 hidden h-80 w-80 items-center justify-center rounded-full border border-white/10 bg-white/5 sm:flex">
            <div className="flex h-56 w-56 items-center justify-center rounded-full border border-white/10 bg-white/5">
              <svg
                className="h-28 w-28 text-white/60"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M7 3.75h7l5 5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M14 4v5h5M8 13h8M8 17h8"
                />
              </svg>
            </div>
          </div>

          <div className="pointer-events-none absolute -bottom-20 right-40 h-48 w-48 rounded-full bg-blue-400/10 blur-2xl" />

        </section>

        {/* SYSTEM OVERVIEW */}
        <section className="mb-8">

          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-[#194675]" />
              <span className="text-xs font-bold tracking-widest text-[#194675]">
                SYSTEM OVERVIEW
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-slate-800">
              ภาพรวมระบบ
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              สรุปจำนวนเอกสารและสถานะการเชื่อมต่อระบบ
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            {/* DOCUMENT COUNT */}
            <div className="group relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">

              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-blue-50" />

              <div className="relative flex items-center justify-between">

                <div>
                  <p className="text-sm font-semibold text-slate-500">
                    จำนวนเอกสารทั้งหมด
                  </p>

                  <div className="mt-3 flex items-baseline gap-2">
                    <h3 className="text-4xl font-extrabold text-[#194675]">
                      {loading
                        ? "..."
                        : documentCount === null
                          ? "—"
                          : documentCount.toLocaleString("th-TH")}
                    </h3>

                    <span className="text-sm text-slate-400">
                      รายการ
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-400">
                    จำนวนเอกสารทั้งหมดจากฐานข้อมูล
                  </p>
                </div>

                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl shadow-inner">
                  📁
                </div>

              </div>

              <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-blue-50">
                <div className="h-full w-full rounded-full bg-[#194675]" />
              </div>

            </div>

            {/* CONNECTION STATUS */}
            <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">

              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-slate-50" />

              <div className="relative flex items-center justify-between">

                <div>
                  <p className="text-sm font-semibold text-slate-500">
                    สถานะการเชื่อมต่อข้อมูล
                  </p>

                  <div className="mt-4 flex items-center gap-3">

                    <span
                      className={`h-3 w-3 rounded-full ${
                        loading
                          ? "animate-pulse bg-amber-400"
                          : error
                            ? "bg-red-500"
                            : "bg-emerald-500"
                      }`}
                    />

                    <h3
                      className={`text-xl font-extrabold ${
                        loading
                          ? "text-amber-600"
                          : error
                            ? "text-red-600"
                            : "text-emerald-600"
                      }`}
                    >
                      {connectionStatus}
                    </h3>

                  </div>

                  <p className="mt-3 text-xs text-slate-400">
                    {error || "ตรวจสอบสถานะการเชื่อมต่อ Backend"}
                  </p>
                </div>

                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl text-3xl shadow-inner ${
                    loading
                      ? "bg-amber-50"
                      : error
                        ? "bg-red-50"
                        : "bg-emerald-50"
                  }`}
                >
                  {loading ? "⏳" : error ? "⚠️" : "✓"}
                </div>

              </div>

              <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full w-full rounded-full ${
                    loading
                      ? "bg-amber-400"
                      : error
                        ? "bg-red-500"
                        : "bg-emerald-500"
                  }`}
                />
              </div>

            </div>

          </div>
        </section>

        {/* DOCUMENT MENUS */}
        <section>

          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-[#194675]" />
              <span className="text-xs font-bold tracking-widest text-[#194675]">
                DOCUMENT MANAGEMENT
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-slate-800">
              เมนูจัดการเอกสาร
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              เลือกประเภทเอกสารที่ต้องการตรวจสอบหรือจัดการ
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">

            {/* SECRET */}
            <Link
              to="/indepartment"
              className="group relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg"
            >

              <div className="flex items-start justify-between">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700 transition group-hover:bg-blue-700 group-hover:text-white">
                  🔒
                </div>

                <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold tracking-wide text-blue-700">
                  SECRET
                </span>

              </div>

              <h3 className="mt-5 text-xl font-extrabold text-slate-800 transition group-hover:text-blue-800">
                เอกสารลับ
              </h3>

              <p className="mt-3 min-h-14 text-sm leading-7 text-slate-500">
                ตรวจสอบ ค้นหา ลงรับ และติดตามรายการเอกสารลับ
                ตามสิทธิ์การเข้าถึงที่ระบบกำหนด
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">

                <span className="text-sm font-bold text-blue-700">
                  เข้าสู่ระบบจัดการเอกสาร
                </span>

                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700 transition group-hover:translate-x-1 group-hover:bg-blue-700 group-hover:text-white">
                  →
                </span>

              </div>

              <div className="absolute bottom-0 left-0 h-1 w-0 bg-blue-700 transition-all duration-300 group-hover:w-full" />

            </Link>

            {/* TOP SECRET */}
            <Link
              to="/topsecret"
              className="group relative overflow-hidden rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg"
            >

              <div className="flex items-start justify-between">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-700 transition group-hover:bg-indigo-700 group-hover:text-white">
                  🔐
                </div>

                <span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold tracking-wide text-indigo-700">
                  TOP SECRET
                </span>

              </div>

              <h3 className="mt-5 text-xl font-extrabold text-slate-800 transition group-hover:text-indigo-800">
                เอกสารลับมาก
              </h3>

              <p className="mt-3 min-h-14 text-sm leading-7 text-slate-500">
                ตรวจสอบและจัดการเอกสารลับมาก
                ตามระดับชั้นความลับและสิทธิ์ของผู้ใช้งาน
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">

                <span className="text-sm font-bold text-indigo-700">
                  เข้าสู่ระบบจัดการเอกสาร
                </span>

                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-lg text-indigo-700 transition group-hover:translate-x-1 group-hover:bg-indigo-700 group-hover:text-white">
                  →
                </span>

              </div>

              <div className="absolute bottom-0 left-0 h-1 w-0 bg-indigo-700 transition-all duration-300 group-hover:w-full" />

            </Link>

            {/* ALL DOCUMENTS */}
            <Link
              to="/alldocuments"
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-slate-400 hover:shadow-lg"
            >

              <div className="flex items-start justify-between">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-[#194675] transition group-hover:bg-[#194675] group-hover:text-white">
                  📁
                </div>

                <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold tracking-wide text-slate-600">
                  ALL DOCUMENTS
                </span>

              </div>

              <h3 className="mt-5 text-xl font-extrabold text-slate-800 transition group-hover:text-[#194675]">
                เอกสารทั้งหมด
              </h3>

              <p className="mt-3 min-h-14 text-sm leading-7 text-slate-500">
                ตรวจสอบเอกสารทั้งหมดในระบบ
                ค้นหา ดูรายละเอียด แก้ไข และจัดการข้อมูลเอกสาร
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">

                <span className="text-sm font-bold text-[#194675]">
                  เข้าสู่ระบบจัดการเอกสาร
                </span>

                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-lg text-[#194675] transition group-hover:translate-x-1 group-hover:bg-[#194675] group-hover:text-white">
                  →
                </span>

              </div>

              <div className="absolute bottom-0 left-0 h-1 w-0 bg-[#194675] transition-all duration-300 group-hover:w-full" />

            </Link>

          </div>
        </section>

        {/* ========================================
            COMMAND REGISTRY
            ระบบทะเบียนคำสั่งแยกจากระบบเอกสาร
        ======================================== */}

        <section className="mb-8 mt-8">
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-emerald-600" />
              <span className="text-xs font-bold tracking-widest text-emerald-600">
                COMMAND REGISTRY
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-slate-800">
              ระบบทะเบียนคำสั่ง
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              ระบบบันทึก ค้นหา และจัดการทะเบียนคำสั่งของหน่วยงาน
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {/* COMMAND REGISTRY */}
            <Link
              to="/command-registry"
              className="group relative overflow-hidden rounded-2xl border border-emerald-600/15 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-emerald-600/40 hover:shadow-lg"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-2xl text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white">
                  📋
                </div>

                <span className="rounded-full border border-emerald-600/15 bg-emerald-600/5 px-3 py-1.5 text-xs font-bold tracking-wide text-emerald-600">
                  COMMANDS
                </span>
              </div>

              <h3 className="mt-5 text-xl font-extrabold text-slate-800 transition group-hover:text-emerald-600">
                ทะเบียนคำสั่ง
              </h3>

              <p className="mt-3 min-h-14 text-sm leading-7 text-slate-500">
                เพิ่มและแก้ไขรายการทะเบียนคำสั่ง
                ค้นหาเลขคำสั่ง พร้อมจัดการเอกสาร PDF แนบแต่ละรายการ
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                <span className="text-sm font-bold text-emerald-600">
                  เข้าสู่ระบบทะเบียนคำสั่ง
                </span>

                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600/10 text-lg text-emerald-600 transition group-hover:translate-x-1 group-hover:bg-emerald-600 group-hover:text-white">
                  →
                </span>
              </div>

              <div className="absolute bottom-0 left-0 h-1 w-0 bg-emerald-600 transition-all duration-300 group-hover:w-full" />
            </Link>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-10 border-t border-slate-200 py-6 text-center">

          <p className="text-xs font-semibold tracking-wider text-slate-500">
            DOCUMENT MANAGEMENT SYSTEM
          </p>

          <p className="mt-2 text-xs text-slate-400">
            ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          </p>

        </footer>

      </main>
    </div>
  );
}