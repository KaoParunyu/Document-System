import { useState, type FormEvent } from "react";
import api from "../api/axios.js";

export interface OrganizationOption {
  id: number;
  organization_code?: string;
  organization_name: string;
}

export type OrganizationTarget = "from" | "to";

interface AddOrganizationModalProps {
  isOpen: boolean;
  target: OrganizationTarget | null;
  onClose: () => void;
  onCreated: (
    organization: OrganizationOption,
    target: OrganizationTarget
  ) => void;
}

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

function getOrganizations(
  responseData: unknown
): OrganizationOption[] {
  if (Array.isArray(responseData)) {
    return responseData as OrganizationOption[];
  }

  if (
    responseData &&
    typeof responseData === "object" &&
    "data" in responseData &&
    Array.isArray(
      (responseData as { data?: unknown }).data
    )
  ) {
    return (responseData as {
      data: OrganizationOption[];
    }).data;
  }

  return [];
}

function getCreatedOrganizationId(
  responseData: unknown
): number | null {
  if (!responseData || typeof responseData !== "object") {
    return null;
  }

  const root = responseData as Record<string, unknown>;

  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;

  const organization =
    root.organization &&
    typeof root.organization === "object"
      ? (root.organization as Record<string, unknown>)
      : null;

  const nestedOrganization =
    data?.organization &&
    typeof data.organization === "object"
      ? (data.organization as Record<string, unknown>)
      : null;

  const rawId =
    nestedOrganization?.id ??
    organization?.id ??
    data?.id ??
    root.id ??
    data?.organization_id ??
    root.organization_id;

  const id = Number(rawId);

  return Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

export default function AddOrganizationModal({
  isOpen,
  target,
  onClose,
  onCreated,
}: AddOrganizationModalProps) {
  const [organizationCode, setOrganizationCode] =
    useState("");

  const [organizationName, setOrganizationName] =
    useState("");

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (!isOpen || !target) return null;

  const targetLabel =
    target === "from"
      ? "หน่วยงานผู้ส่ง"
      : "หน่วยงานผู้รับ";

  // ปิดหน้าต่าง
  const handleClose = () => {
    if (saving) return;

    setOrganizationCode("");
    setOrganizationName("");
    setErrorMessage("");

    onClose();
  };

  // บันทึกหน่วยงาน
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (saving) return;

    const code = organizationCode.trim();
    const name = organizationName.trim();

    if (!code) {
      setErrorMessage("กรุณากรอกรหัสหน่วยงาน");
      return;
    }

    if (!name) {
      setErrorMessage("กรุณากรอกชื่อหน่วยงาน");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      // 1. ส่งทั้งรหัสและชื่อไป Backend
      const createResponse = await api.post(
        "/organizations",
        {
          organization_code: code,
          organization_name: name,
        }
      );

      // 2. โหลดรายการหน่วยงานล่าสุด
      const listResponse = await api.get(
        "/organizations"
      );

      const latestOrganizations = getOrganizations(
        listResponse.data
      );

      const createdId = getCreatedOrganizationId(
        createResponse.data
      );

      // 3. หาหน่วยงานที่เพิ่งสร้าง
      const normalizedCode = code.toLocaleLowerCase();
      const normalizedName = name.toLocaleLowerCase();

      const createdOrganization =
        (
          createdId
            ? latestOrganizations.find(
                (item) =>
                  Number(item.id) === createdId
              )
            : undefined
        ) ??
        latestOrganizations.find((item) => {
          return (
            String(item.organization_code ?? "")
              .trim()
              .toLocaleLowerCase() === normalizedCode &&
            String(item.organization_name)
              .trim()
              .toLocaleLowerCase() === normalizedName
          );
        });

      if (!createdOrganization) {
        throw new Error(
          "บันทึกหน่วยงานแล้ว แต่ไม่พบข้อมูลที่บันทึกในรายการ กรุณารีเฟรชและตรวจสอบอีกครั้ง"
        );
      }

      // 4. ส่งข้อมูลกลับไปยังหน้าหลัก
      onCreated(createdOrganization, target);

      // 5. ล้างค่าและปิด Modal
      setOrganizationCode("");
      setOrganizationName("");
      setErrorMessage("");

      onClose();
    } catch (error: unknown) {
      const apiError = error as ApiErrorShape;

      setErrorMessage(
        apiError.response?.data?.message ||
          apiError.message ||
          "เพิ่มหน่วยงานไม่สำเร็จ กรุณาลองใหม่"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-organization-title"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* HEADER */}
        <div className="flex items-center justify-between bg-[#194675] px-6 py-4 text-white">
          <div>
            <h2
              id="add-organization-title"
              className="text-lg font-bold"
            >
              เพิ่มหน่วยงานใหม่
            </h2>

            <p className="mt-1 text-xs text-blue-100">
              เพิ่มข้อมูลรหัสและชื่อสำหรับใช้เป็น
              {targetLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg px-3 py-1 text-2xl text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            ×
          </button>
        </div>

        {/* FORM */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 p-6"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          {/* ORGANIZATION CODE */}
          <div>
            <label
              htmlFor="new-organization-code"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              รหัสหน่วยงาน{" "}
              <span className="text-red-500">*</span>
            </label>

            <input
              id="new-organization-code"
              type="text"
              value={organizationCode}
              onChange={(event) => {
                setOrganizationCode(event.target.value);
                setErrorMessage("");
              }}
              autoComplete="off"
              required
              placeholder="เช่น จร.ทร."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#194675] focus:bg-white focus:ring-4 focus:ring-blue-50"
            />
          </div>

          {/* ORGANIZATION NAME */}
          <div>
            <label
              htmlFor="new-organization-name"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              ชื่อหน่วยงาน{" "}
              <span className="text-red-500">*</span>
            </label>

            <input
              id="new-organization-name"
              type="text"
              value={organizationName}
              onChange={(event) => {
                setOrganizationName(event.target.value);
                setErrorMessage("");
              }}
              autoComplete="off"
              required
              placeholder="เช่น กรมจเรทหารเรือ"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#194675] focus:bg-white focus:ring-4 focus:ring-blue-50"
            />
          </div>

          {/* BUTTONS */}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              ยกเลิก
            </button>

            <button
              type="submit"
              disabled={
                saving ||
                !organizationCode.trim() ||
                !organizationName.trim()
              }
              className="rounded-xl bg-[#194675] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#142d4e] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "กำลังบันทึก..."
                : "+ เพิ่มหน่วยงาน"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}