
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/Navbar";
import api from "../../api/axios.js";

// ============================================================
// TYPES
// ============================================================

type DispatchStatus = "pending" | "received" | "recalled";
type StatusFilter = "all" | DispatchStatus;
type IdType = number | string;

interface DocumentInfo {
  id: IdType;
  registration_year?: number | null;
  registration_number: number | string;
  book_number?: string | null;
  title: string;
  urgency?: string | null;
  document_date?: string | null;
  received_date?: string | null;
  document_method_id?: IdType | null;
  document_method_name?: string | null;
  sender_name?: string | null;
  receiver_name?: string | null;
  recipient_detail?: string | null;
  file_path?: string | null;
  is_deleted?: boolean;
}

interface DepartmentDispatch {
  id: IdType;
  document_id: IdType;
  department_id: IdType;
  department_name?: string | null;
  department_code?: string | null;
  status: DispatchStatus;
  sent_at: string | null;
  received_at: string | null;
  received_by?: IdType | null;
  received_by_name?: string | null;
  remark?: string | null;
  recalled_at?: string | null;
  recalled_by?: IdType | null;
  recalled_by_name?: string | null;
  recall_remark?: string | null;
  sender_department_name?: string | null;
  sender_department_code?: string | null;
  sender_name?: string | null;
  document: DocumentInfo;
}

interface InboxSummary {
  pending: number;
  received: number;
  recalled: number;
  total: number;
}

interface InboxResponse {
  data?: DepartmentDispatch[];
  dispatches?: DepartmentDispatch[];
  summary?: InboxSummary;
  message?: string;
}

// ============================================================
// CONSTANTS
// ============================================================

const ITEMS_PER_PAGE = 25;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "ทั้งหมด" },
  { value: "pending", label: "รอรับเอกสาร" },
  { value: "received", label: "รับแล้ว" },
  { value: "recalled", label: "ถูกดึงกลับ" },
];

const URGENCY_OPTIONS = [
  "ปกติ",
  "ด่วน",
  "ด่วนมาก",
  "ด่วนที่สุด",
];

const DOCUMENT_METHODS: Record<string, string> = {
  "1": "ลงรับแผนก ลับ",
  "2": "ลงรับทั่วไป ลับ",
  "3": "ส่งแผนก ลับ",
  "4": "ส่งทั่วไป ลับ",
  "5": "ลงรับแผนก ลับมาก",
  "6": "ลงรับทั่วไป ลับมาก",
  "7": "ส่งแผนก ลับมาก",
  "8": "ส่งทั่วไป ลับมาก",
};

// ============================================================
// HELPERS
// ============================================================

const getErrorMessage = (error: unknown): string => {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error
  ) {
    const response = (
      error as {
        response?: { data?: { message?: string } };
      }
    ).response;

    return (
      response?.data?.message ||
      "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์"
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";
};

const formatDate = (
  value: string | null | undefined
): string => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

// แปลงวันที่เป็น YYYY-MM-DD ตามเวลาท้องถิ่น
const getLocalDateKey = (
  value: string | null | undefined
): string => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// ใช้กับ document_date ซึ่งฐานข้อมูลอาจส่งมาเป็น YYYY-MM-DD
// โดยคงวันที่เดิมไว้ ไม่ให้ timezone ทำให้วันคลาดเคลื่อน
const getDateOnlyKey = (
  value: string | null | undefined
): string => {
  if (!value) return "";

  const match = String(value).match(/^\d{4}-\d{2}-\d{2}/);
  return match?.[0] || getLocalDateKey(value);
};

const getUrgencyStyle = (
  urgency: string | null | undefined
): string => {
  const value = String(urgency || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  if (
    ["most_urgent", "highest", "ด่วนที่สุด"].includes(value)
  ) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  if (
    ["very_urgent", "veryurgent", "ด่วนมาก"].includes(value)
  ) {
    return "border-orange-200 bg-orange-50 text-orange-700";
  }

  if (["urgent", "ด่วน"].includes(value)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-600";
};

const getStatusLabel = (
  status: DispatchStatus
): string => {
  if (status === "pending") return "รอรับเอกสาร";
  if (status === "received") return "รับเอกสารแล้ว";
  return "ถูกดึงกลับ";
};

const getStatusClass = (
  status: DispatchStatus
): string => {
  if (status === "pending") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  if (status === "received") {
    return "border-green-200 bg-green-50 text-green-700";
  }

  return "border-red-200 bg-red-50 text-red-700";
};

const getDocumentMethodLabel = (
  document: DocumentInfo
): string => {
  if (document.document_method_name) {
    return document.document_method_name;
  }

  const methodId = String(document.document_method_id || "");

  return DOCUMENT_METHODS[methodId] || "ไม่ระบุวิธีรับ/ส่ง";
};

// ============================================================
// NORMALIZE API RESPONSE
// รองรับข้อมูลทั้งแบบ nested และ flatten
// ============================================================

const normalizeDispatch = (
  value: unknown
): DepartmentDispatch[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;

      const nestedDocument =
        (row.document as Record<string, unknown> | undefined) ||
        (row.documents as Record<string, unknown> | undefined) ||
        {};

      const document = {
        ...nestedDocument,

        id: nestedDocument.id ?? row.document_id,

        registration_year:
          nestedDocument.registration_year ??
          row.registration_year,

        registration_number:
          nestedDocument.registration_number ??
          row.registration_number,

        book_number:
          nestedDocument.book_number ??
          row.book_number,

        title:
          nestedDocument.title ??
          row.title ??
          "ไม่ระบุชื่อเรื่อง",

        urgency:
          nestedDocument.urgency ??
          row.urgency,

        document_date:
          nestedDocument.document_date ??
          row.document_date,

        received_date:
          nestedDocument.received_date ??
          row.document_received_date,

        document_method_id:
          nestedDocument.document_method_id ??
          row.document_method_id,

        document_method_name:
          nestedDocument.document_method_name ??
          row.document_method_name,

        sender_name:
          nestedDocument.sender_name ??
          row.document_sender_name ??
          row.sender_name,

        receiver_name:
          nestedDocument.receiver_name ??
          row.document_receiver_name ??
          row.receiver_name,

        recipient_detail:
          nestedDocument.recipient_detail ??
          row.recipient_detail,

        file_path:
          nestedDocument.file_path ??
          row.file_path,

        is_deleted:
          nestedDocument.is_deleted ??
          row.is_deleted,
      } as unknown as DocumentInfo;

      return {
        ...row,

        id: row.id as IdType,

        document_id: (
          row.document_id ?? document.id
        ) as IdType,

        department_id: row.department_id as IdType,

        department_name:
          (row.department_name as string | null) ?? null,

        department_code:
          (row.department_code as string | null) ?? null,

        status: row.status as DispatchStatus,

        sent_at:
          (row.sent_at as string | null) ?? null,

        received_at:
          (row.received_at as string | null) ?? null,

        received_by:
          (row.received_by as IdType | null) ?? null,

        received_by_name:
          (row.received_by_name as string | null) ?? null,

        remark:
          (row.remark as string | null) ?? null,

        recalled_at:
          (row.recalled_at as string | null) ?? null,

        recalled_by:
          (row.recalled_by as IdType | null) ?? null,

        recalled_by_name:
          (row.recalled_by_name as string | null) ?? null,

        recall_remark:
          (row.recall_remark as string | null) ?? null,

        sender_department_name:
          (row.sender_department_name as string | null) ??
          (row.source_department_name as string | null) ??
          null,

        sender_department_code:
          (row.sender_department_code as string | null) ??
          (row.source_department_code as string | null) ??
          null,

        sender_name:
          (row.sender_name as string | null) ?? null,

        document,
      } as DepartmentDispatch;
    })
    .filter(
      (item): item is DepartmentDispatch => item !== null
    )
    .filter((item) => {
      return (
        item.document_id !== undefined &&
        item.document_id !== null &&
        ["pending", "received", "recalled"].includes(item.status)
      );
    });
};

// ============================================================
// COMPONENT
// ============================================================

export default function D4() {
  // ข้อมูลทั้งหมดที่ Backend ส่งมา
  const [dispatches, setDispatches] = useState<
    DepartmentDispatch[]
  >([]);

  const [summary, setSummary] = useState<InboxSummary>({
    pending: 0,
    received: 0,
    recalled: 0,
    total: 0,
  });

  // Filters
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // ตัวกรองเพิ่มเติม
  const [methodFilter, setMethodFilter] = useState("all");
  const [registrationYearFilter, setRegistrationYearFilter] =
    useState("all");
  const [senderFilter, setSenderFilter] = useState("all");
  const [registrationNoFrom, setRegistrationNoFrom] = useState("");
  const [registrationNoTo, setRegistrationNoTo] = useState("");

  // ช่วงวันที่ส่งเอกสาร
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // ช่วงวันที่หนังสือ
  const [documentDateFrom, setDocumentDateFrom] = useState("");
  const [documentDateTo, setDocumentDateTo] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // UI states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [receivingId, setReceivingId] =
    useState<IdType | null>(null);

  const [openingFileId, setOpeningFileId] =
    useState<IdType | null>(null);

  const [selectedDispatch, setSelectedDispatch] =
    useState<DepartmentDispatch | null>(null);

  // ==========================================================
  // LOAD INBOX
  //
  // ดึงเอกสารทั้งหมดของแผนกที่ Login อยู่
  // ไม่ส่ง document_method_id
  // ไม่ส่ง status
  // ไม่ส่ง search
  // ไม่ส่ง pagination
  //
  // เพราะ Frontend จะกรองข้อมูลเอง
  // ==========================================================

  const fetchInbox = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<InboxResponse>(
        "/document-departments/inbox"
      );

      const body = response.data;

      const rows = normalizeDispatch(
        body?.data ?? body?.dispatches
      );

      setDispatches(rows);

      // สรุปจำนวนทั้งหมดจากข้อมูลที่ได้รับ
      // ไม่ขึ้นอยู่กับตัวกรองที่ผู้ใช้เลือก
      const nextSummary: InboxSummary = {
        pending: rows.filter(
          (item) => item.status === "pending"
        ).length,

        received: rows.filter(
          (item) => item.status === "received"
        ).length,

        recalled: rows.filter(
          (item) => item.status === "recalled"
        ).length,

        total: rows.length,
      };

      setSummary(nextSummary);
    } catch (err) {
      console.error(
        "Load department inbox error:",
        err
      );

      setDispatches([]);

      setSummary({
        pending: 0,
        received: 0,
        recalled: 0,
        total: 0,
      });

      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInbox();
  }, [fetchInbox, refreshKey]);

  // ==========================================================
  // FILTER OPTIONS
  // สร้างตัวเลือกจากข้อมูลจริงที่ Backend ส่งมา
  // ==========================================================

  const availableYears = useMemo(() => {
    return Array.from(
      new Set<number>(
        dispatches
          .map((item) => Number(item.document.registration_year))
          .filter((year): year is number =>
            Number.isSafeInteger(year) && year > 0
          )
      )
    ).sort((a, b) => b - a);
  }, [dispatches]);

  const availableSenders = useMemo(() => {
    return Array.from(
      new Set<string>(
        dispatches
          .map((item) =>
            String(
              item.sender_department_name ||
              item.sender_name ||
              ""
            ).trim()
          )
          .filter((sender) => sender.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b, "th"));
  }, [dispatches]);

  // ==========================================================
  // FILTER DATA IN FRONTEND
  //
  // กรองสถานะ
  // ค้นหาเลขทะเบียน เลขหนังสือ เรื่อง และต้นทาง
  // กรองความเร่งด่วน
  // กรองวันที่ส่ง
  //
  // ไม่มีการกรอง document_method_id
  // ==========================================================

  const filteredDispatches = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase();

    return dispatches.filter((dispatch) => {
      const document = dispatch.document;

      // 1. สถานะ
      if (
        statusFilter !== "all" &&
        dispatch.status !== statusFilter
      ) {
        return false;
      }

      // 2. วิธีรับ/ส่งเอกสาร (ครบทั้ง 8 วิธี)
      if (
        methodFilter !== "all" &&
        String(document.document_method_id ?? "") !== methodFilter
      ) {
        return false;
      }

      // 3. ปีทะเบียน
      if (
        registrationYearFilter !== "all" &&
        String(document.registration_year ?? "") !== registrationYearFilter
      ) {
        return false;
      }

      // 4. แผนกต้นทาง
      const senderDepartment = String(
        dispatch.sender_department_name ||
        dispatch.sender_name ||
        ""
      ).trim();

      if (
        senderFilter !== "all" &&
        senderDepartment !== senderFilter
      ) {
        return false;
      }

      // 5. ความเร่งด่วน
      if (
        urgencyFilter &&
        String(document.urgency || "ปกติ") !== urgencyFilter
      ) {
        return false;
      }

      // 6. ช่วงเลขทะเบียน
      const registrationNumber = Number(document.registration_number);

      if (registrationNoFrom !== "") {
        const from = Number(registrationNoFrom);
        if (
          !Number.isFinite(registrationNumber) ||
          registrationNumber < from
        ) {
          return false;
        }
      }

      if (registrationNoTo !== "") {
        const to = Number(registrationNoTo);
        if (
          !Number.isFinite(registrationNumber) ||
          registrationNumber > to
        ) {
          return false;
        }
      }

      // 7. ช่วงวันที่ส่งเอกสาร
      const sentDate = getLocalDateKey(dispatch.sent_at);

      if (dateFrom && (!sentDate || sentDate < dateFrom)) {
        return false;
      }

      if (dateTo && (!sentDate || sentDate > dateTo)) {
        return false;
      }

      // 8. ช่วงวันที่หนังสือ
      const documentDate = getDateOnlyKey(document.document_date);

      if (
        documentDateFrom &&
        (!documentDate || documentDate < documentDateFrom)
      ) {
        return false;
      }

      if (
        documentDateTo &&
        (!documentDate || documentDate > documentDateTo)
      ) {
        return false;
      }

      // 9. ค้นหาข้อความ
      if (keyword) {
        const searchableValues = [
          document.registration_number,
          document.registration_year,
          document.book_number,
          document.title,
          document.sender_name,
          document.receiver_name,
          document.document_date,
          getDocumentMethodLabel(document),
          senderDepartment,
          dispatch.sender_department_code,
          dispatch.sender_name,
          dispatch.remark,
        ];

        const matched = searchableValues.some((value) =>
          String(value ?? "")
            .toLocaleLowerCase()
            .includes(keyword)
        );

        if (!matched) {
          return false;
        }
      }

      return true;
    });
  }, [
    dispatches,
    statusFilter,
    methodFilter,
    registrationYearFilter,
    senderFilter,
    search,
    urgencyFilter,
    registrationNoFrom,
    registrationNoTo,
    dateFrom,
    dateTo,
    documentDateFrom,
    documentDateTo,
  ]);

  // ==========================================================
  // PAGINATION IN FRONTEND
  // ==========================================================

  const totalItems = filteredDispatches.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / ITEMS_PER_PAGE)
  );

  // หากกรองแล้วหน้าปัจจุบันเกินจำนวนหน้า ให้กลับหน้าสุดท้าย
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedDispatches = useMemo(() => {
    const startIndex =
      (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredDispatches.slice(
      startIndex,
      startIndex + ITEMS_PER_PAGE
    );
  }, [filteredDispatches, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];

    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);

    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }

    return pages;
  }, [currentPage, totalPages]);

  const visibleRange = useMemo(() => {
    const start =
      totalItems === 0
        ? 0
        : (currentPage - 1) * ITEMS_PER_PAGE + 1;

    const end = Math.min(
      currentPage * ITEMS_PER_PAGE,
      totalItems
    );

    return { start, end };
  }, [currentPage, totalItems]);

  // จำนวนเงื่อนไขที่กำลังใช้งาน แสดงบนปุ่มเปิดตัวกรอง
  const activeFilterCount = [
    statusFilter !== "all",
    Boolean(search.trim()),
    methodFilter !== "all",
    registrationYearFilter !== "all",
    senderFilter !== "all",
    Boolean(urgencyFilter),
    Boolean(registrationNoFrom),
    Boolean(registrationNoTo),
    Boolean(dateFrom),
    Boolean(dateTo),
    Boolean(documentDateFrom),
    Boolean(documentDateTo),
  ].filter(Boolean).length;

  // ==========================================================
  // FILTER ACTIONS
  // ==========================================================

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setUrgencyFilter("");

    setMethodFilter("all");
    setRegistrationYearFilter("all");
    setSenderFilter("all");

    setRegistrationNoFrom("");
    setRegistrationNoTo("");

    setDateFrom("");
    setDateTo("");
    setDocumentDateFrom("");
    setDocumentDateTo("");

    setCurrentPage(1);
  };

  // ==========================================================
  // RECEIVE DOCUMENT
  //
  // ต้องรับก่อนถึงจะเปิด PDF ได้
  // ==========================================================

  const handleReceive = async (
    dispatch: DepartmentDispatch
  ) => {
    if (
      dispatch.status !== "pending" ||
      receivingId !== null
    ) {
      return;
    }

    const confirmed = window.confirm(
      `ยืนยันรับเอกสารเลขทะเบียน ${
        dispatch.document.registration_number
      } จาก ${
        dispatch.sender_department_name ||
        "แผนกต้นทาง"
      } ใช่หรือไม่?\n\n` +
        "หลังจากยืนยันรับแล้ว จึงจะสามารถเปิดไฟล์ PDF ได้"
    );

    if (!confirmed) {
      return;
    }

    try {
      setReceivingId(dispatch.id);

      await api.patch(
        `/document-departments/${dispatch.id}/receive`,
        {}
      );

      setSelectedDispatch(null);

      // โหลดสถานะล่าสุดจาก Backend
      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      console.error(
        "Receive document error:",
        err
      );

      alert(getErrorMessage(err));
    } finally {
      setReceivingId(null);
    }
  };

  // ==========================================================
  // OPEN PDF
  //
  // สำคัญ:
  // pending = ห้ามเปิด
  // received = เปิดได้
  // recalled = ห้ามเปิด
  //
  // Backend ต้องตรวจสอบสิทธิ์ซ้ำด้วย
  // ==========================================================

  const handleOpenPdf = async (
    dispatch: DepartmentDispatch
  ) => {
    // ป้องกันการเรียกฟังก์ชันเปิด PDF ก่อนรับเอกสาร
    if (dispatch.status !== "received") {
      if (dispatch.status === "pending") {
        alert(
          "กรุณายืนยันรับเอกสารก่อน จึงจะสามารถเปิด PDF ได้"
        );
      } else {
        alert(
          "เอกสารถูกดึงกลับแล้ว ไม่สามารถเปิด PDF ได้"
        );
      }

      return;
    }

    if (dispatch.document.is_deleted) {
      alert("เอกสารนี้ถูกลบแล้ว ไม่สามารถเปิดไฟล์ได้");
      return;
    }

    const documentId =
      dispatch.document?.id ?? dispatch.document_id;

    if (!documentId) {
      alert("ไม่พบรหัสเอกสารสำหรับเปิดไฟล์");
      return;
    }

    if (!dispatch.document.file_path) {
      alert("เอกสารนี้ไม่มีไฟล์ PDF แนบอยู่");
      return;
    }

    // เปิดแท็บใหม่ก่อน await เพื่อป้องกัน Browser บล็อก Popup
    const newWindow = window.open(
      "about:blank",
      "_blank"
    );

    if (!newWindow) {
      alert(
        "เบราว์เซอร์ปิดกั้นหน้าต่างใหม่ กรุณาอนุญาต Pop-up แล้วลองอีกครั้ง"
      );

      return;
    }

    try {
      setOpeningFileId(dispatch.id);

      const response = await api.get(
        `/documents/${documentId}/file`,
        {
          responseType: "blob",
        }
      );

      const fileBlob = new Blob(
        [response.data],
        {
          type: "application/pdf",
        }
      );

      const fileUrl = window.URL.createObjectURL(fileBlob);

      newWindow.location.href = fileUrl;

      window.setTimeout(() => {
        window.URL.revokeObjectURL(fileUrl);
      }, 120000);
    } catch (err) {
      newWindow.close();

      console.error(
        "Open document PDF error:",
        err
      );

      alert(getErrorMessage(err));
    } finally {
      setOpeningFileId(null);
    }
  };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar />

      {/* HEADER */}
      <header className="bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978] text-white shadow-lg">
        <div className="mx-auto max-w-[1500px] px-5 py-9 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-widest text-blue-200">
                <span>DOCUMENT MANAGEMENT SYSTEM</span>

                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 tracking-normal">
                  TECHNICAL INSPECTION
                </span>
              </div>

              <h1 className="text-2xl font-extrabold sm:text-3xl">
                กล่องรับเอกสาร — กองตรวจทางเทคนิค
              </h1>

              <p className="mt-2 text-sm text-blue-100">
                ตรวจสอบ รับเอกสาร และติดตามประวัติการส่งต่อมายังแผนก
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-8">
        {/* BREADCRUMB */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <Link
            to="/home"
            className="transition hover:text-blue-700"
          >
            หน้าหลัก
          </Link>



          <span>/</span>

          <span className="font-semibold text-blue-800">
            กล่องรับเอกสาร
          </span>
        </div>

        {/* PAGE HEADING */}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-blue-700" />

              <span className="text-xs font-bold tracking-widest text-blue-700">
                DEPARTMENT INBOX
              </span>
            </div>

            <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">
              รายการเอกสารที่ส่งมายังแผนก
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              แสดงเอกสารทุกประเภทที่ส่งมายังกองตรวจทางเทคนิค
              โดยอ้างอิงแผนกของผู้ใช้งานที่เข้าสู่ระบบ
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setRefreshKey((previous) => previous + 1)
            }
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>↻</span>
            รีเฟรชรายการ
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <section className="mb-7 grid gap-4 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setCurrentPage(1);
            }}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              statusFilter === "all"
                ? "border-blue-400 ring-2 ring-blue-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  เอกสารทั้งหมด
                </p>

                <p className="mt-2 text-3xl font-extrabold text-blue-700">
                  {summary.total.toLocaleString("th-TH")}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  ทุกวิธีรับและส่งเอกสาร
                </p>
              </div>

              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
                📁
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("pending");
              setCurrentPage(1);
            }}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              statusFilter === "pending"
                ? "border-amber-400 ring-2 ring-amber-100"
                : "border-amber-100"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  รอรับเอกสาร
                </p>

                <p className="mt-2 text-3xl font-extrabold text-amber-600">
                  {summary.pending.toLocaleString("th-TH")}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  ต้องยืนยันรับก่อนเปิด PDF
                </p>
              </div>

              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-2xl">
                📥
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("received");
              setCurrentPage(1);
            }}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              statusFilter === "received"
                ? "border-green-400 ring-2 ring-green-100"
                : "border-green-100"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  รับแล้ว
                </p>

                <p className="mt-2 text-3xl font-extrabold text-green-700">
                  {summary.received.toLocaleString("th-TH")}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  สามารถเปิด PDF ได้
                </p>
              </div>

              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-2xl">
                ✅
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("recalled");
              setCurrentPage(1);
            }}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              statusFilter === "recalled"
                ? "border-red-400 ring-2 ring-red-100"
                : "border-red-100"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  ถูกดึงกลับ
                </p>

                <p className="mt-2 text-3xl font-extrabold text-red-700">
                  {summary.recalled.toLocaleString("th-TH")}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  ไม่สามารถเปิด PDF ได้
                </p>
              </div>

              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-2xl">
                ↩️
              </span>
            </div>
          </button>
        </section>

        {/* INBOX TABLE */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#193b62]">
                  รายการเอกสารที่ส่งมายังแผนก
                </h3>

                <p className="mt-1 text-xs text-slate-400">
                  ค้นหา กรองสถานะ ตรวจสอบประเภท และติดตามประวัติการรับเอกสาร
                </p>
              </div>

              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#1b4775]">
                เอกสารทุกประเภท · ทุกวิธีรับ/ส่ง
              </span>
            </div>

            {/* FILTER TOGGLE */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-slate-500">
                {activeFilterCount > 0 ? (
                  <span>กำลังใช้ตัวกรอง {activeFilterCount} เงื่อนไข · พบ {totalItems.toLocaleString("th-TH")} รายการ</span>
                ) : (
                  <span>ยังไม่ได้เลือกตัวกรองเพิ่มเติม</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFilters((current) => !current)}
                aria-expanded={showFilters}
                aria-controls="d4-filter-panel"
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold shadow-sm transition ${
                  showFilters
                    ? "border-blue-700 bg-[#193b62] text-white hover:bg-[#142d4e]"
                    : "border-blue-200 bg-blue-50 text-[#1b4775] hover:border-blue-300 hover:bg-blue-100"
                }`}
              >
                <span aria-hidden="true">⚙</span>
                {showFilters ? "ซ่อนตัวกรอง" : "แสดงตัวกรอง"}
                {activeFilterCount > 0 && (
                  <span className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs ${
                    showFilters
                      ? "bg-white/15 text-white"
                      : "bg-blue-700 text-white"
                  }`}>
                    {activeFilterCount}
                  </span>
                )}
                <span className={`text-base transition-transform ${showFilters ? "rotate-180" : ""}`} aria-hidden="true">⌄</span>
              </button>
            </div>

            {showFilters && (
              <div id="d4-filter-panel" className="mt-5 space-y-5">
            {/* STATUS TABS */}
            <div className="mt-5 flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(option.value);
                    setCurrentPage(1);
                  }}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    statusFilter === option.value
                      ? "bg-[#193b62] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {/* SEARCH */}
            <div className="mt-6">
              <label
                htmlFor="d4-document-search"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                ค้นหาเอกสาร
              </label>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  🔍
                </span>

                <input
                  id="d4-document-search"
                  type="text"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหาเลขทะเบียน เลขหนังสือ ชื่อเรื่อง แผนกต้นทาง หรือวิธีรับ/ส่ง..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>
            </div>

            {/* ADVANCED FILTERS */}
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
              {/* FILTER HEADER */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-slate-800">
                    ตัวกรองรายละเอียด
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    เลือกเงื่อนไขเพื่อค้นหาเอกสารให้ตรงกับความต้องการ
                  </p>
                </div>

                <span className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                  {[
                    methodFilter !== "all",
                    registrationYearFilter !== "all",
                    senderFilter !== "all",
                    Boolean(urgencyFilter),
                    registrationNoFrom !== "",
                    registrationNoTo !== "",
                    Boolean(dateFrom),
                    Boolean(dateTo),
                    Boolean(documentDateFrom),
                    Boolean(documentDateTo),
                  ].filter(Boolean).length} เงื่อนไขเพิ่มเติม
                </span>
              </div>

              {/* DOCUMENT INFORMATION */}
              <div className="mt-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-5 w-1 rounded-full bg-blue-600" />
                  <h5 className="text-sm font-bold text-slate-700">
                    ข้อมูลเอกสาร
                  </h5>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* METHOD */}
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-method-filter"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      วิธีรับ/ส่งเอกสาร
                    </label>
                    <select
                      id="d4-method-filter"
                      value={methodFilter}
                      onChange={(event) => {
                        setMethodFilter(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    >
                      <option value="all">ทุกวิธีรับ/ส่ง</option>
                      {Object.entries(DOCUMENT_METHODS).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* REGISTRATION YEAR */}
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-year-filter"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      ปีทะเบียน
                    </label>
                    <select
                      id="d4-year-filter"
                      value={registrationYearFilter}
                      onChange={(event) => {
                        setRegistrationYearFilter(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    >
                      <option value="all">ทุกปีทะเบียน</option>
                      {availableYears.map((year) => (
                        <option key={year} value={String(year)}>
                          พ.ศ. {year}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* SENDER DEPARTMENT */}
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-sender-filter"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      แผนกต้นทาง
                    </label>
                    <select
                      id="d4-sender-filter"
                      value={senderFilter}
                      onChange={(event) => {
                        setSenderFilter(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    >
                      <option value="all">ทุกแผนกต้นทาง</option>
                      {availableSenders.map((sender) => (
                        <option key={sender} value={sender}>
                          {sender}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* URGENCY */}
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-urgency-filter"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      ระดับความเร่งด่วน
                    </label>
                    <select
                      id="d4-urgency-filter"
                      value={urgencyFilter}
                      onChange={(event) => {
                        setUrgencyFilter(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    >
                      <option value="">ทุกระดับความเร่งด่วน</option>
                      {URGENCY_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* REGISTRATION NUMBER RANGE */}
              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-5 w-1 rounded-full bg-indigo-500" />
                  <h5 className="text-sm font-bold text-slate-700">
                    ช่วงเลขทะเบียน
                  </h5>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-registration-from"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      เลขทะเบียนตั้งแต่
                    </label>
                    <input
                      id="d4-registration-from"
                      type="number"
                      min="1"
                      value={registrationNoFrom}
                      onChange={(event) => {
                        setRegistrationNoFrom(event.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="เช่น 1"
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="d4-registration-to"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      เลขทะเบียนถึง
                    </label>
                    <input
                      id="d4-registration-to"
                      type="number"
                      min={registrationNoFrom || 1}
                      value={registrationNoTo}
                      onChange={(event) => {
                        setRegistrationNoTo(event.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="เช่น 100"
                      className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>
                </div>
              </div>

              {/* SENT DATE RANGE */}
              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-5 w-1 rounded-full bg-emerald-500" />
                  <h5 className="text-sm font-bold text-slate-700">
                    วันที่ส่งเอกสาร
                  </h5>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-sent-date-from"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      วันที่ส่งตั้งแต่
                    </label>
                    <input
                      id="d4-sent-date-from"
                      type="date"
                      value={dateFrom}
                      max={dateTo || undefined}
                      onChange={(event) => {
                        setDateFrom(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="block h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="d4-sent-date-to"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      วันที่ส่งถึง
                    </label>
                    <input
                      id="d4-sent-date-to"
                      type="date"
                      value={dateTo}
                      min={dateFrom || undefined}
                      onChange={(event) => {
                        setDateTo(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="block h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>
                </div>
              </div>

              {/* DOCUMENT DATE RANGE */}
              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-5 w-1 rounded-full bg-orange-500" />
                  <h5 className="text-sm font-bold text-slate-700">
                    วันที่หนังสือ
                  </h5>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="d4-document-date-from"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      วันที่หนังสือตั้งแต่
                    </label>
                    <input
                      id="d4-document-date-from"
                      type="date"
                      value={documentDateFrom}
                      max={documentDateTo || undefined}
                      onChange={(event) => {
                        setDocumentDateFrom(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="block h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="d4-document-date-to"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      วันที่หนังสือถึง
                    </label>
                    <input
                      id="d4-document-date-to"
                      type="date"
                      value={documentDateTo}
                      min={documentDateFrom || undefined}
                      onChange={(event) => {
                        setDocumentDateTo(event.target.value);
                        setCurrentPage(1);
                      }}
                      className="block h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </div>
                </div>
              </div>

              {/* CLEAR FILTERS */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                <p className="text-xs text-slate-500">
                  ตัวกรองทำงานจากข้อมูลที่โหลดมา โดยไม่เปลี่ยนแปลงข้อมูลในฐานข้อมูล
                </p>

                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <span>↺</span>
                  ล้างตัวกรองทั้งหมด
                </button>
              </div>
            </div>
              </div>
            )}
          </div>

          {/* ERROR */}
          {error && (
            <div className="m-5 rounded-xl border border-red-200 bg-red-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-red-700">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setRefreshKey((previous) => previous + 1)
                  }
                  className="rounded-lg bg-red-100 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-200"
                >
                  ลองอีกครั้ง
                </button>
              </div>
            </div>
          )}

          {/* LOADING */}
          {loading ? (
            <div className="py-20 text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-700" />

              <p className="mt-4 text-sm text-slate-500">
                กำลังโหลดรายการเอกสาร...
              </p>
            </div>
          ) : !error && filteredDispatches.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl">
                📂
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-700">
                ไม่พบรายการเอกสาร
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                {dispatches.length === 0
                  ? "ยังไม่มีเอกสารถูกส่งมายังแผนก"
                  : "ไม่พบเอกสารที่ตรงกับตัวกรองที่เลือก"}
              </p>
            </div>
          ) : !error ? (
            <>
              {/* TABLE */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1350px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[#193b62] text-xs font-bold tracking-wide text-white">
                      <th className="whitespace-nowrap px-4 py-4">
                        เลขทะเบียน
                      </th>

                      <th className="whitespace-nowrap px-4 py-4">
                        เลขที่หนังสือ
                      </th>

                      <th className="min-w-[150px] px-4 py-4">
                        วิธีรับ/ส่ง
                      </th>

                      <th className="min-w-[160px] px-4 py-4">
                        ต้นทาง
                      </th>

                      <th className="min-w-[250px] px-4 py-4">
                        เรื่อง
                      </th>

                      <th className="whitespace-nowrap px-4 py-4">
                        วันที่ส่ง
                      </th>

                      <th className="whitespace-nowrap px-4 py-4">
                        ความเร่งด่วน
                      </th>

                      <th className="whitespace-nowrap px-4 py-4">
                        สถานะ / ประวัติ
                      </th>

                      <th className="whitespace-nowrap px-4 py-4 text-center">
                        จัดการ
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {paginatedDispatches.map(
                      (dispatch, index) => {
                        const document = dispatch.document;
                        const status = dispatch.status;

                        const senderDepartment =
                          dispatch.sender_department_name ||
                          dispatch.sender_name ||
                          "ไม่ระบุแผนกต้นทาง";

                        const canOpenPdf =
                          status === "received" &&
                          Boolean(document.file_path) &&
                          !document.is_deleted;

                        return (
                          <tr
                            key={dispatch.id}
                            className={`transition-colors ${
                              status === "recalled"
                                ? "bg-red-50/50"
                                : index % 2 === 0
                                  ? "bg-white hover:bg-blue-50/60"
                                  : "bg-slate-50/40 hover:bg-blue-50/60"
                            }`}
                          >
                            {/* REGISTRATION NUMBER */}
                            <td className="whitespace-nowrap px-4 py-4">
                              <span className="inline-flex min-w-12 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 font-extrabold text-[#1b4775]">
                                {document.registration_number ?? "-"}
                              </span>

                              {document.registration_year && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  ปี {document.registration_year}
                                </p>
                              )}
                            </td>

                            {/* BOOK NUMBER */}
                            <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-600">
                              {document.book_number || "-"}
                            </td>

                            {/* DOCUMENT METHOD */}
                            <td className="px-4 py-4">
                              <span className="inline-flex max-w-[180px] rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs font-semibold leading-5 text-indigo-700">
                                {getDocumentMethodLabel(document)}
                              </span>
                            </td>

                            {/* SENDER */}
                            <td className="px-4 py-4">
                              <p className="font-semibold text-slate-700">
                                {senderDepartment}
                              </p>

                              {dispatch.sender_department_code && (
                                <p className="mt-1 text-xs text-slate-400">
                                  รหัส {dispatch.sender_department_code}
                                </p>
                              )}
                            </td>

                            {/* TITLE */}
                            <td className="px-4 py-4">
                              <p className="max-w-[320px] font-semibold leading-6 text-slate-800">
                                {document.title}
                              </p>

                              {dispatch.remark && (
                                <p className="mt-1 max-w-[320px] whitespace-pre-wrap text-xs text-slate-500">
                                  รายละเอียดส่ง: {dispatch.remark}
                                </p>
                              )}
                            </td>

                            {/* SENT DATE */}
                            <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                              {formatDate(dispatch.sent_at)}
                            </td>

                            {/* URGENCY */}
                            <td className="whitespace-nowrap px-4 py-4">
                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getUrgencyStyle(
                                  document.urgency
                                )}`}
                              >
                                {document.urgency || "ปกติ"}
                              </span>
                            </td>

                            {/* STATUS */}
                            <td className="px-4 py-4">
                              <div className="min-w-[175px] space-y-2">
                                <span
                                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusClass(
                                    status
                                  )}`}
                                >
                                  {getStatusLabel(status)}
                                </span>

                                {status === "received" && (
                                  <div className="text-xs leading-5 text-slate-500">
                                    <p>
                                      ผู้รับ: {dispatch.received_by_name || "-"}
                                    </p>

                                    <p>
                                      วันที่รับ: {formatDate(dispatch.received_at)}
                                    </p>
                                  </div>
                                )}

                                {status === "recalled" && (
                                  <div className="text-xs leading-5 text-red-600">
                                    <p>
                                      ผู้ดึงกลับ: {dispatch.recalled_by_name || "-"}
                                    </p>

                                    <p>
                                      วันที่ดึงกลับ: {formatDate(dispatch.recalled_at)}
                                    </p>

                                    {dispatch.recall_remark && (
                                      <p className="max-w-[190px] whitespace-pre-wrap">
                                        เหตุผล: {dispatch.recall_remark}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {status === "pending" && (
                                  <p className="text-xs text-amber-600">
                                    ต้องยืนยันรับก่อนเปิด PDF
                                  </p>
                                )}
                              </div>
                            </td>

                            {/* ACTIONS */}
                            <td className="px-4 py-4">
                              <div className="flex min-w-[155px] flex-col gap-2">
                                <Link
                                  to={`/documents/${
                                    document.id ?? dispatch.document_id
                                  }`}
                                  className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#1b4775] transition hover:bg-[#193b62] hover:text-white"
                                >
                                  ดูรายละเอียด
                                </Link>

                                {/* เปิด PDF ได้เฉพาะ received */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleOpenPdf(dispatch)
                                  }
                                  disabled={
                                    !canOpenPdf ||
                                    openingFileId === dispatch.id
                                  }
                                  title={
                                    status === "pending"
                                      ? "กรุณายืนยันรับเอกสารก่อน"
                                      : status === "recalled"
                                        ? "เอกสารถูกดึงกลับแล้ว"
                                        : !document.file_path
                                          ? "ไม่มีไฟล์ PDF"
                                          : document.is_deleted
                                            ? "เอกสารถูกลบแล้ว"
                                            : "เปิดไฟล์ PDF"
                                  }
                                  className={`inline-flex items-center justify-center rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    canOpenPdf
                                      ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-600 hover:text-white"
                                      : "border-slate-200 bg-slate-100 text-slate-400"
                                  }`}
                                >
                                  {openingFileId === dispatch.id
                                    ? "กำลังเปิด..."
                                    : status === "pending"
                                      ? "รับก่อนจึงเปิด PDF ได้"
                                      : status === "recalled"
                                        ? "ถูกดึงกลับแล้ว"
                                        : document.is_deleted
                                          ? "เอกสารถูกลบแล้ว"
                                          : !document.file_path
                                            ? "ไม่มีไฟล์ PDF"
                                            : "เปิด PDF"}
                                </button>

                                {status === "pending" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleReceive(dispatch)
                                    }
                                    disabled={receivingId === dispatch.id}
                                    className="inline-flex items-center justify-center rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {receivingId === dispatch.id
                                      ? "กำลังยืนยัน..."
                                      : "ยืนยันรับเอกสาร"}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedDispatch(dispatch)
                                  }
                                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                >
                                  ดูประวัติ
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}
              <div className="flex flex-col gap-4 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  แสดง{" "}
                  {visibleRange.start.toLocaleString("th-TH")}
                  –
                  {visibleRange.end.toLocaleString("th-TH")}
                  {" "}จาก{" "}
                  {totalItems.toLocaleString("th-TH")}
                  {" "}รายการ
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    «
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.max(1, page - 1)
                      )
                    }
                    disabled={currentPage === 1}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    ก่อนหน้า
                  </button>

                  {pageNumbers.map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-9 rounded-lg px-3 py-2 text-sm font-bold ${
                        page === currentPage
                          ? "bg-[#193b62] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-blue-50"
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    disabled={currentPage >= totalPages}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    ถัดไป
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage >= totalPages}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    »
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </section>

        {/* FOOTER */}
        <footer className="mt-7 flex justify-center pb-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-semibold text-[#1b4775]">
            <span className="h-2 w-2 rounded-full bg-blue-700" />
            กล่องรับเอกสาร — กองตรวจทางเทคนิค
          </span>
        </footer>
      </main>

      {/* =====================================================
          DISPATCH HISTORY MODAL
      ===================================================== */}
      {selectedDispatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between bg-[#193b62] px-6 py-5 text-white">
              <div>
                <h2 className="text-lg font-bold">
                  ประวัติการส่งและรับเอกสาร
                </h2>

                <p className="mt-1 text-xs text-blue-100">
                  เลขทะเบียน{" "}
                  {selectedDispatch.document.registration_number}
                  {" "}·{" "}
                  {selectedDispatch.document.book_number ||
                    "ไม่มีเลขที่หนังสือ"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDispatch(null)}
                className="rounded-lg px-2 text-2xl text-white/80 hover:bg-white/10 hover:text-white"
                aria-label="ปิด"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <p className="text-xs text-slate-400">
                  เรื่อง
                </p>

                <p className="mt-1 font-semibold text-slate-800">
                  {selectedDispatch.document.title}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  วิธีรับ/ส่งเอกสาร
                </p>

                <p className="mt-1 font-medium text-slate-800">
                  {getDocumentMethodLabel(
                    selectedDispatch.document
                  )}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-400">
                    ต้นทาง
                  </p>

                  <p className="mt-1 font-medium text-slate-800">
                    {selectedDispatch.sender_department_name ||
                      selectedDispatch.sender_name ||
                      "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    วันที่ส่ง
                  </p>

                  <p className="mt-1 font-medium text-slate-800">
                    {formatDate(selectedDispatch.sent_at)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    สถานะ
                  </p>

                  <span
                    className={`mt-1 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusClass(
                      selectedDispatch.status
                    )}`}
                  >
                    {getStatusLabel(selectedDispatch.status)}
                  </span>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    วันที่รับ
                  </p>

                  <p className="mt-1 font-medium text-slate-800">
                    {formatDate(selectedDispatch.received_at)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    ผู้รับเอกสาร
                  </p>

                  <p className="mt-1 font-medium text-slate-800">
                    {selectedDispatch.received_by_name || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    รายละเอียดการส่ง
                  </p>

                  <p className="mt-1 whitespace-pre-wrap font-medium text-slate-800">
                    {selectedDispatch.remark || "-"}
                  </p>
                </div>
              </div>

              {selectedDispatch.status === "pending" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-800">
                    เอกสารยังไม่ได้รับ
                  </p>

                  <p className="mt-1 text-xs leading-5 text-amber-700">
                    กรุณายืนยันรับเอกสารก่อน จึงจะสามารถเปิดไฟล์ PDF ได้
                  </p>
                </div>
              )}

              {selectedDispatch.status === "recalled" && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <h3 className="font-bold text-red-700">
                    ประวัติการดึงกลับ
                  </h3>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-red-500">
                        วันที่ดึงกลับ
                      </p>

                      <p className="mt-1 text-sm font-semibold text-red-900">
                        {formatDate(selectedDispatch.recalled_at)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-red-500">
                        ผู้ดึงกลับ
                      </p>

                      <p className="mt-1 text-sm font-semibold text-red-900">
                        {selectedDispatch.recalled_by_name || "-"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <p className="text-xs text-red-500">
                      เหตุผล
                    </p>

                    <p className="mt-1 whitespace-pre-wrap text-sm text-red-900">
                      {selectedDispatch.recall_remark || "-"}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {selectedDispatch.status === "pending" && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleReceive(selectedDispatch)
                    }
                    disabled={
                      receivingId === selectedDispatch.id
                    }
                    className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {receivingId === selectedDispatch.id
                      ? "กำลังยืนยัน..."
                      : "ยืนยันรับเอกสาร"}
                  </button>
                )}

                {selectedDispatch.status === "received" &&
                  selectedDispatch.document.file_path && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleOpenPdf(selectedDispatch)
                      }
                      disabled={
                        openingFileId === selectedDispatch.id
                      }
                      className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      {openingFileId === selectedDispatch.id
                        ? "กำลังเปิด..."
                        : "เปิด PDF"}
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => setSelectedDispatch(null)}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
