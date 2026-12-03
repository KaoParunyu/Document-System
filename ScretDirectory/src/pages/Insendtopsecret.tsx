import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { Link, useLocation, useNavigate } from "react-router-dom";
import Editform from "../components/Editform";
import AddOrganizationModal, {
  type OrganizationTarget,
} from "../components/AddOrganizationModal";
import OrganizationSelect from "../components/OrganizationSelect";
import api from "../api/axios.js";

// ============================================================
// TYPES
// ============================================================

interface DocumentFormData {
  from: string;
  to: string;
  date: string;
  book_number_prefix: string;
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

interface ApiList<T> {
  data?: T[];
}

interface NextRegistrationResponse {
  registration_year: number;
  registration_number: number;
}

interface UserCandidate {
  [key: string]: unknown;
}

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

// ============================================================
// CONSTANTS
// ============================================================

// 7 = ส่งแผนก ลับมาก
// 8 = ส่งทั่วไป ลับมาก
const DEPARTMENT_SEND_METHOD_ID = 7;
const GENERAL_SEND_METHOD_ID = 8;

// เลขหลังเครื่องหมาย / จะใช้ registration_number
const BOOK_NUMBER_PREFIXES = [
  "กห 0511.1/",
  "กห 0511.2/",
  "กห 0511.3/",
  "กห 0511.4/",
];

const urgencyOptions = [
  {
    value: "ปกติ",
    label: "ปกติ",
    color: "#69748b",
    bg: "bg-slate-100",
    border: "border-slate-300",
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

// ============================================================
// HELPER FUNCTIONS
// ============================================================

const getToday = (): string => {
  const now = new Date();
  const offset = now.getTimezoneOffset();

  return new Date(now.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 10);
};

const initialForm = (): DocumentFormData => ({
  from: "",
  to: "",
  date: "",
  book_number_prefix: "",
  subject: "",
  document_type_id: "",
  urgency: "ปกติ",
  file: null,
  action: "",
  dept: [],
});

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

function collectUserCandidates(
  value: unknown,
  depth = 0
): UserCandidate[] {
  if (!value || typeof value !== "object" || depth > 3) {
    return [];
  }

  const object = value as UserCandidate;
  const result: UserCandidate[] = [object];
  const nestedKeys = [
    "user",
    "data",
    "auth",
    "profile",
    "currentUser",
    "account",
  ];

  for (const key of nestedKeys) {
    const nested = object[key];
    if (nested && typeof nested === "object") {
      result.push(...collectUserCandidates(nested, depth + 1));
    }
  }

  return result;
}

// อ่าน JWT payload เพื่อใช้แสดงข้อมูลบนหน้าเว็บเท่านั้น
function decodeTokenPayload(token: string): unknown {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function getLoggedInUser(): CurrentUser | null {
  const possibleKeys = [
    "user",
    "currentUser",
    "authUser",
    "userData",
    "auth",
    "profile",
    "userInfo",
    "loggedInUser",
  ];

  const candidates: UserCandidate[] = [];

  for (const key of possibleKeys) {
    const rawValue = localStorage.getItem(key);
    if (!rawValue) continue;

    try {
      candidates.push(...collectUserCandidates(JSON.parse(rawValue)));
    } catch {
      // ลองอ่าน key ถัดไป
    }
  }

  for (const key of ["token", "accessToken", "access_token"]) {
    const token = localStorage.getItem(key);
    if (!token) continue;

    const payload = decodeTokenPayload(token);
    if (payload) candidates.push(...collectUserCandidates(payload));
  }

  let userId: number | null = null;
  let fullName = "";
  let username: string | undefined;

  for (const candidate of candidates) {
    const parsedId = Number(
      candidate.id ?? candidate.user_id ?? candidate.userId
    );

    if (!Number.isSafeInteger(parsedId) || parsedId < 1) continue;

    const name =
      candidate.full_name ??
      candidate.fullName ??
      candidate.name ??
      candidate.username;

    if (!name) continue;

    userId = parsedId;
    fullName = String(name);
    username = candidate.username ? String(candidate.username) : undefined;
    break;
  }

  if (!userId) return null;

  let departmentId: number | null = null;

  for (const candidate of candidates) {
    const candidateId = Number(
      candidate.id ?? candidate.user_id ?? candidate.userId
    );

    if (
      Number.isSafeInteger(candidateId) &&
      candidateId > 0 &&
      candidateId !== userId
    ) {
      continue;
    }

    const department =
      candidate.department && typeof candidate.department === "object"
        ? (candidate.department as Record<string, unknown>)
        : null;

    const dept =
      candidate.dept && typeof candidate.dept === "object"
        ? (candidate.dept as Record<string, unknown>)
        : null;

    const rawDepartmentId =
      candidate.department_id ??
      candidate.departmentId ??
      candidate.dept_id ??
      department?.id ??
      dept?.id;

    if (
      rawDepartmentId === undefined ||
      rawDepartmentId === null ||
      rawDepartmentId === ""
    ) {
      continue;
    }

    const parsedDepartmentId = Number(rawDepartmentId);
    if (Number.isSafeInteger(parsedDepartmentId) && parsedDepartmentId > 0) {
      departmentId = parsedDepartmentId;
      break;
    }
  }

  // รองรับกรณีเก็บ department_id แยก key ใน localStorage
  if (departmentId === null) {
    for (const key of ["department_id", "departmentId", "dept_id"]) {
      const rawDepartmentId = localStorage.getItem(key);
      if (!rawDepartmentId) continue;

      const parsedDepartmentId = Number(rawDepartmentId);
      if (Number.isSafeInteger(parsedDepartmentId) && parsedDepartmentId > 0) {
        departmentId = parsedDepartmentId;
        break;
      }
    }
  }

  return {
    id: userId,
    full_name: fullName,
    username,
    department_id: departmentId,
  };
}

const getApiErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as ApiErrorShape).response;
    return response?.data?.message || "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์";
  }

  if (error instanceof Error) return error.message;
  return "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";
};

// ============================================================
// STYLES
// ============================================================

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#7F1D2D] focus:bg-white focus:ring-4 focus:ring-rose-50";

const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

// ============================================================
// SECTION ICON
// ============================================================

const SectionIcon = ({
  type,
}: {
  type: "users" | "document";
}) => (
  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-[#7F1D2D]">
    {type === "users" ? (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6m3-3h-6"
        />
      </svg>
    ) : (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor">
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

// ============================================================
// COMPONENT
// ============================================================

const Insendtopsecret = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // /insendtopsecret?method=7 = ส่งแผนก ลับมาก
  // /insendtopsecret?method=8 = ส่งทั่วไป ลับมาก
  const searchParams = new URLSearchParams(location.search);
  const requestedMethodId = Number(searchParams.get("method"));

  const documentMethodId =
    requestedMethodId === GENERAL_SEND_METHOD_ID
      ? GENERAL_SEND_METHOD_ID
      : DEPARTMENT_SEND_METHOD_ID;

  const isDepartmentSend = documentMethodId === DEPARTMENT_SEND_METHOD_ID;
  const pageTitle = isDepartmentSend ? "ส่งเอกสารแผนก ลับมาก" : "ส่งเอกสารทั่วไป ลับมาก";
  const backPath = "/topsecret";

  // ============================================================
  // STATE
  // ============================================================

  const [form, setForm] = useState<DocumentFormData>(initialForm);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(getLoggedInUser);

  const [registrationNumber, setRegistrationNumber] = useState(1);
  const [registrationYear, setRegistrationYear] = useState(0);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingNumber, setLoadingNumber] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showEditForm, setShowEditForm] = useState(false);

  // สถานะ Modal เพิ่มหน่วยงาน และระบุว่าจะเพิ่มให้ช่องผู้ส่งหรือผู้รับ
  const [organizationModalTarget, setOrganizationModalTarget] =
    useState<OrganizationTarget | null>(null);
  const [showOrganizationModal, setShowOrganizationModal] = useState(false);

  // ============================================================
  // USER DEPARTMENT
  // ============================================================

  const userDepartmentId = currentUser?.department_id ?? null;

  // ซ่อนแผนกของผู้ใช้เอง
  const availableDepartments = departments.filter((department) => {
    if (userDepartmentId === null) return false;
    return Number(department.id) !== Number(userDepartmentId);
  });

  // ============================================================
  // BOOK NUMBER PREVIEW
  // ============================================================

  const completeBookNumber = form.book_number_prefix
    ? `${form.book_number_prefix}${registrationNumber || ""}`
    : "";

  // ============================================================
  // ORGANIZATION MODAL HANDLERS
  // ============================================================

  const openAddOrganization = (target: OrganizationTarget) => {
    setOrganizationModalTarget(target);
    setShowOrganizationModal(true);
    setErrorMessage("");
    setSuccessMessage("");
  };

  const closeOrganizationModal = () => {
    setShowOrganizationModal(false);
    setOrganizationModalTarget(null);
  };

  // หลังบันทึกหน่วยงานสำเร็จ ให้อัปเดต Dropdown และเลือกให้ทันที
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
      `เพิ่มหน่วยงาน "${organization.organization_name}" เรียบร้อยแล้ว และเลือกเป็น${
        target === "from" ? "หน่วยงานผู้ส่ง" : "หน่วยงานผู้รับ"
      }แล้ว`
    );
  };

  // ============================================================
  // LOAD NEXT REGISTRATION NUMBER
  // ============================================================

  const loadNextRegistrationNumber = async () => {
    setLoadingNumber(true);

    try {
      const response = await api.get<NextRegistrationResponse>(
        "/documents/next-registration-number",
        {
          params: {
            document_method_id: documentMethodId,
          },
        }
      );

      const result = response.data;
      const nextNumber = Number(result.registration_number);
      const year = Number(result.registration_year);

      if (
        !Number.isSafeInteger(nextNumber) ||
        nextNumber < 1 ||
        !Number.isSafeInteger(year) ||
        year <= 0
      ) {
        throw new Error("รูปแบบเลขทะเบียนที่ได้รับจากระบบไม่ถูกต้อง");
      }

      setRegistrationNumber(nextNumber);
      setRegistrationYear(year);
    } catch (error) {
      console.error("Load registration number error:", error);
      setErrorMessage(
        `ไม่สามารถโหลดเลขทะเบียนส่งได้: ${getApiErrorMessage(error)}`
      );
    } finally {
      setLoadingNumber(false);
    }
  };

  // ============================================================
  // LOAD FORM OPTIONS
  // ============================================================

  useEffect(() => {
    let isMounted = true;

    const loadOptions = async () => {
      setLoadingOptions(true);
      setErrorMessage("");

      try {
        const [departmentResponse, organizationResponse, typeResponse] =
          await Promise.all([
            api.get("/departments"),
            api.get("/organizations"),
            api.get("/document-types"),
          ]);

        if (!isMounted) return;

        setDepartments(getArray<Department>(departmentResponse.data));
        setOrganizations(getArray<Organization>(organizationResponse.data));
        setDocumentTypes(getArray<DocumentType>(typeResponse.data));

        const loggedInUser = getLoggedInUser();
        setCurrentUser(loggedInUser);

        console.log("Logged-in user:", loggedInUser);
        console.log("User department ID:", loggedInUser?.department_id);
      } catch (error) {
        if (!isMounted) return;
        console.error("Load options error:", error);
        setErrorMessage(
          "โหลดข้อมูลหน่วยงาน แผนก หรือประเภทเอกสารไม่สำเร็จ"
        );
      } finally {
        if (isMounted) setLoadingOptions(false);
      }
    };

    void loadOptions();

    return () => {
      isMounted = false;
    };
  }, []);

  // โหลดเลขทะเบียนใหม่เมื่อเปลี่ยนประเภทการส่ง
  useEffect(() => {
    void loadNextRegistrationNumber();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentMethodId]);

  // ============================================================
  // FORM HANDLERS
  // ============================================================

  const updateField = (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleRegistrationNumberChange = (value: string) => {
    if (value === "") {
      setRegistrationNumber(0);
      setErrorMessage("");
      return;
    }

    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1) return;

    setRegistrationNumber(number);
    setErrorMessage("");
  };

  const decreaseRegistrationNumber = () => {
    setRegistrationNumber((previous) => Math.max(1, previous - 1));
    setErrorMessage("");
  };

  const increaseRegistrationNumber = () => {
    setRegistrationNumber((previous) => previous + 1);
    setErrorMessage("");
  };

  // ============================================================
  // FILE VALIDATION
  // ============================================================

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    if (!file) {
      setForm((previous) => ({ ...previous, file: null }));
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

    setForm((previous) => ({ ...previous, file }));
    setErrorMessage("");
    setSuccessMessage("");
  };

  // ============================================================
  // DEPARTMENT SELECTION
  // ============================================================

  const handleDepartmentToggle = (
    departmentId: number,
    checked: boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      dept: checked
        ? previous.dept.includes(String(departmentId))
          ? previous.dept
          : [...previous.dept, String(departmentId)]
        : previous.dept.filter((id) => id !== String(departmentId)),
    }));

    setErrorMessage("");
  };

  const handleSelectAllDepartments = () => {
    if (userDepartmentId === null) {
      setErrorMessage(
        "ไม่พบข้อมูลแผนกของผู้ใช้ กรุณาตรวจสอบข้อมูลบัญชี"
      );
      return;
    }

    const allAvailableIds = availableDepartments.map((department) =>
      String(department.id)
    );

    const alreadySelected =
      allAvailableIds.length > 0 &&
      allAvailableIds.every((id) => form.dept.includes(id));

    setForm((previous) => ({
      ...previous,
      dept: alreadySelected ? [] : allAvailableIds,
    }));

    setErrorMessage("");
  };

  const allDepartmentsSelected =
    availableDepartments.length > 0 &&
    availableDepartments.every((department) =>
      form.dept.includes(String(department.id))
    );

  // ============================================================
  // RESET FORM
  // ============================================================

  const handleCancel = () => {
    if (saving) return;

    setForm(initialForm());
    setErrorMessage("");
    setSuccessMessage("");

    const fileInput = window.document.getElementById(
      "file"
    ) as HTMLInputElement | null;

    if (fileInput) fileInput.value = "";

    void loadNextRegistrationNumber();
  };

  // ============================================================
  // EDIT ACTION
  // ============================================================

  const handleSaveAction = (newText: string) => {
    setForm((previous) => ({
      ...previous,
      action: newText,
    }));

    setShowEditForm(false);
  };

  // ============================================================
  // SUBMIT DOCUMENT
  // ============================================================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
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

    if (
      !Number.isSafeInteger(registrationNumber) ||
      registrationNumber < 1
    ) {
      setErrorMessage("กรุณาระบุเลขทะเบียนส่งให้ถูกต้อง");
      return;
    }

    if (loadingNumber || registrationYear <= 0) {
      setErrorMessage("ระบบยังโหลดเลขทะเบียนส่งไม่สำเร็จ");
      return;
    }

    if (!BOOK_NUMBER_PREFIXES.includes(form.book_number_prefix)) {
      setErrorMessage("กรุณาเลือกรูปแบบเลขที่หนังสือ");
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

    if (!form.document_type_id) {
      setErrorMessage("กรุณาเลือกประเภทเอกสาร");
      return;
    }

    const selectedDepartments = availableDepartments.filter((department) =>
      form.dept.includes(String(department.id))
    );

    if (selectedDepartments.length !== form.dept.length) {
      setErrorMessage(
        "พบข้อมูลแผนกที่เลือกไม่ถูกต้อง กรุณาเลือกแผนกใหม่"
      );
      return;
    }

    setSaving(true);

    try {
      // 1. เตรียมข้อมูลเอกสาร
      const payload = new FormData();

      payload.append("registration_number", String(registrationNumber));
      payload.append("document_date", form.date || "");

      const bookNumber = `${form.book_number_prefix}${registrationNumber}`;
      payload.append("book_number", bookNumber);
      payload.append("title", form.subject.trim());
      payload.append("document_type_id", form.document_type_id);
      payload.append("urgency", form.urgency);
      payload.append("sender_id", form.from);
      payload.append("receiver_id", form.to);
      payload.append("recorder_id", String(currentUser.id));
      payload.append("document_method_id", String(documentMethodId));
      payload.append("action", form.action);

      if (form.file) payload.append("file", form.file);

      // 2. สร้างเอกสารหลัก
      const documentResponse = await api.post("/documents", payload);
      const saved = documentResponse.data?.data;

      if (!saved?.id) {
        throw new Error(
          "บันทึกเอกสารแล้ว แต่ API ไม่ได้ส่งข้อมูลเอกสารกลับมา"
        );
      }

      const documentId = Number(saved.id);

      // 3. ส่งต่อไปยังแผนกที่เลือก (เลือกได้หลายแผนกหรือไม่เลือกก็ได้)
      if (selectedDepartments.length > 0) {
        await Promise.all(
          selectedDepartments.map((department) =>
            api.post("/document-departments", {
              document_id: documentId,
              department_id: department.id,
              remark: `ส่งไปยังแผนก${department.department_name}`,
              sent_by: currentUser.id,
            })
          )
        );
      }

      // 4. กลับไปหน้ารายการเดิม
      navigate(-1);
    } catch (error) {
      console.error("Create outgoing document error:", error);
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="min-h-screen bg-[#FDF8F9] text-slate-800">
      {/* HEADER */}
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4b101d] to-[#7F1D2D] text-white shadow-lg">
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
              <p className="text-xs font-bold tracking-[0.2em] text-[#7F1D2D]">
                TOP SECRET DOCUMENT MANAGEMENT SYSTEM
              </p>
              <h1 className="mt-1 text-xl font-extrabold text-slate-800 sm:text-2xl">
                {pageTitle}
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                แบบฟอร์มจัดทำและบันทึกเอกสารส่งออกระดับลับมาก
              </p>
            </div>
          </div>

          <Link
            to={backPath}
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
          >
            ← กลับหน้ารายการ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">
        {/* BREADCRUMB */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <Link to="/home" className="transition hover:text-[#7F1D2D]">
            หน้าหลัก
          </Link>
          <span>/</span>
          <Link to={backPath} className="transition hover:text-[#7F1D2D]">
            {pageTitle}
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#7F1D2D]">
            สร้างรายการส่งใหม่
          </span>
        </div>

        {/* PAGE INTRO */}
        <div className="mb-7">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-[#7F1D2D]" />
            <span className="text-xs font-bold tracking-widest text-[#7F1D2D]">
              TOP SECRET · NEW OUTGOING DOCUMENT
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-800">
            ลงทะเบียนส่งเอกสารลับมาก
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            กรอกรายละเอียดเอกสารและตรวจสอบเลขทะเบียนส่งก่อนบันทึก
          </p>
        </div>

        {/* REGISTRATION NUMBER */}
        <section className="mb-7 overflow-hidden rounded-2xl bg-gradient-to-r from-[#4b101d] via-[#681626] to-[#7F1D2D] p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold tracking-wide text-rose-100">
                เลขทะเบียนส่ง
              </p>
              <h3 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                {isDepartmentSend ? "ส่งแผนก ลับมาก" : "ส่งทั่วไป ลับมาก"}
              </h3>
              <p className="mt-2 text-sm text-rose-100">
                เลขทะเบียนแยกตามปีและวิธีลงทะเบียน (ลับมาก)
              </p>
              {registrationYear > 0 && (
                <p className="mt-2 text-xs text-rose-200">
                  ปีทะเบียน พ.ศ. {registrationYear}
                </p>
              )}
            </div>

            <div className="w-full max-w-md rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-rose-100">
                  เลขส่งที่ต้องการใช้
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs text-rose-50">
                  ปรับเลขได้
                </span>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={decreaseRegistrationNumber}
                  disabled={loadingNumber || registrationNumber <= 1}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/10 text-2xl font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="ลดเลขทะเบียนส่ง"
                >
                  −
                </button>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={registrationNumber || ""}
                  onChange={(event) =>
                    handleRegistrationNumberChange(event.target.value)
                  }
                  disabled={loadingNumber}
                  className="h-20 min-w-0 w-full rounded-xl border-2 border-white/30 bg-white px-3 text-center text-5xl font-extrabold tracking-wider text-[#681626] outline-none transition focus:border-rose-200 disabled:opacity-50"
                  aria-label="เลขทะเบียนส่ง"
                />

                <button
                  type="button"
                  onClick={increaseRegistrationNumber}
                  disabled={loadingNumber}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/10 text-2xl font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="เพิ่มเลขทะเบียนส่ง"
                >
                  +
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 text-xs text-rose-100">
                <span>
                  {loadingNumber
                    ? "กำลังโหลดเลขทะเบียน..."
                    : "ตรวจสอบเลขก่อนกดบันทึก"}
                </span>
                <button
                  type="button"
                  onClick={() => void loadNextRegistrationNumber()}
                  disabled={loadingNumber || saving}
                  className="font-semibold underline underline-offset-4 transition hover:text-white disabled:opacity-40"
                >
                  ใช้เลขถัดไปอัตโนมัติ
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ALERTS */}
        {loadingOptions && (
          <div
            className="mb-5 flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-[#7F1D2D]"
            role="status"
          >
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-rose-200 border-t-[#7F1D2D]" />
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
            className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            role="status"
          >
            <span>✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        {/* FORM */}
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
{/* FROM ORGANIZATION */}
<div>
  <label htmlFor="from" className={labelClass}>
    จากหน่วยงาน <span className="text-red-500">*</span>
  </label>

  <div className="flex flex-col gap-2 sm:flex-row">
    <div className="min-w-0 flex-1">
      <OrganizationSelect
        id="from"
        options={organizations}
        value={form.from}
        placeholder="ค้นหารหัสหรือชื่อหน่วยงานผู้ส่ง..."
        disabled={loadingOptions || saving}
        variant="topsecret"
        onChange={(value) => {
          setForm((previous) => ({
            ...previous,
            from: value,
          }));

          setErrorMessage("");
          setSuccessMessage("");
        }}
      />
    </div>

    <button
      type="button"
      onClick={() => openAddOrganization("from")}
      disabled={loadingOptions || saving}
      className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-[#7F1D2D] transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      + เพิ่มหน่วยงาน
    </button>
  </div>
</div>

 {/* TO ORGANIZATION */}
<div>
  <label htmlFor="to" className={labelClass}>
    ถึงหน่วยงาน <span className="text-red-500">*</span>
  </label>

  <div className="flex flex-col gap-2 sm:flex-row">
    <div className="min-w-0 flex-1">
      <OrganizationSelect
        id="to"
        options={organizations}
        value={form.to}
        placeholder="ค้นหารหัสหรือชื่อหน่วยงานผู้รับ..."
        disabled={loadingOptions || saving}
        variant="topsecret"
        onChange={(value) => {
          setForm((previous) => ({
            ...previous,
            to: value,
          }));

          setErrorMessage("");
          setSuccessMessage("");
        }}
      />
    </div>

    <button
      type="button"
      onClick={() => openAddOrganization("to")}
      disabled={loadingOptions || saving}
      className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-[#7F1D2D] transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      + เพิ่มหน่วยงาน
    </button>
  </div>
</div>
                {/* DATE */}
                <div>
                  <label htmlFor="date" className={labelClass}>
                    วันที่เอกสาร <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="date"
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={updateField}
                    className={inputClass}
                  />
                </div>

                {/* DEPARTMENT SELECTION */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <label className={labelClass}>ส่งต่อไปยังแผนก</label>
                      <p className="text-xs text-slate-400">
                        เลือกแผนกปลายทางได้หลายแผนก
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-[#7F1D2D]">
                      เลือกแล้ว {form.dept.length} แผนก
                    </span>
                  </div>

                  <div className="mb-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSelectAllDepartments}
                      disabled={
                        loadingOptions ||
                        userDepartmentId === null ||
                        availableDepartments.length === 0
                      }
                      className="text-xs font-semibold text-[#7F1D2D] transition hover:underline disabled:opacity-40"
                    >
                      {allDepartmentsSelected
                        ? "ยกเลิกเลือกทั้งหมด"
                        : "เลือกทุกแผนก"}
                    </button>
                  </div>

                  <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                    {loadingOptions ? (
                      <p className="py-4 text-center text-sm text-slate-400">
                        กำลังโหลดรายการแผนก...
                      </p>
                    ) : currentUser === null ? (
                      <p className="py-4 text-center text-sm text-red-500">
                        ไม่พบข้อมูลผู้ใช้ กรุณาเข้าสู่ระบบใหม่
                      </p>
                    ) : userDepartmentId === null ? (
                      <div className="py-4 text-center">
                        <p className="text-sm font-semibold text-red-500">
                          ไม่พบข้อมูลแผนกของผู้ใช้
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          กรุณาตรวจสอบ department_id ในข้อมูลผู้ใช้
                        </p>
                      </div>
                    ) : availableDepartments.length === 0 ? (
                      <p className="py-4 text-center text-sm text-slate-400">
                        ไม่พบแผนกอื่นให้เลือก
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
                                ? "border-rose-300 bg-rose-50"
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
                              className="h-4 w-4 accent-[#7F1D2D]"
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
                    ระบบจะไม่แสดงแผนกที่ผู้ใช้สังกัดอยู่ และสามารถไม่เลือกแผนกได้
                  </p>
                </div>

                {/* RECORDER */}
                <div>
                  <label htmlFor="recorder" className={labelClass}>
                    ผู้บันทึก
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      👤
                    </span>
                    <input
                      id="recorder"
                      type="text"
                      value={currentUser?.full_name ?? "ไม่พบข้อมูลผู้ใช้"}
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
                {/* BOOK NUMBER PREFIX */}
                <div>
                  <label htmlFor="book_number_prefix" className={labelClass}>
                    เลขที่หนังสือ <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="book_number_prefix"
                    name="book_number_prefix"
                    value={form.book_number_prefix}
                    onChange={updateField}
                    className={inputClass}
                    required
                  >
                    <option value="">เลือกรูปแบบเลขที่หนังสือ</option>
                    {BOOK_NUMBER_PREFIXES.map((prefix) => (
                      <option key={prefix} value={prefix}>
                        {prefix}
                      </option>
                    ))}
                  </select>

                  <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50 p-4">
                    <p className="text-xs font-semibold text-slate-500">
                      ตัวอย่างเลขที่หนังสือที่จะบันทึก
                    </p>
                    <p className="mt-2 break-all text-xl font-extrabold tracking-wide text-[#7F1D2D]">
                      {completeBookNumber || (
                        <span className="text-sm font-medium text-slate-400">
                          กรุณาเลือกรูปแบบเลขที่หนังสือ
                        </span>
                      )}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      เลขหลังเครื่องหมาย / จะใช้เลขส่งด้านบนโดยอัตโนมัติ
                    </p>
                  </div>
                </div>

                {/* DOCUMENT TYPE */}
                <div>
                  <label htmlFor="document_type_id" className={labelClass}>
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
                    <option value="">เลือกประเภทเอกสาร</option>
                    {documentTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.type_name ??
                          type.document_type_name ??
                          `ประเภทเอกสาร ${type.id}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* SUBJECT */}
                <div>
                  <label htmlFor="subject" className={labelClass}>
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
                  <label className={labelClass}>ระดับความเร่งด่วน</label>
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
                          style={{ backgroundColor: option.color }}
                        />
                        <span style={{ color: option.color }}>
                          {option.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* PDF UPLOAD */}
                <div>
                  <label htmlFor="file" className={labelClass}>
                    แนบไฟล์เอกสาร
                  </label>
                  <label
                    htmlFor="file"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#f8fafc] px-5 py-7 text-center transition hover:border-[#7F1D2D] hover:bg-rose-50/50"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-[#7F1D2D]">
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
                      {form.file ? "เปลี่ยนไฟล์เอกสาร" : "คลิกเพื่อเลือกไฟล์ PDF"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      รองรับ PDF ขนาดไม่เกิน 10 MB · เอกสารระดับลับมาก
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
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 p-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-red-600">
                          PDF
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-700">
                            {form.file.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {(form.file.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setForm((previous) => ({ ...previous, file: null }));
                          const input = window.document.getElementById(
                            "file"
                          ) as HTMLInputElement | null;
                          if (input) input.value = "";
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
                  <label htmlFor="action" className={labelClass}>
                    การปฏิบัติ
                  </label>
                  <button
                    id="action"
                    type="button"
                    onClick={() => setShowEditForm(true)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-[#f8fafc] p-4 text-left transition hover:border-[#7F1D2D] hover:bg-rose-50"
                  >
                    <span
                      className={`text-sm leading-6 ${
                        form.action ? "text-slate-700" : "text-slate-400"
                      }`}
                    >
                      {form.action || "คลิกเพื่อเพิ่มข้อมูลการปฏิบัติ"}
                    </span>
                    <span className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#7F1D2D] shadow-sm">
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
              <span className="text-red-500">*</span> จำเป็นต้องกรอกข้อมูล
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
                disabled={
                  saving ||
                  loadingOptions ||
                  loadingNumber ||
                  registrationNumber < 1
                }
                className="rounded-xl bg-[#7F1D2D] px-8 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#4b101d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "กำลังบันทึก..." : "✓ บันทึกเอกสารส่ง"}
              </button>
            </div>
          </div>
        </form>

        {/* FOOTER */}
        <footer className="mt-10 border-t border-slate-200 py-6 text-center">
          <p className="text-xs font-semibold tracking-wider text-slate-500">
            TOP SECRET DOCUMENT MANAGEMENT SYSTEM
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
        variant="topsecret"
      />

      {/* EDIT ACTION MODAL */}
      {showEditForm && (
        <Editform
          variant="topsecret"
          isOpen={showEditForm}
          onClose={() => setShowEditForm(false)}
          currentData={form.action || ""}
          onSave={handleSaveAction}
        />
      )}
    </div>
  );
};

export default Insendtopsecret;
