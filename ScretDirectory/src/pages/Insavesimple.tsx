import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import Editform from "../components/Editform";
import AddOrganizationModal, {
  type OrganizationTarget,
} from "../components/AddOrganizationModal";
import OrganizationSelect from "../components/OrganizationSelect";
import api from "../api/axios.js";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

interface FormData {
  from: string;
  to: string;
  date: string;
  book_number: string;
  subject: string;
  document_type_id: string;
  urgency: string;
  file: File | null;
  action: string;
  dept: string[];
}

interface Department {
  id: number;
  department_name: string;
  department_code?: string;
}

interface Organization {
  id: number;
  organization_name: string;
  organization_code?: string;
}
interface DocumentType {
  id: number;
  type_name?: string;
  document_type_name?: string;
}

interface CurrentUser {
  id: number;
  full_name: string;
  username?: string;
  department_id: number | null;
}

interface SavedDocument {
  id: number;
  registration_year: number;
  registration_number: number;
  title: string;
}

interface ApiList<T> {
  data?: T[];
}

const DEPARTMENT_SECRET_METHOD_ID = 1;
const GENERAL_SECRET_METHOD_ID = 2;

const getToday = (): string => {
  const now = new Date();
  const offset = now.getTimezoneOffset();

  return new Date(now.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 10);
};

const initialForm = (): FormData => ({
  from: "",
  to: "",
  date: "",
  book_number: "",
  subject: "",
  document_type_id: "",
  urgency: "ปกติ",
  file: null,
  action: "",
  dept: [],
});

const urgencyOptions = [
  {
    value: "ปกติ",
    label: "ปกติ",
    color: "#69748b",
    bg: "bg-slate-300",
    border: "border-slate-500",
  },
  {
    value: "ด่วน",
    label: "ด่วน",
    color: "#d99a00",
    bg: "bg-amber-50",
    border: "border-amber-300",
  },
  {
    value: "ด่วนมาก",
    label: "ด่วนมาก",
    color: "#e0651f",
    bg: "bg-orange-50",
    border: "border-orange-300",
  },
  {
    value: "ด่วนที่สุด",
    label: "ด่วนที่สุด",
    color: "#c62f2f",
    bg: "bg-red-50",
    border: "border-red-300",
  },
];

function getArray<T>(responseData: unknown): T[] {
  if (Array.isArray(responseData)) {
    return responseData as T[];
  }

  if (
    responseData &&
    typeof responseData === "object" &&
    "data" in responseData &&
    Array.isArray((responseData as ApiList<T>).data)
  ) {
    return (responseData as ApiList<T>).data as T[];
  }

  return [];
}

function getLoggedInUser(): CurrentUser | null {
  const possibleKeys = ["user", "currentUser", "authUser"];

  for (const key of possibleKeys) {
    const rawUser = localStorage.getItem(key);

    if (!rawUser) continue;

    try {
      const parsed = JSON.parse(rawUser);
      const id = Number(parsed.id ?? parsed.user_id);

      if (
        Number.isSafeInteger(id) &&
        id > 0 &&
        parsed.full_name
      ) {
        return {
          id,
          full_name: String(parsed.full_name),
          username: parsed.username,
          department_id:
            parsed.department_id == null
              ? null
              : Number(parsed.department_id),
        };
      }
    } catch {
      // ลองอ่าน key ถัดไป
    }
  }

  return null;
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#194675] focus:bg-white focus:ring-4 focus:ring-blue-50";

const labelClass =
  "mb-2 block text-sm font-semibold text-slate-700";

const SectionIcon = ({
  type,
}: {
  type: "users" | "document";
}) => (
  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#194675]">
    {type === "users" ? (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
      >
        <path
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6m3-3h-6"
        />
      </svg>
    ) : (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
      >
        <path
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M7 3.75h7l5 5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
        />
        <path
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14 4v5h5M8 13h8M8 17h8"
        />
      </svg>
    )}
  </div>
);

const Insavesimple = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // อ่านประเภทเอกสารจาก URL
  // ถ้าเป็น ID 2 จะลงรับทั่วไป ลับ
  // ถ้าไม่ใช่ จะใช้ ID 1 ตามพฤติกรรมเดิม
  const requestedMethodId = Number(
    searchParams.get("document_method_id")
  );

  const documentMethodId =
    requestedMethodId === GENERAL_SECRET_METHOD_ID
      ? GENERAL_SECRET_METHOD_ID
      : DEPARTMENT_SECRET_METHOD_ID;

  const isGeneralSecret =
    documentMethodId === GENERAL_SECRET_METHOD_ID;

  // กำหนดหน้ารายการตามประเภทเอกสาร
  const listPage = isGeneralSecret
    ? "/normalrecive"
    : "/getindepartment";

  const pageTitle = isGeneralSecret
    ? "ลงรับทั่วไป ลับ"
    : "ลงรับแผนก ลับ";

  const listPageTitle = isGeneralSecret
    ? "เอกสารลงรับทั่วไป ลับ"
    : "เอกสารลงรับแผนก ลับ";

  const [form, setForm] = useState<FormData>(initialForm);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);

  const [currentUser, setCurrentUser] =
    useState<CurrentUser | null>(getLoggedInUser);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [savedDocument, setSavedDocument] =
    useState<SavedDocument | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);

  // เพิ่ม/เลือกหน่วยงานผู้ส่งและผู้รับจาก Modal
  const [organizationModalTarget, setOrganizationModalTarget] =
    useState<OrganizationTarget | null>(null);
  const [showOrganizationModal, setShowOrganizationModal] =
    useState(false);

  // ไม่แสดงแผนกของผู้บันทึกในรายการเลือก
  const availableDepartments = departments.filter(
    (department) =>
      String(department.id) !==
      String(currentUser?.department_id)
  );

  // โหลดข้อมูลจาก Backend
  useEffect(() => {
    const loadOptions = async () => {
      setLoadingOptions(true);
      setErrorMessage("");

      try {
        const [
          departmentResponse,
          organizationResponse,
          typeResponse,
        ] = await Promise.all([
          api.get("/departments"),
          api.get("/organizations"),
          api.get("/document-types"),
        ]);

        setDepartments(
          getArray<Department>(departmentResponse.data)
        );

        setOrganizations(
          getArray<Organization>(organizationResponse.data)
        );

        setDocumentTypes(
          getArray<DocumentType>(typeResponse.data)
        );
      } catch (error) {
        console.error("โหลดข้อมูลตัวเลือกไม่สำเร็จ:", error);

        setErrorMessage(
          "โหลดข้อมูลผู้รับ แผนก หรือประเภทเอกสารไม่สำเร็จ กรุณาตรวจสอบ API"
        );
      } finally {
        setLoadingOptions(false);
      }
    };

    setCurrentUser(getLoggedInUser());
    void loadOptions();
  }, []);

  // เปิด Modal เพิ่มหน่วยงาน โดยระบุว่าจะเพิ่มให้ช่องผู้ส่งหรือผู้รับ
  const openAddOrganization = (target: OrganizationTarget) => {
    setOrganizationModalTarget(target);
    setShowOrganizationModal(true);
  };

  // เมื่อเพิ่มหน่วยงานสำเร็จ ให้เพิ่มเข้า Dropdown และเลือกให้ทันที
  const handleOrganizationCreated = (
    organization: Organization,
    target: OrganizationTarget
  ) => {
    setOrganizations((previous) => {
      const alreadyExists = previous.some(
        (item) => Number(item.id) === Number(organization.id)
      );

      if (alreadyExists) return previous;

      return [...previous, organization].sort((a, b) =>
        a.organization_name.localeCompare(b.organization_name, "th")
      );
    });

    setForm((previous) => ({
      ...previous,
      [target]: String(organization.id),
    }));

    setErrorMessage("");
    setSuccessMessage(
      `เพิ่มหน่วยงาน "${organization.organization_name}" เรียบร้อยแล้ว`
    );
  };

  // ปิด Modal เพิ่มหน่วยงาน
  const closeOrganizationModal = () => {
    setShowOrganizationModal(false);
    setOrganizationModalTarget(null);
  };

const updateField = (
  event: ChangeEvent<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >
) => {
  const target = event.target;
  const { name, value } = target;

  if (
    target instanceof HTMLInputElement &&
    target.type === "file"
  ) {
    setForm((previous) => ({
      ...previous,
      file: target.files?.[0] ?? null,
    }));
  } else {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  setErrorMessage("");
  setSuccessMessage("");
};

  // ตรวจสอบและเลือกไฟล์ PDF
  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;

    if (!file) {
      setForm((previous) => ({
        ...previous,
        file: null,
      }));
      return;
    }

    const isPdf =
      file.name.toLowerCase().endsWith(".pdf") &&
      (file.type === "application/pdf" || file.type === "");

    if (!isPdf) {
      setErrorMessage("กรุณาเลือกไฟล์ PDF เท่านั้น");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("ไฟล์ PDF ต้องมีขนาดไม่เกิน 10 MB");
      event.target.value = "";
      return;
    }

    setForm((previous) => ({
      ...previous,
      file,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  // เลือกหรือยกเลิกการเลือกแผนก
  const handleDepartmentToggle = (
    departmentId: number,
    checked: boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      dept: checked
        ? [
            ...previous.dept.filter(
              (id) => id !== String(departmentId)
            ),
            String(departmentId),
          ]
        : previous.dept.filter(
            (id) => id !== String(departmentId)
          ),
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  // เลือกทุกแผนกที่สามารถเลือกได้
  const handleSelectAllDepartments = () => {
    const allAvailableIds = availableDepartments.map(
      (department) => String(department.id)
    );

    const alreadySelected =
      allAvailableIds.length > 0 &&
      allAvailableIds.every((id) => form.dept.includes(id));

    setForm((previous) => ({
      ...previous,
      dept: alreadySelected ? [] : allAvailableIds,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  // ล้างข้อมูล
  const handleCancel = () => {
    setForm(initialForm());
    setSavedDocument(null);
    setErrorMessage("");
    setSuccessMessage("");

    const fileInput = document.getElementById(
      "file"
    ) as HTMLInputElement | null;

    if (fileInput) {
      fileInput.value = "";
    }
  };

  // บันทึกเอกสาร
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (saving) return;

    setErrorMessage("");
    setSuccessMessage("");

    if (!currentUser) {
      setErrorMessage(
        "ไม่พบข้อมูลผู้ใช้ที่เข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่"
      );
      return;
    }

    if (!form.subject.trim()) {
      setErrorMessage("กรุณากรอกเรื่องเอกสาร");
      return;
    }

    if (!form.to) {
      setErrorMessage("กรุณาเลือกหน่วยงานผู้รับ");
      return;
    }
    
    if (!form.from) {
      setErrorMessage("กรุณาเลือกหน่วยงานผู้ส่ง");
      return;
    }

    if (!form.document_type_id) {
      setErrorMessage("กรุณาเลือกประเภทเอกสาร");
      return;
    }

    setSaving(true);

    try {
      // 1. เตรียมข้อมูลเอกสาร
      const payload = new FormData();

      payload.append("document_date", form.date || "");
      payload.append("book_number", form.book_number.trim());
      payload.append("title", form.subject.trim());
      payload.append("document_type_id", form.document_type_id);
      payload.append("urgency", form.urgency);
      payload.append("sender_id", form.from);
      payload.append("receiver_id", form.to);
      payload.append("recorder_id", String(currentUser.id));

      // กำหนดประเภทเอกสารตามหน้าที่เข้ามา
      payload.append(
        "document_method_id",
        String(documentMethodId)
      );

      payload.append("action", form.action);

      if (form.file) {
        payload.append("file", form.file);
      }

      // 2. สร้างเอกสารหลักเพียง 1 รายการ
      const documentResponse = await api.post(
        "/documents",
        payload
      );

      const document: SavedDocument =
        documentResponse.data?.data;

      if (!document?.id) {
        throw new Error(
          "บันทึกเอกสารแล้ว แต่ API ไม่ได้ส่งข้อมูลเอกสารกลับมา"
        );
      }

      // 3. ตรวจสอบแผนกที่เลือก
      const selectedDepartments = departments.filter(
        (department) =>
          form.dept.includes(String(department.id))
      );

      if (
        selectedDepartments.length !== form.dept.length
      ) {
        throw new Error(
          "พบข้อมูลแผนกที่เลือกไม่ถูกต้อง กรุณาเลือกแผนกใหม่"
        );
      }

      // 4. บันทึกการส่งต่อไปยังหลายแผนก
      if (selectedDepartments.length > 0) {
        await Promise.all(
          selectedDepartments.map((department) => {
            const departmentRemark =
              `ส่งไปยังแผนก${department.department_name}`;

            return api.post("/document-departments", {
              document_id: document.id,
              department_id: department.id,
              remark: departmentRemark,
              sent_by: currentUser.id,
            });
          })
        );
      }

      // 5. แสดงผลสำเร็จ
      setSavedDocument(document);

      setSuccessMessage(
        selectedDepartments.length > 0
          ? `บันทึกเอกสารเลขที่ ${document.registration_number} และส่งไปยัง ${selectedDepartments.length} แผนกเรียบร้อยแล้ว`
          : `บันทึกเอกสารเลขที่ ${document.registration_number} เรียบร้อยแล้ว`
      );

      setForm(initialForm());

      // 6. กลับไปยังหน้ารายการตามประเภทเอกสาร
      navigate(listPage);
    } catch (error: unknown) {
      console.error("บันทึกเอกสารไม่สำเร็จ:", error);

      let message =
        "บันทึกเอกสารไม่สำเร็จ กรุณาลองใหม่";

      if (
        typeof error === "object" &&
        error !== null
      ) {
        const apiError = error as {
          response?: {
            data?: {
              message?: string;
            };
          };
          message?: string;
        };

        message =
          apiError.response?.data?.message ??
          apiError.message ??
          message;
      }

      setErrorMessage(message);
    } finally {
      setSaving(false);
    }
  };

  // บันทึกข้อมูลการปฏิบัติจาก Editform
  const handleSaveClick = (newText: string) => {
    setForm((previous) => ({
      ...previous,
      action: newText,
    }));

    setShowEditForm(false);
  };

  const allDepartmentsSelected =
    availableDepartments.length > 0 &&
    availableDepartments.every((department) =>
      form.dept.includes(String(department.id))
    );

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      {/* HEADER */}
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#142d4e] to-[#1e4978] text-white shadow-lg">
              <svg
                className="h-7 w-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 2 11 13M22 2 15 22l-4-9-9-4 20-7Z"
                />
              </svg>
            </div>

            <div>
              <p className="text-xs font-bold tracking-[0.2em] text-[#194675]">
                DOCUMENT MANAGEMENT SYSTEM
              </p>

              <h1 className="mt-1 text-xl font-extrabold text-slate-800 sm:text-2xl">
                {pageTitle}
              </h1>

              <p className="mt-1 text-xs text-slate-400">
                กรอกรายละเอียดเพื่อลงรับและส่งต่อเอกสาร
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to={listPage}
              onClick={handleCancel}
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            >
              ← กลับหน้ารายการ
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">
        {/* BREADCRUMB */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <Link
            to="/home"
            className="transition hover:text-[#194675]"
          >
            หน้าหลัก
          </Link>

          <span>/</span>

          <Link
            to={listPage}
            className="transition hover:text-[#194675]"
          >
            {listPageTitle}
          </Link>

          <span>/</span>

          <span className="font-semibold text-[#194675]">
            ลงรับเอกสารใหม่
          </span>
        </div>

        {/* PAGE INTRO */}
        <div className="mb-7">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-[#194675]" />

            <span className="text-xs font-bold tracking-widest text-[#194675]">
              NEW DOCUMENT REGISTRATION
            </span>
          </div>

          <h2 className="text-2xl font-extrabold text-slate-800">
            ลงทะเบียนรับเอกสาร
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            กรุณากรอกข้อมูลให้ครบถ้วนก่อนบันทึกเข้าสู่ระบบ
          </p>

          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-semibold text-[#194675]">
            <span className="h-2 w-2 rounded-full bg-[#194675]" />
            ประเภทการลงรับ: {pageTitle}
          </div>
        </div>

        {/* ALERTS */}
        {loadingOptions && (
          <div
            className="mb-5 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-[#194675]"
            role="status"
          >
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-[#194675]" />
            กำลังโหลดข้อมูลจากระบบ...
          </div>
        )}

        {errorMessage && (
          <div
            className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            <span className="text-lg">⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            role="status"
          >
            ✓ {successMessage}
          </div>
        )}

        {savedDocument && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
            เลขทะเบียนเอกสาร: {savedDocument.registration_number}
            {" / ปี พ.ศ. "}
            {savedDocument.registration_year}
          </div>
        )}

        <form id="document-form" onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* SENDER / RECEIVER */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-4 border-b border-slate-100 px-6 py-5">
                <SectionIcon type="users" />

                <div>
                  <h3 className="font-extrabold text-slate-800">
                    ผู้ส่งและผู้รับ
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    ข้อมูลหน่วยงานต้นทางและปลายทาง
                  </p>
                </div>
              </div>

              <div className="space-y-5 p-6">
                <div>
                  <label
                    htmlFor="from"
                    className={labelClass}
                  >
                    จากหน่วยงาน<span className="text-red-500">*</span>
                  </label>

                  <div className="flex flex-col gap-2 sm:flex-row">
  <OrganizationSelect
  options={organizations}
  value={form.from}
  placeholder="ค้นหารหัสหรือชื่อหน่วยงานผู้ส่ง..."
  onChange={(value) => {
    setForm((previous) => ({
      ...previous,
      from: value,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  }}
/>

                    <button
                      type="button"
                      onClick={() => openAddOrganization("from")}
                      className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-[#194675] transition hover:bg-blue-100"
                    >
                      + เพิ่มหน่วยงาน
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="to"
                    className={labelClass}
                  >
                    ถึงหน่วยงาน <span className="text-red-500">*</span>
                  </label>

                  <div className="flex flex-col gap-2 sm:flex-row">
<OrganizationSelect
  options={organizations}
  value={form.to}
  placeholder="ค้นหารหัสหรือชื่อหน่วยงานผู้รับ..."
  onChange={(value) => {
    setForm((previous) => ({
      ...previous,
      to: value,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  }}
/>

                    <button
                      type="button"
                      onClick={() => openAddOrganization("to")}
                      className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-[#194675] transition hover:bg-blue-100"
                    >
                      + เพิ่มหน่วยงาน
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="date"
                    className={labelClass}
                  >
                    วันที่เอกสาร <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="date"
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={updateField}
                    className={inputClass}
                    required
                  />
                </div>

                {/* MULTIPLE DEPARTMENTS */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className={labelClass}>
                      ส่งต่อไปยังแผนก
                    </label>

                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#194675]">
                      เลือกแล้ว {form.dept.length} แผนก
                    </span>
                  </div>

                  <div className="mb-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSelectAllDepartments}
                      disabled={availableDepartments.length === 0}
                      className="text-xs font-semibold text-[#194675] transition hover:underline disabled:opacity-40"
                    >
                      {allDepartmentsSelected
                        ? "ยกเลิกเลือกทั้งหมด"
                        : "เลือกทุกแผนก"}
                    </button>
                  </div>

                  <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                    {departments.length === 0 ? (
                      <p className="py-4 text-center text-sm text-slate-400">
                        ไม่พบข้อมูลแผนก
                      </p>
                    ) : availableDepartments.length === 0 ? (
                      <p className="py-4 text-center text-sm text-slate-400">
                        ไม่มีแผนกอื่นให้เลือก
                      </p>
                    ) : (
                      availableDepartments.map((department) => {
                        const checked = form.dept.includes(
                          String(department.id)
                        );

                        return (
                          <label
                            key={department.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                              checked
                                ? "border-blue-300 bg-blue-50"
                                : "border-transparent bg-white hover:border-slate-200"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) =>
                                handleDepartmentToggle(
                                  department.id,
                                  event.target.checked
                                )
                              }
                              className="h-4 w-4 accent-[#194675]"
                            />

                            <span className="text-sm font-medium text-slate-700">
                              {department.department_name}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    สามารถเลือกส่งเอกสารไปยังหลายแผนกพร้อมกันได้
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="recorder"
                    className={labelClass}
                  >
                    ผู้บันทึก
                  </label>

                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      👤
                    </span>

                    <input
                      id="recorder"
                      type="text"
                      value={
                        currentUser?.full_name ??
                        "ไม่พบข้อมูลผู้ใช้"
                      }
                      readOnly
                      className={`${inputClass} bg-slate-100 pl-11 text-slate-500`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* DOCUMENT DETAILS */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-4 border-b border-slate-100 px-6 py-5">
                <SectionIcon type="document" />

                <div>
                  <h3 className="font-extrabold text-slate-800">
                    รายละเอียดเอกสาร
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    ข้อมูลหนังสือและรายละเอียดการดำเนินการ
                  </p>
                </div>
              </div>

              <div className="space-y-5 p-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="book_number"
                      className={labelClass}
                    >
                      เลขที่หนังสือ <span className="text-red-500">*</span>
                    </label>

                    <input
                      id="book_number"
                      name="book_number"
                      type="text"
                      placeholder="ระบุเลขที่หนังสือ"
                      value={form.book_number}
                      onChange={updateField}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="document_type_id"
                      className={labelClass}
                    >
                      ประเภทเอกสาร <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="document_type_id"
                      name="document_type_id"
                      value={form.document_type_id}
                      onChange={updateField}
                      className={inputClass}
                      required
                    >
                      <option value="">
                        เลือกประเภทเอกสาร
                      </option>

                      {documentTypes.map((type) => (
                        <option
                          key={type.id}
                          value={type.id}
                        >
                          {type.type_name ??
                            type.document_type_name ??
                            `ประเภทเอกสาร ${type.id}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="subject"
                    className={labelClass}
                  >
                    เรื่อง <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="subject"
                    name="subject"
                    type="text"
                    placeholder="ระบุหัวข้อเรื่องเอกสาร"
                    value={form.subject}
                    onChange={updateField}
                    className={inputClass}
                    required
                  />
                </div>

                {/* URGENCY */}
                <div>
                  <label className={labelClass}>
                    ระดับความเร่งด่วน
                  </label>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {urgencyOptions.map((option) => (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                          form.urgency === option.value
                            ? `${option.bg} ${option.border} shadow-sm`
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="urgency"
                          value={option.value}
                          checked={form.urgency === option.value}
                          onChange={updateField}
                          className="sr-only"
                        />

                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: option.color,
                          }}
                        />

                        <span
                          style={{
                            color: option.color,
                          }}
                        >
                          {option.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* FILE UPLOAD */}
                <div>
                  <label
                    htmlFor="file"
                    className={labelClass}
                  >
                    แนบไฟล์เอกสาร
                  </label>

                  <label
                    htmlFor="file"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#f8fafc] px-5 py-7 text-center transition hover:border-[#194675] hover:bg-blue-50/50"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#194675]">
                      <svg
                        className="h-6 w-6"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"
                        />
                      </svg>
                    </div>

                    <p className="mt-3 text-sm font-bold text-slate-700">
                      {form.file
                        ? "เปลี่ยนไฟล์เอกสาร"
                        : "คลิกเพื่อเลือกไฟล์ PDF"}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      รองรับ PDF ขนาดไม่เกิน 10 MB
                    </p>

                    <input
                      id="file"
                      name="file"
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>

                  {form.file && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-red-600">
                          PDF
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-700">
                            {form.file.name}
                          </p>

                          <p className="text-xs text-slate-400">
                            {(
                              form.file.size /
                              (1024 * 1024)
                            ).toFixed(2)}{" "}
                            MB
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setForm((previous) => ({
                            ...previous,
                            file: null,
                          }));

                          const input = document.getElementById(
                            "file"
                          ) as HTMLInputElement | null;

                          if (input) {
                            input.value = "";
                          }
                        }}
                        className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        ลบไฟล์
                      </button>
                    </div>
                  )}
                </div>

                {/* ACTION */}
                <div>
                  <label
                    htmlFor="action"
                    className={labelClass}
                  >
                    การปฏิบัติ / หมายเหตุ
                  </label>

                  <button
                    id="action"
                    type="button"
                    onClick={() => setShowEditForm(true)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-[#f8fafc] p-4 text-left transition hover:border-[#194675] hover:bg-blue-50"
                  >
                    <span
                      className={`text-sm leading-6 ${
                        form.action
                          ? "text-slate-700"
                          : "text-slate-400"
                      }`}
                    >
                      {form.action ||
                        "คลิกเพื่อเพิ่มข้อมูลการปฏิบัติ"}
                    </span>

                    <span className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#194675] shadow-sm">
                      ✎ แก้ไข
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* BOTTOM ACTIONS */}
          <div className="mt-7 flex flex-col-reverse justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <p className="text-xs text-slate-400">
              <span className="text-red-500">*</span>{" "}
              จำเป็นต้องกรอกข้อมูล
            </p>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                ล้างข้อมูล
              </button>

              <button
                type="submit"
                disabled={saving || loadingOptions}
                className="rounded-xl bg-[#194675] px-8 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#142d4e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "กำลังบันทึก..."
                  : "✓ บันทึกเอกสาร"}
              </button>
            </div>
          </div>
        </form>

        <footer className="mt-10 border-t border-slate-200 py-6 text-center">
          <p className="text-xs font-semibold tracking-wider text-slate-500">
            DOCUMENT MANAGEMENT SYSTEM
          </p>

          <p className="mt-2 text-xs text-slate-400">
            ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          </p>
        </footer>
      </main>

      {/* ADD ORGANIZATION MODAL */}
      <AddOrganizationModal
        isOpen={showOrganizationModal}
        target={organizationModalTarget}
        onClose={closeOrganizationModal}
        onCreated={handleOrganizationCreated}
      />

      {/* EDIT ACTION MODAL */}
      {showEditForm && (
        <Editform
          isOpen={showEditForm}
          onClose={() => setShowEditForm(false)}
          currentData={form.action || ""}
          onSave={handleSaveClick}
        />
      )}
    </div>
  );
};

export default Insavesimple;
