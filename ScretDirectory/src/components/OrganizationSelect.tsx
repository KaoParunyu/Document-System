import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface OrganizationOption {
  id: number;
  organization_code?: string;
  organization_name: string;
}

interface OrganizationSelectProps {
  id: string;
  options: OrganizationOption[];
  value: string;
  placeholder?: string;
  disabled?: boolean;
  variant?: "default" | "topsecret";
  onChange: (value: string) => void;
}

export default function OrganizationSelect({
  id,
  options,
  value,
  placeholder = "ค้นหารหัสหรือชื่อหน่วยงาน...",
  disabled = false,
  variant = "default",
  onChange,
}: OrganizationSelectProps) {
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const isTopsecret = variant === "topsecret";

  const selectedOrganization = options.find(
    (item) => String(item.id) === value
  );

  const theme = isTopsecret
    ? {
        text: "text-[#7F1D2D]",
        border: "focus:border-[#9B3046]",
        ring: "focus:ring-[#F5E8EB]",
        hover: "hover:bg-[#FDF3F5]",
        selected: "bg-[#F5E8EB] text-[#7F1D2D]",
      }
    : {
        text: "text-[#194675]",
        border: "focus:border-[#194675]",
        ring: "focus:ring-blue-50",
        hover: "hover:bg-blue-50",
        selected: "bg-blue-50 text-[#194675]",
      };

  // ปิดรายการเมื่อคลิกด้านนอก
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setKeyword("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // ค้นหาจากรหัสหรือชื่อหน่วยงาน
  const filteredOptions = useMemo(() => {
    const search = keyword.trim().toLocaleLowerCase();

    if (!search) return options;

    return options.filter((item) => {
      const name = String(
        item.organization_name ?? ""
      ).toLocaleLowerCase();

      const code = String(
        item.organization_code ?? ""
      ).toLocaleLowerCase();

      return (
        name.includes(search) ||
        code.includes(search)
      );
    });
  }, [keyword, options]);

  // เลือกหน่วยงาน
  const handleSelect = (organization: OrganizationOption) => {
    onChange(String(organization.id));
    setKeyword("");
    setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full"
    >
      <div className="relative">
        <input
          id={id}
          type="text"
          value={
            open
              ? keyword
              : selectedOrganization?.organization_name ?? ""
          }
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          onFocus={() => {
            setKeyword("");
            setOpen(true);
          }}
          onChange={(event) => {
            setKeyword(event.target.value);
            setOpen(true);

            // ล้าง ID เก่าเมื่อเริ่มค้นหาใหม่
            onChange("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              setKeyword("");
            }
          }}
          className={`w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 pr-11 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${theme.border} ${theme.ring}`}
        />

        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (open) {
              setOpen(false);
              setKeyword("");
            } else {
              setKeyword("");
              setOpen(true);
            }
          }}
          className={`absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition ${theme.text}`}
          aria-label="แสดงรายการหน่วยงาน"
        >
          <svg
            className={`h-5 w-5 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              d="m6 9 6 6 6-6"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {/* SEARCH RESULTS */}
      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-2 shadow-xl">
          {filteredOptions.length === 0 ? (
            <p className="px-4 py-5 text-center text-sm text-slate-400">
              ไม่พบหน่วยงานที่ค้นหา
            </p>
          ) : (
            filteredOptions.map((organization) => (
              <button
                key={organization.id}
                type="button"
                onClick={() => handleSelect(organization)}
                className={`flex w-full flex-col px-4 py-3 text-left text-slate-700 transition ${theme.hover} ${
                  String(organization.id) === value
                    ? theme.selected
                    : ""
                }`}
              >
                <span className="text-sm font-semibold">
                  {organization.organization_name}
                </span>

                {organization.organization_code && (
                  <span className="mt-1 text-xs text-slate-400">
                    รหัส: {organization.organization_code}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}