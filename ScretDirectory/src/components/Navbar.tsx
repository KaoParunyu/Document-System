import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

interface User {
  id?: number | string;
  username?: string;
  full_name?: string;
  name?: string;
  role?: string;
}

interface NavbarProps {
  variant?: "default" | "topsecret" | "commandRegistry";
}

export default function Navbar({
  variant = "default",
}: NavbarProps) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const navigate = useNavigate();

  const isTopsecret = variant === "topsecret";
  const isCommandRegistry = variant === "commandRegistry";

  const theme = isTopsecret
    ? {
        nav: "border-rose-100 bg-[#FDF8F9]/95",
        logo: "from-[#641525] to-[#9B3046]",
        title: "text-[#7F1D2D]",
        dot: "bg-[#7F1D2D]",
        buttonActive: "border-[#D9AEB7] bg-[#FDF3F5]",
        buttonHover: "hover:border-[#D9AEB7] hover:bg-[#FDF8F9]",
        avatar: "from-[#641525] to-[#9B3046]",
        ring: "ring-[#F5E8EB]",
        arrow: "text-[#7F1D2D]",
        header: "from-[#641525] to-[#9B3046]",
        headerText: "text-rose-100",
        badgeText: "text-rose-50",
        menuHover: "hover:bg-[#FDF3F5] hover:text-[#7F1D2D]",
        menuIconHover: "group-hover:bg-[#F5E8EB]",
        menuArrowHover: "group-hover:text-[#7F1D2D]",
      }
    : isCommandRegistry
      ? {
          nav: "border-emerald-100 bg-[#ECFDF5]/95",
          logo: "from-[#065F46] to-[#10B981]",
          title: "text-[#065F46]",
          dot: "bg-[#10B981]",
          buttonActive: "border-emerald-300 bg-emerald-50",
          buttonHover: "hover:border-emerald-200 hover:bg-emerald-50",
          avatar: "from-[#065F46] to-[#10B981]",
          ring: "ring-emerald-100",
          arrow: "text-[#047857]",
          header: "from-[#065F46] to-[#047857]",
          headerText: "text-emerald-100",
          badgeText: "text-emerald-50",
          menuHover: "hover:bg-[#ECFDF5] hover:text-[#065F46]",
          menuIconHover: "group-hover:bg-emerald-100",
          menuArrowHover: "group-hover:text-[#047857]",
        }
      : {
          nav: "border-slate-200/80 bg-white/95",
          logo: "from-[#174477] to-[#2465a3]",
          title: "text-[#193b62]",
          dot: "bg-emerald-500",
          buttonActive: "border-blue-200 bg-blue-50",
          buttonHover: "hover:border-blue-200 hover:bg-slate-50",
          avatar: "from-[#174477] to-[#2465a3]",
          ring: "ring-blue-100",
          arrow: "text-blue-700",
          header: "from-[#142d4e] to-[#2465a3]",
          headerText: "text-blue-100",
          badgeText: "text-blue-50",
          menuHover: "hover:bg-blue-50 hover:text-blue-800",
          menuIconHover: "group-hover:bg-blue-100",
          menuArrowHover: "group-hover:text-blue-600",
        };

  useEffect(() => {
    const loadUser = () => {
      try {
        const storedUser = localStorage.getItem("user");

        if (storedUser) {
          setUser(JSON.parse(storedUser) as User);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("ไม่สามารถอ่านข้อมูลผู้ใช้ได้:", error);
        setUser(null);
      }
    };

    loadUser();
  }, []);

  const displayName =
    user?.full_name ||
    user?.name ||
    user?.username ||
    "ผู้ใช้งาน";

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    setOpen(false);
    navigate("/", { replace: true });
  };

  return (
    <nav
      className={`sticky top-0 z-50 border-b shadow-sm backdrop-blur-xl ${theme.nav}`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1500px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* LOGO */}
        <Link to="/home" className="group flex items-center gap-3">
          <div
            className={`relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${theme.logo} text-white shadow-md transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lg`}
          >
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 3.75h7l5 5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z" />
              <path d="M14 4v5h5M8 13h8M8 17h8" />
            </svg>

            <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/20" />
          </div>

          <div>
            <h1
              className={`text-base font-extrabold tracking-tight sm:text-lg ${theme.title}`}
            >
              Document System
            </h1>

            <div className="mt-0.5 flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />

              <p className="text-[11px] font-medium tracking-wide text-slate-500 sm:text-xs">
                ระบบบริหารจัดการเอกสาร
              </p>
            </div>
          </div>
        </Link>

        {/* USER DROPDOWN */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-label="เมนูผู้ใช้งาน"
            className={`group flex items-center gap-3 rounded-xl border px-2.5 py-2 transition duration-200 sm:px-3 ${
              open
                ? theme.buttonActive
                : `border-slate-200 bg-white ${theme.buttonHover}`
            }`}
          >
            {/* AVATAR */}
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br ${theme.avatar} text-sm font-bold text-white shadow-sm ring-2 ${theme.ring}`}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>

            {/* USER INFO */}
            <div className="hidden text-left sm:block">
              <p className="max-w-36 truncate text-sm font-bold text-slate-700">
                {displayName}
              </p>

              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                {user?.role === "admin" ? "ผู้ดูแลระบบ" : "ผู้ใช้งานระบบ"}
              </p>
            </div>

            {/* ARROW */}
            <svg
              className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                open ? `rotate-180 ${theme.arrow}` : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="m19 9-7 7-7-7"
              />
            </svg>
          </button>

          {/* DROPDOWN */}
          {open && (
            <>
              {/* OVERLAY */}
              <button
                type="button"
                aria-label="ปิดเมนู"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setOpen(false)}
              />

              <div className="absolute right-0 z-50 mt-3 w-64 origin-top-right animate-in fade-in slide-in-from-top-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 duration-200">
                {/* PROFILE HEADER */}
                <div
                  className={`relative overflow-hidden bg-gradient-to-r ${theme.header} px-4 py-5 text-white`}
                >
                  <div className="absolute -right-5 -top-8 h-24 w-24 rounded-full bg-white/10" />

                  <div className="relative flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-lg font-bold">
                      {displayName.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {displayName}
                      </p>

                      <p className={`mt-1 truncate text-xs ${theme.headerText}`}>
                        {user?.username || "บัญชีผู้ใช้งาน"}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`relative mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold ${theme.badgeText}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {user?.role === "admin" ? "ADMINISTRATOR" : "GENERAL USER"}
                  </div>
                </div>

                {/* MENU */}
                <div className="p-2">
                  <Link
                    to="/home"
                    onClick={() => setOpen(false)}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition ${theme.menuHover}`}
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-lg transition ${theme.menuIconHover}`}
                    >
                      🏠
                    </span>

                    <span>หน้าหลัก</span>

                    <svg
                      className={`ml-auto h-4 w-4 text-slate-300 transition group-hover:translate-x-1 ${theme.menuArrowHover}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="m9 18 6-6-6-6"
                      />
                    </svg>
                  </Link>

                  <div className="my-2 border-t border-slate-100" />

                  {/* LOGOUT */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-lg transition group-hover:bg-red-100">
                      ↪
                    </span>

                    <span>ออกจากระบบ</span>

                    <svg
                      className="ml-auto h-4 w-4 text-red-300 transition group-hover:translate-x-1 group-hover:text-red-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 18l6-6-6-6"
                      />
                    </svg>
                  </button>
                </div>

                {/* FOOTER */}
                <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-center">
                  <p className="text-[10px] font-medium tracking-wider text-slate-400">
                    DOCUMENT MANAGEMENT SYSTEM
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
