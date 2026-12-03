
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Editform from "../components/Editform";
import api from "../api/axios.js";

// ============================================================
// TYPES
// ============================================================

type IdType = number | string;
type DeletedFilter = "all" | "active" | "deleted";

interface DocumentItem {
  id: IdType;
  registration_year: number;
  registration_number: number | string;
  book_number: string | null;
  title: string;
  urgency: string | null;
  document_date: string | null;
  received_date: string | null;
  imported_at?: string | null;
  document_type_id?: IdType | null;
  document_type_name?: string | null;
  document_method_id?: IdType | null;
  document_method_name?: string | null;
  sender_name: string | null;
  receiver_name: string | null;
  action: string | null;
  remark?: string | null;
  file_path?: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: number | null;
  deleted_by_name: string | null;
  delete_reason: string | null;
  created_at: string | null;
}

interface DocumentsResponse {
  data: DocumentItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  message?: string;
}

interface ApiErrorShape {
  response?: {
    status?: number;
    data?: {
      message?: string;
    };
  };
}

// ============================================================
// CONSTANTS
// ============================================================

const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [20, 50, 100];

const URGENCY_OPTIONS = ["ปกติ", "ด่วน", "ด่วนมาก", "ด่วนที่สุด"];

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

const DELETED_OPTIONS: { value: DeletedFilter; label: string }[] = [
  { value: "all", label: "เอกสารทั้งหมด" },
  { value: "active", label: "เฉพาะเอกสารปกติ" },
  { value: "deleted", label: "เฉพาะเอกสารที่ถูกลบ" },
];

// ============================================================
// HELPERS
// ============================================================

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as ApiErrorShape).response;

    return (
      response?.data?.message ||
      (response?.status
        ? `เกิดข้อผิดพลาด HTTP ${response.status}`
        : "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้")
    );
  }

  if (error instanceof Error) return error.message;

  return "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง";
};

const formatDate = (value: string | null | undefined): string => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getUrgencyStyle = (urgency: string | null): string => {
  const value = String(urgency || "").toLowerCase().trim();

  if (value.includes("ด่วนที่สุด") || value.includes("most_urgent")) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  if (value.includes("ด่วนมาก") || value.includes("very_urgent")) {
    return "border-orange-200 bg-orange-50 text-orange-700";
  }

  if (value.includes("ด่วน") || value.includes("urgent")) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-600";
};

// ============================================================
// DOCUMENT METHOD
// ============================================================

const getMethodLabel = (document: DocumentItem): string => {
  if (document.document_method_name) {
    return document.document_method_name;
  }

  const id = String(document.document_method_id ?? "");

  return DOCUMENT_METHODS[id] || "ไม่ระบุวิธีรับ/ส่ง";
};

// สีแยกตามวิธีรับ/ส่งเอกสารทั้ง 8 วิธี
const getMethodBadgeStyle = (document: DocumentItem): string => {
  const methodStyles: Record<string, string> = {
    // ลงรับแผนก ลับ
    "1": "border-blue-200 bg-blue-50 text-blue-700",

    // ลงรับทั่วไป ลับ
    "2": "border-cyan-200 bg-cyan-50 text-cyan-700",

    // ส่งแผนก ลับ
    "3": "border-violet-200 bg-violet-50 text-violet-700",

    // ส่งทั่วไป ลับ
    "4": "border-indigo-200 bg-indigo-50 text-indigo-700",

    // ลงรับแผนก ลับมาก
    "5": "border-amber-200 bg-amber-50 text-amber-800",

    // ลงรับทั่วไป ลับมาก
    "6": "border-orange-200 bg-orange-50 text-orange-700",

    // ส่งแผนก ลับมาก
    "7": "border-rose-200 bg-rose-50 text-rose-700",

    // ส่งทั่วไป ลับมาก
    "8": "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700",
  };

  const methodId = String(document.document_method_id ?? "");

  return (
    methodStyles[methodId] ||
    "border-slate-200 bg-slate-100 text-slate-600"
  );
};

// ============================================================
// DOCUMENT TYPE
// ============================================================

const getDocumentTypeLabel = (document: DocumentItem): string => {
  const typeName = String(document.document_type_name ?? "").trim();

  return typeName || "ไม่ระบุประเภทเอกสาร";
};

// ============================================================
// DELETED FILTER
// ============================================================

const getDeletedFilterParam = (
  filter: DeletedFilter
): string | undefined => {
  if (filter === "active") return "false";
  if (filter === "deleted") return "true";

  return undefined;
};

// ============================================================
// COMPONENT
// ============================================================

export default function AllDocuments() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ----------------------------------------------------------
  // SEARCH AND FILTER STATES
  // ----------------------------------------------------------

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [showFilters, setShowFilters] = useState(false);

  const [yearFilter, setYearFilter] = useState("");
  const [registrationNumberFilter, setRegistrationNumberFilter] =
    useState("");
  const [bookNumberFilter, setBookNumberFilter] = useState("");

  // ตัวกรองผู้ส่งและผู้รับ
  const [senderFilter, setSenderFilter] = useState("");
  const [receiverFilter, setReceiverFilter] = useState("");

  // ตัวกรองวันที่บันทึก
  const [createdAtFrom, setCreatedAtFrom] = useState("");
  const [createdAtTo, setCreatedAtTo] = useState("");

  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");

  const [deletedFilter, setDeletedFilter] =
    useState<DeletedFilter>("all");

  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  // ----------------------------------------------------------
  // PAGINATION STATES
  // ----------------------------------------------------------

  const [page, setPage] = useState(1);
  const [totalDocuments, setTotalDocuments] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [allDocumentsCount, setAllDocumentsCount] = useState(0);

  // ----------------------------------------------------------
  // REFRESH
  // ----------------------------------------------------------

  const [refreshKey, setRefreshKey] = useState(0);

  // ----------------------------------------------------------
  // EDIT FORM
  // ----------------------------------------------------------

  const [showEditForm, setShowEditForm] = useState(false);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentItem | null>(null);

  const [saving, setSaving] = useState(false);

  // ==========================================================
  // DEBOUNCE SEARCH
  // ==========================================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [search]);

  // ==========================================================
  // FETCH DOCUMENTS WITH SERVER-SIDE FILTERS
  // ==========================================================

  useEffect(() => {
    let isMounted = true;

    const fetchDocuments = async () => {
      try {
        setLoading(true);
        setError("");

        const params: Record<string, string | number> = {
          page,
          limit: pageSize,
          sort: "created_at_desc",
        };

        // ------------------------------------------
        // KEYWORD SEARCH
        // ------------------------------------------

        if (debouncedSearch) {
          params.search = debouncedSearch;
        }

        // ------------------------------------------
        // REGISTRATION YEAR
        // ------------------------------------------

        if (yearFilter.trim()) {
          params.year = yearFilter.trim();
        }

        // ------------------------------------------
        // REGISTRATION NUMBER
        // ------------------------------------------

        if (registrationNumberFilter.trim()) {
          params.registration_number =
            registrationNumberFilter.trim();
        }

        // ------------------------------------------
        // BOOK NUMBER
        // ------------------------------------------

        if (bookNumberFilter.trim()) {
          params.book_number = bookNumberFilter.trim();
        }

        // ------------------------------------------
        // SENDER
        // ------------------------------------------

        if (senderFilter.trim()) {
          params.sender_name = senderFilter.trim();
        }

        // ------------------------------------------
        // RECEIVER
        // ------------------------------------------

        if (receiverFilter.trim()) {
          params.receiver_name = receiverFilter.trim();
        }

        // ------------------------------------------
        // CREATED DATE FROM
        // ------------------------------------------

        if (createdAtFrom) {
          params.created_at_from = createdAtFrom;
        }

        // ------------------------------------------
        // CREATED DATE TO
        // ------------------------------------------

        if (createdAtTo) {
          params.created_at_to = createdAtTo;
        }

        // ------------------------------------------
        // URGENCY
        // ------------------------------------------

        if (urgencyFilter) {
          params.urgency = urgencyFilter;
        }

        // ------------------------------------------
        // DOCUMENT METHOD
        // ------------------------------------------

        if (methodFilter !== "all") {
          params.document_method_id = methodFilter;
        }

        // ------------------------------------------
        // DELETED STATUS
        // ------------------------------------------

        const deletedParam = getDeletedFilterParam(deletedFilter);

        if (deletedParam !== undefined) {
          params.is_deleted = deletedParam;
        }

        // ------------------------------------------
        // API REQUEST
        // ------------------------------------------

        const response = await api.get<DocumentsResponse>(
          "/documents",
          { params }
        );

        if (!isMounted) return;

        const result = response.data;

        if (
          !result ||
          !Array.isArray(result.data) ||
          !result.pagination
        ) {
          throw new Error(
            "รูปแบบข้อมูลเอกสารจากเซิร์ฟเวอร์ไม่ถูกต้อง"
          );
        }

        setDocuments(result.data);

        setTotalDocuments(
          Number(result.pagination.total || 0)
        );

        setTotalPages(
          Number(result.pagination.totalPages || 0)
        );

        // กรณีเปลี่ยนตัวกรองแล้วหน้าปัจจุบันเกินจำนวนหน้าที่มี
        if (
          result.pagination.totalPages > 0 &&
          page > result.pagination.totalPages
        ) {
          setPage(result.pagination.totalPages);
        }
      } catch (err) {
        console.error("โหลดเอกสารไม่สำเร็จ:", err);

        if (isMounted) {
          setError(getErrorMessage(err));
          setDocuments([]);
          setTotalDocuments(0);
          setTotalPages(0);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchDocuments();

    return () => {
      isMounted = false;
    };
  }, [
    page,
    pageSize,
    debouncedSearch,
    yearFilter,
    registrationNumberFilter,
    bookNumberFilter,
    senderFilter,
    receiverFilter,
    createdAtFrom,
    createdAtTo,
    urgencyFilter,
    methodFilter,
    deletedFilter,
    refreshKey,
  ]);

  // ==========================================================
  // FETCH TOTAL COUNT WITHOUT FILTERS
  // ==========================================================

  useEffect(() => {
    let isMounted = true;

    const fetchTotalCount = async () => {
      try {
        const response = await api.get<DocumentsResponse>(
          "/documents",
          {
            params: {
              page: 1,
              limit: 1,
              sort: "created_at_desc",
            },
          }
        );

        if (isMounted) {
          setAllDocumentsCount(
            Number(response.data?.pagination?.total || 0)
          );
        }
      } catch (err) {
        console.error(
          "โหลดจำนวนเอกสารทั้งหมดไม่สำเร็จ:",
          err
        );
      }
    };

    void fetchTotalCount();

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  // ==========================================================
  // REFRESH
  // ==========================================================

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // ==========================================================
  // ACTIVE FILTER COUNT
  // ==========================================================

  const activeFilterCount = useMemo(() => {
    return [
      Boolean(yearFilter.trim()),
      Boolean(registrationNumberFilter.trim()),
      Boolean(bookNumberFilter.trim()),
      Boolean(senderFilter.trim()),
      Boolean(receiverFilter.trim()),
      Boolean(createdAtFrom),
      Boolean(createdAtTo),
      Boolean(urgencyFilter),
      methodFilter !== "all",
      deletedFilter !== "all",
    ].filter(Boolean).length;
  }, [
    yearFilter,
    registrationNumberFilter,
    bookNumberFilter,
    senderFilter,
    receiverFilter,
    createdAtFrom,
    createdAtTo,
    urgencyFilter,
    methodFilter,
    deletedFilter,
  ]);

  // ==========================================================
  // CLEAR FILTERS
  // ==========================================================

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");

    setYearFilter("");
    setRegistrationNumberFilter("");
    setBookNumberFilter("");

    setSenderFilter("");
    setReceiverFilter("");

    setCreatedAtFrom("");
    setCreatedAtTo("");

    setUrgencyFilter("");
    setMethodFilter("all");
    setDeletedFilter("all");

    setPage(1);
  };

  // ==========================================================
  // EDIT ACTION
  // ==========================================================

  const handleEditClick = (document: DocumentItem) => {
    if (document.is_deleted) {
      alert("เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขได้");
      return;
    }

    setSelectedDocument(document);
    setShowEditForm(true);
  };

  // ==========================================================
  // CLOSE EDIT FORM
  // ==========================================================

  const handleCloseClick = () => {
    if (saving) return;

    setShowEditForm(false);
    setSelectedDocument(null);
  };

  // ==========================================================
  // SAVE DOCUMENT ACTION
  // ==========================================================

  const handleSaveClick = async (newText: string) => {
    if (!selectedDocument || saving) return;

    if (selectedDocument.is_deleted) {
      alert("เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขได้");

      setShowEditForm(false);
      setSelectedDocument(null);

      return;
    }

    try {
      setSaving(true);

      const response = await api.patch(
        `/documents/${selectedDocument.id}/action`,
        {
          action: newText,
        }
      );

      const updatedAction =
        response.data?.data?.action ?? newText;

      setDocuments((previous) =>
        previous.map((doc) =>
          String(doc.id) === String(selectedDocument.id)
            ? { ...doc, action: updatedAction }
            : doc
        )
      );

      setShowEditForm(false);
      setSelectedDocument(null);
    } catch (err) {
      console.error("บันทึกการปฏิบัติไม่สำเร็จ:", err);
      alert(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // ==========================================================
  // SOFT DELETE
  // ==========================================================

  const handleDelete = async (document: DocumentItem) => {
    if (document.is_deleted) {
      alert("เอกสารนี้ถูกลบไปแล้ว");
      return;
    }

    const confirmed = window.confirm(
      `คุณต้องการลบเอกสารเลขรับ ${document.registration_number} เรื่อง "${document.title}" ใช่หรือไม่?\n\nหากยังมีรายการส่งที่รอรับ ระบบจะดึงกลับให้อัตโนมัติ`
    );

    if (!confirmed) return;

    try {
      const response = await api.delete(
        `/documents/${document.id}`
      );

      alert(response.data?.message || "ลบเอกสารสำเร็จ");

      if (documents.length === 1 && page > 1) {
        setPage((previous) => previous - 1);
      } else {
        handleRefresh();
      }
    } catch (err) {
      console.error("Delete Document Error:", err);
      alert(getErrorMessage(err));
    }
  };

  // ==========================================================
  // PAGINATION
  // ==========================================================

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];

    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);

    for (
      let value = start;
      value <= end;
      value += 1
    ) {
      pages.push(value);
    }

    return pages;
  }, [page, totalPages]);

  const rangeStart =
    totalDocuments === 0
      ? 0
      : (page - 1) * pageSize + 1;

  const rangeEnd = Math.min(
    page * pageSize,
    totalDocuments
  );

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar />

      {/* ================================================== */}
      {/* HEADER */}
      {/* ================================================== */}

      <header className="bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978] text-white shadow-lg">
        <div className="mx-auto max-w-[1500px] px-5 py-9 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-widest text-blue-200">
                <span>DOCUMENT MANAGEMENT SYSTEM</span>

                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 tracking-normal">
                  DOCUMENT CENTER
                </span>
              </div>

              <h1 className="text-2xl font-extrabold sm:text-3xl">
                ศูนย์รวมเอกสาร
              </h1>

              <p className="mt-2 text-sm text-blue-100">
                ค้นหา ตรวจสอบ และติดตามเอกสารทั้งหมดของหน่วยงานจากจุดเดียว
              </p>
            </div>

            <Link
              to="/home"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-white/20"
            >
              <span>←</span> กลับหน้าหลัก
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-8">

        {/* ================================================== */}
        {/* BREADCRUMB */}
        {/* ================================================== */}

        <div className="mb-7 flex items-center gap-2 text-sm text-slate-400">
          <Link
            to="/home"
            className="transition hover:text-blue-700"
          >
            หน้าหลัก
          </Link>

          <span>/</span>

          <span className="font-semibold text-blue-800">
            ศูนย์รวมเอกสาร
          </span>
        </div>

        {/* ================================================== */}
        {/* PAGE HEADING */}
        {/* ================================================== */}

        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-blue-700" />

              <span className="text-xs font-bold tracking-widest text-blue-700">
                DOCUMENT REPOSITORY
              </span>
            </div>

            <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">
              ค้นหาและจัดการเอกสาร
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              ค้นหาเอกสารแยกตามเลขทะเบียน เลขที่หนังสือ ปีทะเบียน
              วิธีรับ/ส่ง ผู้ส่ง ผู้รับ วันที่บันทึก และสถานะเอกสาร
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="text-lg">↻</span>
            รีเฟรชข้อมูล
          </button>
        </div>

        {/* ================================================== */}
        {/* DASHBOARD */}
        {/* ================================================== */}

        <section className="mb-8 grid gap-5 sm:grid-cols-2">

          {/* TOTAL DOCUMENTS */}

          <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#174477] via-[#1c5289] to-[#2465a3] p-6 text-white shadow-lg shadow-blue-900/15 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-blue-100">
                  จำนวนเอกสารทั้งหมด
                </p>

                <h3 className="mt-3 text-4xl font-extrabold tracking-tight">
                  {allDocumentsCount.toLocaleString("th-TH")}

                  <span className="ml-2 text-sm font-normal text-blue-100">
                    รายการ
                  </span>
                </h3>

                <p className="mt-3 text-xs text-blue-100">
                  จำนวนเอกสารทั้งหมดในฐานข้อมูล โดยไม่ขึ้นกับตัวกรอง
                </p>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-3xl shadow-inner">
                📁
              </div>
            </div>

            <div className="absolute -bottom-12 -right-8 h-40 w-40 rounded-full bg-white/10 transition group-hover:scale-125" />
          </div>

          {/* SEARCH RESULTS */}

          <div className="group relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-blue-50 transition group-hover:scale-125" />

            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  ผลการค้นหาตามเงื่อนไข
                </p>

                <h3 className="mt-3 text-4xl font-extrabold tracking-tight text-[#1b4775]">
                  {totalDocuments.toLocaleString("th-TH")}

                  <span className="ml-2 text-sm font-normal text-slate-400">
                    รายการ
                  </span>
                </h3>

                <p className="mt-3 text-xs text-slate-400">
                  หน้า {page} จาก {Math.max(totalPages, 1)}
                </p>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl shadow-inner">
                🔎
              </div>
            </div>

            <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-blue-50">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{
                  width: `${
                    totalDocuments === 0
                      ? 0
                      : Math.min(
                          100,
                          (documents.length / pageSize) * 100
                        )
                  }%`,
                }}
              />
            </div>
          </div>
        </section>

        {/* ================================================== */}
        {/* LOADING */}
        {/* ================================================== */}

        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center shadow-sm">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-blue-700" />

            <p className="mt-5 text-sm font-medium text-slate-500">
              กำลังโหลดข้อมูลเอกสาร...
            </p>
          </div>
        )}

        {/* ================================================== */}
        {/* ERROR */}
        {/* ================================================== */}

        {!loading && error && (
          <div className="rounded-2xl border border-red-100 bg-white p-10 text-center shadow-sm">
            <div className="text-4xl">⚠️</div>

            <h3 className="mt-4 font-bold text-slate-800">
              เกิดข้อผิดพลาด
            </h3>

            <p className="mt-2 text-sm text-red-500">
              {error}
            </p>

            <button
              type="button"
              onClick={handleRefresh}
              className="mt-5 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-blue-800"
            >
              ลองโหลดข้อมูลอีกครั้ง
            </button>
          </div>
        )}

        {/* ================================================== */}
        {/* DOCUMENT CENTER */}
        {/* ================================================== */}

        {!loading && !error && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            {/* ================================================== */}
            {/* TABLE HEADER */}
            {/* ================================================== */}

            <div className="border-b border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf3fa] text-xl text-[#1b4775]">
                    📋
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-[#193b62]">
                      คลังเอกสารทั้งหมด
                    </h3>

                    <p className="mt-1 text-xs text-slate-400">
                      ค้นหาและกรองเอกสารจากฐานข้อมูลทั้งระบบ
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowFilters((previous) => !previous)
                  }
                  aria-expanded={showFilters}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-800 transition hover:bg-blue-100"
                >
                  <span>☷</span>

                  {showFilters ? "ซ่อนตัวกรอง" : "แสดงตัวกรอง"}

                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-blue-700 px-2 py-0.5 text-xs text-white">
                      {activeFilterCount}
                    </span>
                  )}

                  <span className="text-xs">
                    {showFilters ? "▲" : "▼"}
                  </span>
                </button>
              </div>

              {/* ================================================== */}
              {/* FILTER PANEL */}
              {/* ================================================== */}

              {showFilters && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">

                  {/* FILTER TITLE */}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-slate-800">
                        ตัวกรองการค้นหาเอกสาร
                      </h4>

                      <p className="mt-1 text-xs text-slate-500">
                        เลือกเงื่อนไขได้หลายรายการพร้อมกัน
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      ล้างตัวกรองทั้งหมด
                    </button>
                  </div>

                  {/* ================================================== */}
                  {/* KEYWORD SEARCH */}
                  {/* ================================================== */}

                  <div className="mt-5">
                    <label
                      htmlFor="document-search"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      ค้นหาข้อมูลเอกสาร
                    </label>

                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                        🔍
                      </span>

                      <input
                        id="document-search"
                        type="text"
                        value={search}
                        onChange={(event) =>
                          setSearch(event.target.value)
                        }
                        placeholder="ค้นหาเรื่อง ผู้ส่ง ผู้รับ หรือรายละเอียดเอกสาร..."
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white py-2 pl-11 pr-4 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />

                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          aria-label="ล้างคำค้นหา"
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ================================================== */}
                  {/* ADVANCED FILTERS */}
                  {/* ================================================== */}

                  <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

                    {/* REGISTRATION NUMBER */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-registration-number"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        เลขทะเบียน
                      </label>

                      <input
                        id="filter-registration-number"
                        type="text"
                        inputMode="numeric"
                        value={registrationNumberFilter}
                        onChange={(event) => {
                          setRegistrationNumberFilter(
                            event.target.value
                          );
                          setPage(1);
                        }}
                        placeholder="ค้นหาเลขทะเบียน เช่น 127"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* BOOK NUMBER */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-book-number"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        เลขที่หนังสือ
                      </label>

                      <input
                        id="filter-book-number"
                        type="text"
                        value={bookNumberFilter}
                        onChange={(event) => {
                          setBookNumberFilter(event.target.value);
                          setPage(1);
                        }}
                        placeholder="ค้นหาเลขที่หนังสือ เช่น กห 0511.1/"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* REGISTRATION YEAR */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-year"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        ปีทะเบียน
                      </label>

                      <input
                        id="filter-year"
                        type="number"
                        min="2400"
                        max="3000"
                        value={yearFilter}
                        onChange={(event) => {
                          setYearFilter(event.target.value);
                          setPage(1);
                        }}
                        placeholder="เช่น 2569"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* DOCUMENT METHOD */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-method"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        วิธีรับ/ส่งเอกสาร
                      </label>

                      <select
                        id="filter-method"
                        value={methodFilter}
                        onChange={(event) => {
                          setMethodFilter(event.target.value);
                          setPage(1);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      >
                        <option value="all">
                          ทุกวิธีรับ/ส่ง
                        </option>

                        {Object.entries(DOCUMENT_METHODS).map(
                          ([id, name]) => (
                            <option key={id} value={id}>
                              {name}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    {/* URGENCY */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-urgency"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        ความเร่งด่วน
                      </label>

                      <select
                        id="filter-urgency"
                        value={urgencyFilter}
                        onChange={(event) => {
                          setUrgencyFilter(event.target.value);
                          setPage(1);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      >
                        <option value="">ทุกระดับ</option>

                        {URGENCY_OPTIONS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* DELETED STATUS */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-deleted"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        สถานะเอกสาร
                      </label>

                      <select
                        id="filter-deleted"
                        value={deletedFilter}
                        onChange={(event) => {
                          setDeletedFilter(
                            event.target.value as DeletedFilter
                          );
                          setPage(1);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      >
                        {DELETED_OPTIONS.map((option) => (
                          <option
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* SENDER FILTER */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-sender"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        ผู้ส่ง / จาก
                      </label>

                      <input
                        id="filter-sender"
                        type="text"
                        value={senderFilter}
                        onChange={(event) => {
                          setSenderFilter(event.target.value);
                          setPage(1);
                        }}
                        placeholder="ค้นหาชื่อผู้ส่ง"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* RECEIVER FILTER */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-receiver"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        ผู้รับ / ถึง
                      </label>

                      <input
                        id="filter-receiver"
                        type="text"
                        value={receiverFilter}
                        onChange={(event) => {
                          setReceiverFilter(event.target.value);
                          setPage(1);
                        }}
                        placeholder="ค้นหาชื่อผู้รับ"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* CREATED DATE FROM */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-created-from"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        วันที่บันทึก ตั้งแต่
                      </label>

                      <input
                        id="filter-created-from"
                        type="date"
                        max={createdAtTo || undefined}
                        value={createdAtFrom}
                        onChange={(event) => {
                          setCreatedAtFrom(event.target.value);
                          setPage(1);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>

                    {/* CREATED DATE TO */}

                    <div className="min-w-0">
                      <label
                        htmlFor="filter-created-to"
                        className="mb-1.5 block text-xs font-semibold text-slate-600"
                      >
                        วันที่บันทึก ถึง
                      </label>

                      <input
                        id="filter-created-to"
                        type="date"
                        min={createdAtFrom || undefined}
                        value={createdAtTo}
                        onChange={(event) => {
                          setCreatedAtTo(event.target.value);
                          setPage(1);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>
                  </div>

                  {/* ================================================== */}
                  {/* FILTER FOOTER */}
                  {/* ================================================== */}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                    <p className="text-xs text-slate-500">
                      ระบบค้นหาจากฐานข้อมูลโดยตรง และรองรับการค้นหาข้ามหน้ารายการ
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setDebouncedSearch(search.trim());
                        setPage(1);
                      }}
                      className="rounded-xl bg-[#193b62] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#142d4e]"
                    >
                      ค้นหาตามเงื่อนไข
                    </button>
                  </div>
                </div>
              )}

              {/* ================================================== */}
              {/* COMPACT SEARCH */}
              {/* ================================================== */}

              {!showFilters && (
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      🔍
                    </span>

                    <input
                      type="text"
                      value={search}
                      onChange={(event) =>
                        setSearch(event.target.value)
                      }
                      placeholder="ค้นหาเรื่อง ผู้ส่ง ผู้รับ หรือรายละเอียดเอกสาร..."
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50"
                    />
                  </div>

                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      ล้างคำค้นหา
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* ================================================== */}
            {/* RESULT SUMMARY */}
            {/* ================================================== */}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <p className="text-xs text-slate-500">
                พบ{" "}
                <span className="font-bold text-[#1b4775]">
                  {totalDocuments.toLocaleString("th-TH")}
                </span>{" "}
                รายการ

                {debouncedSearch && (
                  <> · คำค้นหา “{debouncedSearch}”</>
                )}
              </p>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <label htmlFor="page-size">
                  แสดงต่อหน้า
                </label>

                <select
                  id="page-size"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-blue-500"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>

                <span>รายการ</span>
              </div>
            </div>

            {/* ================================================== */}
            {/* EMPTY STATE */}
            {/* ================================================== */}

            {documents.length === 0 ? (
              <div className="px-6 py-20 text-center">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl">
                  📄
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-700">
                  {totalDocuments === 0
                    ? "ไม่พบเอกสารที่ตรงกับเงื่อนไข"
                    : "ยังไม่มีเอกสารในหน้านี้"}
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองแล้วค้นหาอีกครั้ง
                </p>

                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  ล้างตัวกรองทั้งหมด
                </button>
              </div>
            ) : (
              <>
                {/* ================================================== */}
                {/* DOCUMENT TABLE */}
                {/* ================================================== */}

                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[1050px] table-fixed text-left text-sm xl:min-w-0">

                    <colgroup>
                      <col style={{ width: "7%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "24%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "10%" }} />
                    </colgroup>

                    <thead className="bg-[#193b62] text-xs font-bold tracking-wide text-white">
                      <tr>
                        <th className="break-words px-3 py-4 align-middle">
                          เลขทะเบียน
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          เลขที่หนังสือ
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          ประเภท / วิธีรับส่ง
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          จาก / ถึง
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          เรื่อง / การปฏิบัติ
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          วันที่บันทึก
                        </th>

                        <th className="break-words px-3 py-4 align-middle">
                          ความเร่งด่วน
                        </th>

                        <th className="break-words px-3 py-4 text-center align-middle">
                          จัดการ
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {documents.map((document, index) => (
                        <tr
                          key={document.id}
                          className={`transition-colors duration-200 ${
                            document.is_deleted
                              ? "bg-red-50/70 text-slate-400"
                              : index % 2 === 0
                                ? "bg-white hover:bg-blue-50/70"
                                : "bg-slate-50/50 hover:bg-blue-50/70"
                          }`}
                        >
                          {/* ====================================== */}
                          {/* REGISTRATION NUMBER */}
                          {/* ====================================== */}

                          <td className="px-6 py-4 align-top">
                            <span
                              className={`inline-flex min-w-12 items-center justify-center rounded-lg border px-3 py-2 font-extrabold ${
                                document.is_deleted
                                  ? "border-red-200 bg-red-50 text-red-500 line-through"
                                  : "border-blue-100 bg-blue-50 text-[#1b4775]"
                              }`}
                            >
                              {document.registration_number}
                            </span>

                            <p className="mt-1 text-[10px] text-slate-400">
                              ปี {document.registration_year}
                            </p>

                            {document.is_deleted && (
                              <span className="mt-1 inline-flex rounded-md border border-red-200 bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700">
                                ถูกลบ
                              </span>
                            )}
                          </td>

                          {/* ====================================== */}
                          {/* BOOK NUMBER */}
                          {/* ====================================== */}

                          <td className="break-words px-3 py-4 align-top font-medium text-slate-600 [overflow-wrap:anywhere]">
                            {document.book_number || "-"}
                          </td>

                          {/* ====================================== */}
                          {/* TYPE / METHOD */}
                          {/* ====================================== */}

                          <td className="min-w-0 px-3 py-4 align-top">
                            <p className="break-words font-semibold leading-5 text-slate-700 [overflow-wrap:anywhere]">
                              {getDocumentTypeLabel(document)}
                            </p>

                            <span
                              className={`mt-2 inline-flex max-w-full items-center rounded-lg border px-2.5 py-1.5 text-[11px] font-bold leading-4 ${getMethodBadgeStyle(document)}`}
                            >
                              {getMethodLabel(document)}
                            </span>
                          </td>

                          {/* ====================================== */}
                          {/* SENDER / RECEIVER */}
                          {/* ====================================== */}

                          <td className="min-w-0 px-3 py-4 align-top">
                            <div className="min-w-0 space-y-2">
                              <div>
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  จาก
                                </p>

                                <p className="break-words font-semibold leading-5 text-slate-700 [overflow-wrap:anywhere]">
                                  {document.sender_name || "-"}
                                </p>
                              </div>

                              <div className="border-t border-slate-100 pt-2">
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  ถึง
                                </p>

                                <p className="break-words leading-5 text-slate-600 [overflow-wrap:anywhere]">
                                  {document.receiver_name || "-"}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* ====================================== */}
                          {/* TITLE / ACTION */}
                          {/* ====================================== */}

                          <td className="min-w-0 px-3 py-4 align-top">
                            <p
                              className={`break-words font-bold leading-6 [overflow-wrap:anywhere] ${
                                document.is_deleted
                                  ? "text-red-800"
                                  : "text-slate-800"
                              }`}
                            >
                              {document.title}
                            </p>

                            <div className="mt-3">
                              <p className="mb-2 text-xs font-bold text-slate-400">
                                การปฏิบัติ
                              </p>

                              <button
                                type="button"
                                disabled={document.is_deleted}
                                onClick={() =>
                                  handleEditClick(document)
                                }
                                className="group flex w-full min-w-0 items-start gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2.5 text-left text-xs leading-5 text-slate-600 transition hover:border-[#2465a3] hover:bg-blue-50 hover:text-[#1b4775] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <span className="mt-0.5 text-sm text-[#2465a3]">
                                  ✎
                                </span>

                                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                                  {document.is_deleted
                                    ? "เอกสารนี้ถูกลบแล้ว"
                                    : document.action ||
                                      "คลิกเพื่อเพิ่มข้อมูลการปฏิบัติ"}
                                </span>

                                {!document.is_deleted && (
                                  <span className="text-slate-400 opacity-0 transition group-hover:opacity-100">
                                    แก้ไข
                                  </span>
                                )}
                              </button>
                            </div>
                          </td>

                          {/* ====================================== */}
                          {/* CREATED DATE */}
                          {/* ====================================== */}

                          <td className="px-3 py-4 align-top text-slate-600">
                            <div className="flex min-w-0 items-start gap-2">
                              <span className="shrink-0 text-slate-400">
                                📅
                              </span>

                              <span className="break-words leading-5 [overflow-wrap:anywhere]">
                                {formatDate(document.created_at)}
                              </span>
                            </div>
                          </td>

                          {/* ====================================== */}
                          {/* URGENCY */}
                          {/* ====================================== */}

                          <td className="min-w-0 px-3 py-4 align-top">
                            <span
                              className={`inline-flex max-w-full items-center gap-1.5 whitespace-normal break-words rounded-lg border px-2 py-2 text-xs font-bold leading-4 ${getUrgencyStyle(document.urgency)}`}
                            >
                              <span>●</span>

                              {document.urgency || "ปกติ"}
                            </span>
                          </td>

                          {/* ====================================== */}
                          {/* ACTIONS */}
                          {/* ====================================== */}

                          <td className="min-w-0 px-3 py-4 align-top">
                            <div className="flex min-w-0 flex-col gap-2">

                              {/* VIEW DETAILS */}

                              <Link
                                to={`/documents/${document.id}`}
                                className="inline-flex w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-[#d8e5f3] bg-[#edf3fa] px-2 py-2.5 text-center text-[11px] font-bold leading-4 text-[#1b4775] transition hover:border-[#1b4775] hover:bg-[#193b62] hover:text-white"
                              >
                                <span>👁</span>
                                ดูรายละเอียด
                              </Link>

                              {!document.is_deleted && (
                                <>
                                  {/* EDIT DOCUMENT */}

                                  <Link
                                    to={`/documents/${document.id}/edit`}
                                    className="inline-flex w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-2.5 text-center text-[11px] font-bold leading-4 text-amber-700 transition hover:border-amber-500 hover:bg-amber-500 hover:text-white"
                                  >
                                    <span>✎</span>
                                    แก้ไขข้อมูล
                                  </Link>

                                  {/* DELETE DOCUMENT */}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDelete(document)
                                    }
                                    className="inline-flex w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2 py-2.5 text-center text-[11px] font-bold leading-4 text-red-600 transition hover:border-red-500 hover:bg-red-500 hover:text-white"
                                  >
                                    <span>🗑</span>
                                    ลบเอกสาร
                                  </button>
                                </>
                              )}

                              {/* DELETED DOCUMENT INFO */}

                              {document.is_deleted && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-xs font-bold text-red-700">
                                  <div>
                                    🗑 ถูกลบแล้ว
                                  </div>

                                  <div className="mt-2 font-normal">
                                    ผู้ลบ:{" "}
                                    {document.deleted_by_name || "ไม่ทราบ"}
                                  </div>

                                  <div className="mt-1 font-normal">
                                    วันที่: {formatDate(document.deleted_at)}
                                  </div>

                                  {document.delete_reason && (
                                    <div className="mt-2 border-t border-red-200 pt-2 text-left font-normal">
                                      เหตุผล: {document.delete_reason}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* ================================================== */}
                {/* FOOTER + PAGINATION */}
                {/* ================================================== */}

                <div className="border-t border-slate-200 bg-slate-50 px-5 py-5">
                  <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">

                    {/* DISPLAY RANGE */}

                    <div className="text-sm text-slate-500">
                      แสดง{" "}
                      <span className="font-bold text-[#1b4775]">
                        {rangeStart.toLocaleString("th-TH")}
                      </span>

                      {" - "}

                      <span className="font-bold text-[#1b4775]">
                        {rangeEnd.toLocaleString("th-TH")}
                      </span>

                      {" จาก "}

                      <span className="font-bold text-slate-800">
                        {totalDocuments.toLocaleString("th-TH")}
                      </span>

                      {" รายการ"}
                    </div>

                    {/* PAGINATION BUTTONS */}

                    <div className="flex flex-wrap items-center justify-center gap-2">

                      {/* PREVIOUS */}

                      <button
                        type="button"
                        onClick={() =>
                          setPage((previous) =>
                            Math.max(previous - 1, 1)
                          )
                        }
                        disabled={page === 1 || loading}
                        className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-[#2465a3] hover:bg-blue-50 hover:text-[#1b4775] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ← ก่อนหน้า
                      </button>

                      {/* FIRST PAGE */}

                      {page > 3 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPage(1)}
                            className="h-10 min-w-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-600 hover:bg-blue-50"
                          >
                            1
                          </button>

                          {page > 4 && (
                            <span className="px-1 text-slate-400">
                              ...
                            </span>
                          )}
                        </>
                      )}

                      {/* PAGE NUMBERS */}

                      {pageNumbers.map((pageNumber) => (
                        <button
                          key={pageNumber}
                          type="button"
                          onClick={() => setPage(pageNumber)}
                          className={`h-10 min-w-10 rounded-lg px-3 text-sm font-bold transition ${
                            page === pageNumber
                              ? "bg-gradient-to-r from-[#174477] to-[#2465a3] text-white shadow-md shadow-blue-900/20"
                              : "border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                          }`}
                        >
                          {pageNumber}
                        </button>
                      ))}

                      {/* LAST PAGE */}

                      {page < totalPages - 2 && (
                        <>
                          {page < totalPages - 3 && (
                            <span className="px-1 text-slate-400">
                              ...
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => setPage(totalPages)}
                            className="h-10 min-w-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-600 hover:bg-blue-50"
                          >
                            {totalPages}
                          </button>
                        </>
                      )}

                      {/* NEXT */}

                      <button
                        type="button"
                        onClick={() =>
                          setPage((previous) =>
                            Math.min(previous + 1, totalPages)
                          )
                        }
                        disabled={
                          page >= totalPages ||
                          totalPages === 0 ||
                          loading
                        }
                        className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-[#2465a3] hover:bg-blue-50 hover:text-[#1b4775] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ถัดไป →
                      </button>
                    </div>
                  </div>

                  {/* FOOTER LABEL */}

                  <div className="mt-5 flex justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-1.5 text-xs font-bold text-[#1b4775]">
                      📁 ศูนย์รวมเอกสาร
                    </span>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ================================================== */}
        {/* FOOTER */}
        {/* ================================================== */}

        <footer className="mt-8 pb-5 text-center text-xs text-slate-400">
          DOCUMENT MANAGEMENT SYSTEM

          <span className="mx-2">·</span>

          ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
        </footer>
      </main>

      {/* ================================================== */}
      {/* EDIT FORM */}
      {/* ================================================== */}

      {selectedDocument && (
        <Editform
          isOpen={showEditForm}
          onClose={handleCloseClick}
          currentData={
            selectedDocument.action ||
            "ยังไม่มีข้อมูลการปฏิบัติ"
          }
          onSave={handleSaveClick}
        />
      )}

      {/* ================================================== */}
      {/* SAVING INDICATOR */}
      {/* ================================================== */}

      {saving && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl bg-[#142d4e] px-5 py-3 text-sm font-semibold text-white shadow-xl">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />

          กำลังบันทึกข้อมูล...
        </div>
      )}
    </div>
  );
}
