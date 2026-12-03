
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";

// ========================================
// เมนูรับเอกสาร
// ========================================
const receiveMenus = [
  {
    title: "รับแผนก ลับ",
    description: "จัดการเอกสารลับที่รับเข้าประจำแผนก",
    path: "/getindepartment",
    icon: "📁",
  },
  {
    title: "รับ ลับ",
    description: "จัดการเอกสารลับที่รับเข้าหน่วยงาน",
    path: "/normalrecive",
    icon: "🔐",
  },
];

// ========================================
// เมนูส่งเอกสาร
// ========================================
const sendMenus = [
  {
    title: "ส่งแผนก ลับ",
    description: "จัดการเอกสารลับสำหรับส่งภายในแผนก",
    path: "/sendindepartment",
    icon: "📂",
  },
  {
    title: "ส่ง ลับ",
    description: "จัดการเอกสารลับสำหรับส่งออกหน่วยงาน",
    path: "/normalsend",
    icon: "📩",
  },
];

// ========================================
// การ์ดเมนู
// ========================================
function MenuCard({
  menu,
}: {
  menu: {
    title: string;
    description: string;
    path: string;
    icon: string;
  };
}) {
  return (
    <Link
      to={menu.path}
      className="
        group/item flex min-h-[90px] items-center justify-between gap-4
        rounded-xl border border-slate-100 bg-white
        p-4 sm:p-5
        shadow-sm
        transition-all duration-200
        hover:-translate-y-0.5
        hover:border-blue-300
        hover:bg-blue-50/70
        hover:shadow-md
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-[#194675]
      "
    >
      {/* Icon */}
      <div className="flex min-w-0 flex-1 items-center gap-4">

        <div
          className="
            flex h-12 w-12 shrink-0 items-center justify-center
            rounded-xl bg-blue-50 text-xl text-[#194675]
            transition-colors duration-200
            group-hover/item:bg-[#194675]
            group-hover/item:text-white
            sm:h-[52px] sm:w-[52px] sm:text-2xl
          "
        >
          {menu.icon}
        </div>

        {/* Menu Information */}
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-800 transition-colors group-hover/item:text-[#194675] sm:text-base">
            {menu.title}
          </h4>

          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-[13px]">
            {menu.description}
          </p>
        </div>
      </div>

      {/* Arrow */}
      <span
        className="
          flex h-9 w-9 shrink-0 items-center justify-center
          rounded-lg bg-blue-50 text-lg text-blue-700
          transition-all duration-200
          group-hover/item:translate-x-1
          group-hover/item:bg-blue-700
          group-hover/item:text-white
        "
      >
        →
      </span>
    </Link>
  );
}

// ========================================
// หัวข้อเมนู
// ========================================
function MenuSection({
  title,
  subtitle,
  icon,
  menus,
  type,
}: {
  title: string;
  subtitle: string;
  icon: string;
  menus: typeof receiveMenus;
  type: "receive" | "send";
}) {
  return (
    <section
      className="
        group flex h-full flex-col overflow-hidden
        rounded-2xl border border-slate-200
        bg-white shadow-sm
        transition duration-300
        hover:shadow-md
      "
    >
      {/* Section Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b px-5 py-5 sm:px-6 ${
          type === "receive"
            ? "border-blue-100 bg-blue-50/70"
            : "border-slate-100 bg-slate-50"
        }`}
      >
        <div className="flex items-center gap-3">

          {/* Section Icon */}
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#194675] text-2xl text-white shadow-sm">
            {icon}
          </div>

          <div>
            <h3 className="text-base font-extrabold text-slate-800 sm:text-lg">
              {title}
            </h3>

            <p className="mt-1 text-[10px] font-medium tracking-widest text-slate-400 sm:text-xs">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Badge */}
        <span
          className={`shrink-0 rounded-full border bg-white px-3 py-1.5 text-[10px] font-bold tracking-wider sm:text-xs ${
            type === "receive"
              ? "border-blue-100 text-blue-700"
              : "border-slate-200 text-slate-600"
          }`}
        >
          {type === "receive" ? "RECEIVE" : "SEND"}
        </span>
      </div>

      {/* Menu Items */}
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        {menus.map((menu) => (
          <MenuCard key={menu.title} menu={menu} />
        ))}
      </div>
    </section>
  );
}

// ========================================
// หน้าหลักระบบจัดการเอกสารลับ
// ========================================
const Indepartment = () => {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar />

      <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">

        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400 sm:text-sm">
          <Link
            to="/home"
            className="font-semibold text-[#194675] transition hover:text-blue-700"
          >
            หน้าหลัก
          </Link>

          <span>/</span>

          <span className="font-semibold text-[#194675]">
            ระบบจัดการเอกสารลับ
          </span>
        </div>

        {/* Section Heading */}
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-[#194675]" />

            <span className="text-[10px] font-bold tracking-widest text-[#194675] sm:text-xs">
              DOCUMENT MANAGEMENT
            </span>
          </div>

          <h1 className="text-xl font-extrabold text-slate-800 sm:text-2xl">
            เมนูจัดการเอกสาร
          </h1>

          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            เลือกประเภทการดำเนินงานที่ต้องการใช้งาน
          </p>
        </div>

        {/* Menu Sections */}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">

          {/* Receive Documents */}
          <MenuSection
            title="รับเอกสาร"
            subtitle="DOCUMENT RECEIVING"
            icon="📥"
            menus={receiveMenus}
            type="receive"
          />

          {/* Send Documents */}
          <MenuSection
            title="ส่งเอกสาร"
            subtitle="DOCUMENT SENDING"
            icon="📤"
            menus={sendMenus}
            type="send"
          />

        </div>

        {/* Footer */}
        <footer className="mt-8 border-t border-slate-200 py-5 text-center">
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 sm:text-xs">
            DOCUMENT MANAGEMENT SYSTEM
          </p>

          <p className="mt-1 text-[10px] text-slate-400 sm:text-xs">
            ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          </p>
        </footer>

      </main>
    </div>
  );
};

export default Indepartment;
