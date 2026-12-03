
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";

// ========================================
// สีประจำระบบลับมาก
// ========================================
const PRIMARY = "#7F1D2D";

// ========================================
// ข้อมูลเมนู
// ========================================
interface MenuItem {
  title: string;
  description: string;
  path: string;
  icon: string;
}

// เมนูรับเอกสารลับมาก
const receiveMenus: MenuItem[] = [
  {
    title: "รับแผนก ลับมาก",
    description: "จัดการเอกสารลับมากที่รับเข้าประจำแผนก",
    path: "/getindepartmenttopsecret",
    icon: "📁",
  },
  {
    title: "รับ ลับมาก",
    description: "จัดการเอกสารลับมากที่รับเข้าหน่วยงาน",
    path: "/normalrecivetopsecret",
    icon: "🔐",
  },
];

// เมนูส่งเอกสารลับมาก
const sendMenus: MenuItem[] = [
  {
    title: "ส่งแผนก ลับมาก",
    description: "จัดการเอกสารลับมากสำหรับส่งภายในแผนก",
    path: "/senddepartmenttopsecret",
    icon: "📂",
  },
  {
    title: "ส่ง ลับมาก",
    description: "จัดการเอกสารลับมากสำหรับส่งออกหน่วยงาน",
    path: "/sendgeneraltopsecret",
    icon: "📩",
  },
];

// ========================================
// การ์ดเมนู
// ========================================
function MenuCard({ menu }: { menu: MenuItem }) {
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
        hover:border-[#D9AEB7]
        hover:bg-[#FDF8F9]
        hover:shadow-md
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-[#7F1D2D]
      "
    >
      {/* Icon */}
      <div className="flex min-w-0 flex-1 items-center gap-4">

        <div
          className="
            flex h-12 w-12 shrink-0 items-center justify-center
            rounded-xl bg-[#F5E8EB] text-xl
            transition-colors duration-200
            group-hover/item:bg-[#7F1D2D]
            group-hover/item:text-white
            sm:h-[52px] sm:w-[52px] sm:text-2xl
          "
        >
          {menu.icon}
        </div>

        {/* Menu Information */}
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-800 transition-colors group-hover/item:text-[#7F1D2D] sm:text-base">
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
          rounded-lg bg-[#F5E8EB] text-lg text-[#7F1D2D]
          transition-all duration-200
          group-hover/item:translate-x-1
          group-hover/item:bg-[#7F1D2D]
          group-hover/item:text-white
        "
      >
        →
      </span>
    </Link>
  );
}

// ========================================
// หัวข้อแต่ละส่วน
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
  menus: MenuItem[];
  type: "receive" | "send";
}) {
  return (
    <section
      className="
        group flex h-full flex-col overflow-hidden
        rounded-2xl border border-[#E8D2D7]
        bg-white shadow-sm
        transition duration-300
        hover:shadow-md
      "
    >
      {/* Section Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b px-5 py-5 sm:px-6 ${
          type === "receive"
            ? "border-[#E8D2D7] bg-[#F5E8EB]/70"
            : "border-[#E8D2D7] bg-[#FAF5F6]"
        }`}
      >
        <div className="flex items-center gap-3">

          {/* Section Icon */}
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#7F1D2D] text-2xl text-white shadow-sm">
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
        <span className="shrink-0 rounded-full border border-[#E8D2D7] bg-white px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#7F1D2D] sm:text-xs">
          {type === "receive" ? "RECEIVE" : "SEND"}
        </span>
      </div>

      {/* Menu Items */}
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        {menus.map((menu) => (
          <MenuCard key={menu.path} menu={menu} />
        ))}
      </div>
    </section>
  );
}

// ========================================
// หน้าหลักระบบจัดการเอกสารลับมาก
// ========================================
function Topsecret() {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar  variant="topsecret"  />

      <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">

        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400 sm:text-sm">
          <Link
            to="/home"
            className="font-semibold text-[#7F1D2D] transition hover:text-[#A33A50]"
          >
            หน้าหลัก
          </Link>

          <span>/</span>

          <span className="font-semibold text-[#7F1D2D]">
            ระบบจัดการเอกสารลับมาก
          </span>
        </div>

        {/* Section Heading */}
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-[#7F1D2D]" />

            <span className="text-[10px] font-bold tracking-widest text-[#7F1D2D] sm:text-xs">
              TOP SECRET DOCUMENT MANAGEMENT
            </span>
          </div>

          <h1 className="text-xl font-extrabold text-slate-800 sm:text-2xl">
            เมนูจัดการเอกสารลับมาก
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
            TOP SECRET DOCUMENT MANAGEMENT SYSTEM
          </p>

          <p className="mt-1 text-[10px] text-slate-400 sm:text-xs">
            ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          </p>
        </footer>

      </main>
    </div>
  );
}

export default Topsecret;
