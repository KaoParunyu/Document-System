import { useLayoutEffect, useState } from "react";

const STORAGE_KEY = "app_display_scale";

const MIN_SCALE = 50;
const MAX_SCALE = 120;
const STEP = 5;
const DEFAULT_SCALE = 80;

// จำกัดขนาดไม่ให้ต่ำหรือสูงเกินกำหนด
function clampScale(value: number): number {
  return Math.min(
    MAX_SCALE,
    Math.max(MIN_SCALE, value)
  );
}

// อ่านค่าที่เคยบันทึกไว้
function getSavedScale(): number {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return DEFAULT_SCALE;

    const value = Number(saved);

    if (!Number.isFinite(value)) {
      return DEFAULT_SCALE;
    }

    return clampScale(
      Math.round(value / STEP) * STEP
    );
  } catch {
    return DEFAULT_SCALE;
  }
}

export default function DisplayScaleControl() {
  const [scale, setScale] = useState<number>(getSavedScale);

  // ปรับขนาดเว็บไซต์ทั้งหมดและบันทึกค่าทุกครั้งที่เปลี่ยน
  useLayoutEffect(() => {
    document.documentElement.style.setProperty(
      "zoom",
      `${scale}%`
    );

    try {
      localStorage.setItem(
        STORAGE_KEY,
        String(scale)
      );
    } catch (error) {
      console.error("ไม่สามารถบันทึกขนาดเว็บไซต์ได้:", error);
    }
  }, [scale]);

  const decrease = () => {
    setScale((previous) =>
      clampScale(previous - STEP)
    );
  };

  const increase = () => {
    setScale((previous) =>
      clampScale(previous + STEP)
    );
  };

  const reset = () => {
    setScale(DEFAULT_SCALE);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[9999]">
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
        {/* ลดขนาด */}
        <button
          type="button"
          onClick={decrease}
          disabled={scale <= MIN_SCALE}
          aria-label="ลดขนาดเว็บไซต์"
          title="ลดขนาดเว็บไซต์"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30"
        >
          −
        </button>

        {/* แสดงเปอร์เซ็นต์ */}
        <div className="min-w-[65px] text-center">
          <p className="text-[10px] font-semibold text-slate-400">
            ขนาดเว็บไซต์
          </p>

          <p className="text-sm font-extrabold text-[#194675] tabular-nums">
            {scale}%
          </p>
        </div>

        {/* เพิ่มขนาด */}
        <button
          type="button"
          onClick={increase}
          disabled={scale >= MAX_SCALE}
          aria-label="เพิ่มขนาดเว็บไซต์"
          title="เพิ่มขนาดเว็บไซต์"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30"
        >
          +
        </button>

        {/* กลับไป 100% */}
        <button
          type="button"
          onClick={reset}
          disabled={scale === DEFAULT_SCALE}
          title="กลับไปขนาดปกติ 80%"
          className="rounded-xl bg-[#194675] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#142d4e] disabled:cursor-not-allowed disabled:opacity-40"
        >
          80%
        </button>
      </div>
    </div>
  );
}