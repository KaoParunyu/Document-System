
import { useEffect, useState, type FormEvent } from "react";

interface EditformProps {
  isOpen: boolean;
  onClose: () => void;
  currentData?: string;
  onSave: (value: string) => void;
  variant?: "default" | "topsecret";
}

const Editform = ({
  isOpen,
  onClose,
  currentData,
  onSave,
  variant = "default",
}: EditformProps) => {
  const [inputData, setInputData] = useState(currentData || "");

  const isTopsecret = variant === "topsecret";

  // ========================================
  // THEME
  // ========================================

  const theme = isTopsecret
    ? {
        overlay: "bg-[#641525]/55",
        header:
          "bg-gradient-to-r from-[#641525] via-[#7F1D2D] to-[#9B3046]",
        headerLabel: "text-rose-100",
        headerDescription: "text-rose-100",
        icon:
          "border-white/20 bg-white/10 text-white",
        closeButton:
          "border-white/20 bg-white/10 text-white hover:bg-white/20",
        sectionDot: "bg-[#7F1D2D]",
        textareaFocus:
          "focus:border-[#9B3046] focus:ring-[#F5E8EB]",
        saveButton:
          "bg-[#7F1D2D] shadow-rose-900/15 hover:bg-[#641525]",
      }
    : {
        overlay: "bg-[#142d4e]/50",
        header:
          "bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978]",
        headerLabel: "text-blue-200",
        headerDescription: "text-blue-100",
        icon:
          "border-white/20 bg-white/10 text-white",
        closeButton:
          "border-white/20 bg-white/10 text-white hover:bg-white/20",
        sectionDot: "bg-[#194675]",
        textareaFocus:
          "focus:border-[#194675] focus:ring-blue-50",
        saveButton:
          "bg-[#194675] shadow-blue-900/15 hover:bg-[#142d4e]",
      };

  // ========================================
  // SYNC CURRENT DATA
  // ========================================

  useEffect(() => {
    setInputData(currentData || "");
  }, [currentData, isOpen]);

  // ========================================
  // ESCAPE KEY
  // ========================================

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // ========================================
  // SUBMIT
  // ========================================

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(inputData);
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm ${theme.overlay}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20">

        {/* HEADER */}
        <div
          className={`relative overflow-hidden px-6 py-6 sm:px-8 ${theme.header}`}
        >
          <div className="relative z-10 flex items-center justify-between">

            <div className="flex items-center gap-4">

              {/* ICON */}
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl border ${theme.icon}`}
              >
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="m16.5 3.5 4 4L9 19l-5 1 1-5L16.5 3.5Z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="m14 6 4 4"
                  />
                </svg>
              </div>

              {/* TITLE */}
              <div>
                <p
                  className={`text-[10px] font-bold tracking-[0.2em] ${theme.headerLabel}`}
                >
                  {isTopsecret
                    ? "TOP SECRET DOCUMENT MANAGEMENT SYSTEM"
                    : "DOCUMENT MANAGEMENT SYSTEM"}
                </p>

                <h2 className="mt-1 text-xl font-extrabold text-white">
                  แก้ไขข้อมูลการปฏิบัติ
                </h2>

                <p
                  className={`mt-1 text-xs ${theme.headerDescription}`}
                >
                  ปรับปรุงรายละเอียดและบันทึกข้อมูลเอกสาร
                </p>
              </div>

            </div>

            {/* CLOSE BUTTON */}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${theme.closeButton}`}
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="m18 6-12 12M6 6l12 12"
                />
              </svg>
            </button>

          </div>

          {/* DECORATION */}
          <div className="absolute -right-10 -top-16 h-40 w-40 rounded-full border border-white/10 bg-white/5" />

        </div>

        {/* FORM */}
        <form onSubmit={handleSubmit}>

          <div className="px-6 py-7 sm:px-8">

            <div className="mb-4">

              <label
                htmlFor="edit"
                className="flex items-center gap-2 text-sm font-bold text-slate-800"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${theme.sectionDot}`}
                />

                รายละเอียดการปฏิบัติ
              </label>

              <p className="ml-3.5 mt-1 text-xs text-slate-400">
                กรุณากรอกข้อมูลการดำเนินการหรือหมายเหตุที่เกี่ยวข้อง
              </p>

            </div>

            {/* TEXTAREA */}
            <div className="relative">

              <textarea
                id="edit"
                autoFocus
                value={inputData}
                onChange={(event) => setInputData(event.target.value)}
                className={`min-h-[200px] w-full resize-y rounded-xl border border-slate-200 bg-[#f8fafc] px-5 py-4 text-sm leading-7 text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 ${theme.textareaFocus}`}
                placeholder="พิมพ์รายละเอียดการปฏิบัติที่นี่..."
              />

              <div className="mt-2 flex items-center justify-between">

                <span className="text-xs text-slate-400">
                  สามารถแก้ไขรายละเอียดได้ตามต้องการ
                </span>

                <span className="text-xs font-medium text-slate-400">
                  {inputData.length.toLocaleString("th-TH")} ตัวอักษร
                </span>

              </div>

            </div>

          </div>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-5 sm:flex-row sm:justify-between sm:px-8">

            {/* CANCEL */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100"
            >
              ยกเลิก
            </button>

            {/* SAVE */}
            <button
              type="submit"
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${theme.saveButton}`}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="m5 12 4 4L19 6"
                />
              </svg>

              บันทึกข้อมูล
            </button>

          </div>

        </form>

      </div>
    </div>
  );
};

export default Editform;
