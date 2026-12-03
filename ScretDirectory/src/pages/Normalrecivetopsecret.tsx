
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Editform from "../components/Editform";
import Navbar from "../components/Navbar";
import api from "../api/axios.js";

// ========================================
// TYPES
// ========================================

interface Document {
  id: number | string;
  registration_year: number;
  registration_number: number;
  book_number: string | null;
  title: string;
  urgency: string | null;
  document_date: string | null;
  recipient_detail: string | null;
  received_date: string | null;
  sender_name: string | null;
  receiver_name: string | null;
  action: string | null;
  document_method_id: number | string | null;
  document_type_id?: number | string | null;
  document_type_name?: string | null;
  created_at: string | null;

  // Soft Delete
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: number | null;
  deleted_by_name: string | null;
  delete_reason: string | null;
}

interface DocumentsResponse {
  data: Document[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ========================================
// CONSTANTS
// ========================================

// document_methods ID 6 = ลงรับทั่วไป ลับมาก
const GENERAL_TOPSECRET_METHOD_ID = 6;

const ITEMS_PER_PAGE = 25;
const URGENCY_OPTIONS = ["ปกติ", "ด่วน", "ด่วนมาก", "ด่วนที่สุด"];


// ========================================
// COMPONENT
// ========================================

export default function Normalrecivetopsecret() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ตัวกรอง (เริ่มต้นซ่อนตามรูปแบบ D5)
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [registrationNumberSearch, setRegistrationNumberSearch] = useState("");
  const [bookNumberSearch, setBookNumberSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [documentTypeFilter, setDocumentTypeFilter] = useState("");
  const [senderFilter, setSenderFilter] = useState("");
  const [receiverFilter, setReceiverFilter] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [registrationNoFrom, setRegistrationNoFrom] = useState("");
  const [registrationNoTo, setRegistrationNoTo] = useState("");
  const [documentDateFrom, setDocumentDateFrom] = useState("");
  const [documentDateTo, setDocumentDateTo] = useState("");
  const [receivedDateFrom, setReceivedDateFrom] = useState("");
  const [receivedDateTo, setReceivedDateTo] = useState("");
  type DeletedFilter = "all" | "active" | "deleted";
  const [deletedFilter, setDeletedFilter] = useState<DeletedFilter>("all");
  const [createdDateFrom, setCreatedDateFrom] = useState("");
  const [createdDateTo, setCreatedDateTo] = useState("");

  // Pagination ฝั่ง Frontend หลังกรองข้อมูลทั้งหมด
  const [currentPage, setCurrentPage] = useState(1);

  // โหลดและรีเฟรชข้อมูล
  const [refreshKey, setRefreshKey] = useState(0);
  const [allDocuments, setAllDocuments] = useState<Document[]>([]);

  // Edit Form
  const [showEditForm, setShowEditForm] = useState(false);
  const [selectedDocument, setSelectedDocument] =
    useState<Document | null>(null);

  // ========================================
  // LOAD ALL DOCUMENTS FOR THIS METHOD
  // โหลดทุกหน้าจาก Backend แล้วกรอง/แบ่งหน้าที่ Frontend
  // ========================================

  useEffect(() => {
    let isMounted = true;

    const fetchAllDocuments = async () => {
      try {
        setLoading(true);
        setError("");

        const apiLimit = 100;
        const firstResponse = await api.get<DocumentsResponse>("/documents", {
          params: {
            page: 1,
            limit: apiLimit,
            document_method_id: 6,
          },
        });

        const firstResult = firstResponse.data;
        if (!Array.isArray(firstResult.data)) {
          throw new Error("รูปแบบข้อมูลไม่ถูกต้อง");
        }

        const allRows: Document[] = [...firstResult.data];
        const serverTotalPages = Math.max(
          1,
          Number(firstResult.pagination?.totalPages || 1)
        );

        // โหลดเพิ่มทีละ 4 หน้า เพื่อลดจำนวน request ที่เกิดพร้อมกัน
        for (let startPage = 2; startPage <= serverTotalPages; startPage += 4) {
          const pageNumbers = Array.from(
            { length: Math.min(4, serverTotalPages - startPage + 1) },
            (_, index) => startPage + index
          );

          const batch = await Promise.all(
            pageNumbers.map((pageNumber) =>
              api.get<DocumentsResponse>("/documents", {
                params: {
                  page: pageNumber,
                  limit: apiLimit,
                  document_method_id: 6,
                },
              })
            )
          );

          for (const response of batch) {
            if (Array.isArray(response.data.data)) {
              allRows.push(...response.data.data);
            }
          }
        }

        if (!isMounted) return;

        // ตรวจสอบ Method ซ้ำเพื่อไม่ให้เอกสารประเภทอื่นปะปน
        const methodDocuments = allRows.filter(
          (document) => Number(document.document_method_id) === 6
        );

        setAllDocuments(methodDocuments);
        setCurrentPage(1);
      } catch (err) {
        console.error("โหลดเอกสารไม่สำเร็จ:", err);
        if (isMounted) {
          const message =
            typeof err === "object" && err !== null && "response" in err
              ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
              : undefined;
          setError(message || (err instanceof Error ? err.message : "ไม่สามารถโหลดรายการเอกสารได้"));
          setAllDocuments([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchAllDocuments();
    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  // ========================================
  // EDIT ACTION
  // ========================================

  const handleEditClick = (document: Document) => {
    if (document.is_deleted) {
      alert("เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขได้");
      return;
    }

    setSelectedDocument(document);
    setShowEditForm(true);
  };

  // ========================================
  // CLOSE EDIT FORM
  // ========================================

  const handleCloseClick = () => {
    setShowEditForm(false);
    setSelectedDocument(null);
  };

  // ========================================
  // SAVE DOCUMENT ACTION
  // ========================================

  const handleSaveClick = async (newText: string) => {
    if (!selectedDocument) return;

    if (selectedDocument.is_deleted) {
      alert("เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขได้");
      handleCloseClick();
      return;
    }

    try {
      const response = await api.patch(
        `/documents/${selectedDocument.id}/action`,
        {
          action: newText,
        }
      );

      setAllDocuments((previous) =>
        previous.map((doc) =>
          doc.id === selectedDocument.id
            ? {
                ...doc,
                action:
                  response.data?.data?.action ?? newText,
              }
            : doc
        )
      );

      handleCloseClick();

    } catch (err) {
      console.error("บันทึกการปฏิบัติไม่สำเร็จ:", err);

      alert(
        "ไม่สามารถบันทึกข้อมูลการปฏิบัติได้ กรุณาลองอีกครั้ง"
      );
    }
  };

  // ========================================
  // DELETE DOCUMENT
  // Soft Delete
  // ========================================

  const handleDeleteClick = async (document: Document) => {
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

      alert(response.data.message || "ลบเอกสารสำเร็จ");

      setCurrentPage(1);
      setRefreshKey((prev) => prev + 1);

    } catch (err: unknown) {
      console.error("Delete Document Error:", err);

      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err
          ? (
              err as {
                response?: {
                  data?: { message?: string };
                };
              }
            ).response?.data?.message
          : undefined;

      alert(
        message ||
        "ไม่สามารถลบเอกสารได้ กรุณาลองอีกครั้ง"
      );
    }
  };

  // ========================================
  // CLEAR FILTERS
  // ========================================

  const handleClearSearch = () => {
    setSearch("");
    setRegistrationNumberSearch("");
    setBookNumberSearch("");
    setYearFilter("");
    setDocumentTypeFilter("");
    setSenderFilter("");
    setReceiverFilter("");
    setUrgencyFilter("");
    setRegistrationNoFrom("");
    setRegistrationNoTo("");
    setDocumentDateFrom("");
    setDocumentDateTo("");
    setReceivedDateFrom("");
    setReceivedDateTo("");
    setDeletedFilter("all");
    setCurrentPage(1);
  };

  // ========================================
  // FORMAT DATE
  // ========================================

  const formatDate = (date: string | null) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "-";
    }

    return parsedDate.toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // ========================================
  // URGENCY STYLE
  // ========================================

  const getUrgencyStyle = (urgency: string | null) => {
    const value = urgency?.toLowerCase() || "";

    if (value.includes("ด่วนที่สุด")) {
      return "bg-red-50 text-red-700 border-red-200";
    }

    if (value.includes("ด่วน")) {
      return "bg-orange-50 text-orange-700 border-orange-200";
    }

    return "bg-slate-100 text-slate-600 border-slate-200";
  };

  // ========================================
  // FILTER OPTIONS
  // ========================================

  const availableYears = useMemo(() => {
    return Array.from(
      new Set(
        allDocuments
          .map((document) => Number(document.registration_year))
          .filter((year) => Number.isSafeInteger(year) && year > 0)
      )
    ).sort((a, b) => b - a);
  }, [allDocuments]);

  const availableDocumentTypes = useMemo(() => {
    return Array.from(
      new Set(
        allDocuments
          .map((document) => String(document.document_type_name || "").trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "th"));
  }, [allDocuments]);

  const availableSenders = useMemo(() => {
    return Array.from(
      new Set(
        allDocuments
          .map((document) => String(document.sender_name || "").trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "th"));
  }, [allDocuments]);

  const availableReceivers = useMemo(() => {
    return Array.from(
      new Set(
        allDocuments
          .map((document) => String(document.receiver_name || "").trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "th"));
  }, [allDocuments]);

  const getDateKey = (value: string | null | undefined): string => {
    if (!value) return "";
    const text = String(value);
    const directDate = text.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    if (directDate) return directDate;
    const parsed = new Date(text);
    if (Number.isNaN(parsed.getTime())) return "";
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // ========================================
  // FILTER ALL DOCUMENTS
  // ========================================

  const filteredDocuments = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase();
    const registrationKeyword = registrationNumberSearch.trim();
    const bookKeyword = bookNumberSearch.trim().toLocaleLowerCase();

    return allDocuments.filter((document) => {
      if (keyword) {
        const values = [
          document.registration_number,
          document.registration_year,
          document.book_number,
          document.title,
          document.sender_name,
          document.receiver_name,
          document.recipient_detail,
          document.action,
          document.document_type_name,
        ];
        const matched = values.some((value) =>
          String(value ?? "").toLocaleLowerCase().includes(keyword)
        );
        if (!matched) return false;
      }

      if (
        registrationKeyword &&
        !String(document.registration_number ?? "").includes(registrationKeyword)
      ) return false;

      if (
        bookKeyword &&
        !String(document.book_number ?? "").toLocaleLowerCase().includes(bookKeyword)
      ) return false;

      if (yearFilter && String(document.registration_year) !== yearFilter) {
        return false;
      }

      if (
        documentTypeFilter &&
        String(document.document_type_name || "") !== documentTypeFilter
      ) return false;

      if (senderFilter && String(document.sender_name || "") !== senderFilter) {
        return false;
      }

      if (receiverFilter && String(document.receiver_name || "") !== receiverFilter) {
        return false;
      }

      if (
        urgencyFilter &&
        String(document.urgency || "ปกติ") !== urgencyFilter
      ) return false;

      const registrationNumber = Number(document.registration_number);
      if (registrationNoFrom !== "") {
        const from = Number(registrationNoFrom);
        if (!Number.isFinite(registrationNumber) || registrationNumber < from) {
          return false;
        }
      }
      if (registrationNoTo !== "") {
        const to = Number(registrationNoTo);
        if (!Number.isFinite(registrationNumber) || registrationNumber > to) {
          return false;
        }
      }

      const documentDate = getDateKey(document.document_date);
      if (documentDateFrom && (!documentDate || documentDate < documentDateFrom)) {
        return false;
      }
      if (documentDateTo && (!documentDate || documentDate > documentDateTo)) {
        return false;
      }

      const receivedDate = getDateKey(document.received_date);
      if (receivedDateFrom && (!receivedDate || receivedDate < receivedDateFrom)) {
        return false;
      }
      if (receivedDateTo && (!receivedDate || receivedDate > receivedDateTo)) {
        return false;
      }

      if (deletedFilter === "active" && document.is_deleted) return false;
      if (deletedFilter === "deleted" && !document.is_deleted) return false;

      return true;
    });
  }, [
    allDocuments,
    search,
    registrationNumberSearch,
    bookNumberSearch,
    yearFilter,
    documentTypeFilter,
    senderFilter,
    receiverFilter,
    urgencyFilter,
    registrationNoFrom,
    registrationNoTo,
    documentDateFrom,
    documentDateTo,
    receivedDateFrom,
    receivedDateTo,
    deletedFilter,
  ]);

  const totalDocuments = filteredDocuments.length;
  const totalPages = Math.max(1, Math.ceil(totalDocuments / ITEMS_PER_PAGE));
  const allDocumentsCount = allDocuments.length;

  const documents = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredDocuments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredDocuments, currentPage]);

  const activeFilterCount = [
    Boolean(search.trim()),
    Boolean(registrationNumberSearch.trim()),
    Boolean(bookNumberSearch.trim()),
    Boolean(yearFilter),
    Boolean(documentTypeFilter),
    Boolean(senderFilter),
    Boolean(receiverFilter),
    Boolean(urgencyFilter),
    Boolean(registrationNoFrom),
    Boolean(registrationNoTo),
    Boolean(documentDateFrom),
    Boolean(documentDateTo),
    Boolean(receivedDateFrom),
    Boolean(receivedDateTo),
    deletedFilter !== "all",
  ].filter(Boolean).length;

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  // ========================================
  // PAGE NUMBERS
  // ========================================

  const getPageNumbers = () => {
    const pages: number[] = [];
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);
    for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
      pages.push(pageNumber);
    }
    return pages;
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="min-h-screen bg-[#fdf8f9] text-slate-800">

      <Navbar variant="topsecret" />

      {/* Header */}
      <header className="bg-gradient-to-r from-[#641525] via-[#7F1D2D] to-[#9B3046] text-white shadow-lg">
        <div className="mx-auto max-w-[1500px] px-5 py-9 sm:px-8">

          <div className="flex flex-wrap items-center justify-between gap-5">

            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-widest text-rose-100">
                <span>DOCUMENT MANAGEMENT SYSTEM</span>

                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 tracking-normal">
                  TOP SECRET
                </span>
              </div>

              <h1 className="text-2xl font-extrabold sm:text-3xl">
                เอกสารลงรับทั่วไป ลับมาก
              </h1>

              <p className="mt-2 text-sm text-rose-100">
                ระบบบริหารจัดการและติดตามเอกสารทั่วไปลับมากภายในหน่วยงาน
              </p>
            </div>

            <Link
              to="/topsecret"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-white/20"
            >
              <span>←</span>
              กลับไปหน้าเมนู
            </Link>

          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-8">

        {/* Breadcrumb */}
        <div className="mb-7 flex items-center gap-2 text-sm text-slate-400">

          <Link
            to="/home"
            className="transition hover:text-[#7F1D2D]"
          >
            หน้าหลัก
          </Link>

          <span>/</span>

          <Link
            to="/topsecret"
            className="transition hover:text-[#7F1D2D]"
          >
            เมนูเอกสารลับมาก
          </Link>

          <span>/</span>

          <span className="font-semibold text-[#7F1D2D]">
            เอกสารลงรับทั่วไป ลับมาก
          </span>

        </div>

        {/* Heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">

          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-[#7F1D2D]" />

              <span className="text-xs font-bold tracking-widest text-[#7F1D2D]">
                TOP SECRET DOCUMENT MANAGEMENT
              </span>
            </div>

            <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">
              จัดการรายการเอกสาร
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              ตรวจสอบ ค้นหา และจัดการเอกสารลับมากที่ลงรับทั่วไป
            </p>
          </div>

          <Link
            to="/insavetopsecret?document_method_id=6"
            className="group inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#641525] to-[#9B3046] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-900/20 transition hover:-translate-y-1 hover:shadow-xl"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-xl transition group-hover:rotate-90">
              +
            </span>

            ลงรับเอกสารใหม่
          </Link>

        </div>

        {/* Dashboard */}
        <section className="mb-8 grid gap-5 sm:grid-cols-2">

          {/* Total documents */}
          <div className="group relative overflow-hidden rounded-2xl border border-[#E8C9D0] bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">

            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#FDF3F5] transition group-hover:scale-125" />

            <div className="relative flex items-center justify-between">

              <div>
                <p className="text-sm font-semibold text-slate-500">
                  เอกสารทั้งหมด
                </p>

                <h3 className="mt-3 text-4xl font-extrabold tracking-tight text-[#7F1D2D]">
                  {allDocumentsCount.toLocaleString("th-TH")}
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  รายการเอกสารลงรับทั่วไป ลับมาก
                </p>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5E8EB] text-3xl shadow-inner">
                🔐
              </div>

            </div>

            <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-[#F5E8EB]">
              <div className="h-full w-1/2 rounded-full bg-[#7F1D2D]" />
            </div>

          </div>

          {/* Document type */}
          <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">

            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-slate-50 transition group-hover:scale-125" />

            <div className="relative flex items-center justify-between">

              <div>
                <p className="text-sm font-semibold text-slate-500">
                  ระดับความลับ
                </p>

                <h3 className="mt-3 text-2xl font-extrabold text-[#7F1D2D]">
                  ลับมาก
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  ลงรับทั่วไป
                </p>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5E8EB] text-3xl shadow-inner">
                🔒
              </div>

            </div>

            <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-[#F5E8EB]">
              <div className="h-full w-full rounded-full bg-[#7F1D2D]" />
            </div>

          </div>

        </section>

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-[#E8C9D0] bg-white py-20 text-center shadow-sm">

            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-[#F5E8EB] border-t-[#7F1D2D]" />

            <p className="mt-5 text-sm font-medium text-slate-500">
              กำลังโหลดข้อมูลเอกสาร...
            </p>

          </div>
        )}

        {/* Error */}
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
              onClick={() => setRefreshKey((prev) => prev + 1)}
              className="mt-5 rounded-xl bg-[#7F1D2D] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#641525]"
            >
              ลองโหลดข้อมูลอีกครั้ง
            </button>

          </div>
        )}

        {/* Document Table */}
        {!loading && !error && (
          <section className="overflow-hidden rounded-2xl border border-[#E8C9D0] bg-white shadow-sm">

            {/* TABLE HEADER + FILTER TOGGLE */}
            <div className="border-b border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5E8EB] text-xl text-[#7F1D2D]">
                    📋
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-[#7F1D2D]">
                      รายการเอกสารลงรับ
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      แสดงผล {totalDocuments.toLocaleString("th-TH")} รายการจากเอกสารในหมวดนี้
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {activeFilterCount > 0
                      ? `กำลังใช้ตัวกรอง ${activeFilterCount} เงื่อนไข`
                      : "ยังไม่ได้เลือกตัวกรองเพิ่มเติม"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFilters((current) => !current)}
                    aria-expanded={showFilters}
                    aria-controls="receive-document-filter-panel"
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold shadow-sm transition ${
                      showFilters
                        ? "border-[#7F1D2D] bg-[#7F1D2D] text-white hover:bg-[#641525]"
                        : "border-[#E8C9D0] bg-[#F5E8EB] text-[#7F1D2D] hover:bg-[#FDF3F5]"
                    }`}
                  >
                    <span aria-hidden="true">⚙</span>
                    {showFilters ? "ซ่อนตัวกรอง" : "แสดงตัวกรอง"}
                    {activeFilterCount > 0 && (
                      <span className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs ${
                        showFilters ? "bg-white/15 text-white" : "bg-[#7F1D2D] text-white"
                      }`}>
                        {activeFilterCount}
                      </span>
                    )}
                    <span
                      className={`text-base transition-transform ${showFilters ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    >⌄</span>
                  </button>
                </div>
              </div>

              {showFilters && (
                <div id="receive-document-filter-panel" className="mt-5 space-y-5">
                  {/* KEYWORD */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-3">
                      <h4 className="font-bold text-slate-800">ค้นหาเอกสาร</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        ค้นหาจากชื่อเรื่อง เลขทะเบียน เลขที่หนังสือ ผู้ส่ง ผู้รับ และรายละเอียดการปฏิบัติ
                      </p>
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                      <input
                        type="text"
                        value={search}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          setCurrentPage(1);
                        }}
                        placeholder="พิมพ์คำค้นหา..."
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                      />
                    </div>
                  </div>

                  {/* DOCUMENT IDENTIFIERS */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="h-5 w-1 rounded-full bg-indigo-500" />
                      <h4 className="font-bold text-slate-800">เลขทะเบียนและเลขที่หนังสือ</h4>
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขทะเบียน</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={registrationNumberSearch}
                          onChange={(event) => {
                            setRegistrationNumberSearch(event.target.value);
                            setCurrentPage(1);
                          }}
                          placeholder="ค้นหาเลขทะเบียน"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขที่หนังสือ</label>
                        <input
                          type="text"
                          value={bookNumberSearch}
                          onChange={(event) => {
                            setBookNumberSearch(event.target.value);
                            setCurrentPage(1);
                          }}
                          placeholder="เช่น กห 0511.1/"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขทะเบียนตั้งแต่</label>
                        <input
                          type="number"
                          min="1"
                          value={registrationNoFrom}
                          onChange={(event) => {
                            setRegistrationNoFrom(event.target.value);
                            setCurrentPage(1);
                          }}
                          placeholder="เลขเริ่มต้น"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขทะเบียนถึง</label>
                        <input
                          type="number"
                          min={registrationNoFrom || 1}
                          value={registrationNoTo}
                          onChange={(event) => {
                            setRegistrationNoTo(event.target.value);
                            setCurrentPage(1);
                          }}
                          placeholder="เลขสิ้นสุด"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                    </div>
                  </div>

                  {/* DOCUMENT ATTRIBUTES */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="h-5 w-1 rounded-full bg-blue-600" />
                      <h4 className="font-bold text-slate-800">รายละเอียดเอกสาร</h4>
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">ปีทะเบียน</label>
                        <select
                          value={yearFilter}
                          onChange={(event) => {
                            setYearFilter(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="">ทุกปีทะเบียน</option>
                          {availableYears.map((year) => (
                            <option key={year} value={String(year)}>พ.ศ. {year}</option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">ประเภทเอกสาร</label>
                        <select
                          value={documentTypeFilter}
                          onChange={(event) => {
                            setDocumentTypeFilter(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="">ทุกประเภทเอกสาร</option>
                          {availableDocumentTypes.map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">ความเร่งด่วน</label>
                        <select
                          value={urgencyFilter}
                          onChange={(event) => {
                            setUrgencyFilter(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="">ทุกระดับความเร่งด่วน</option>
                          {URGENCY_OPTIONS.map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">สถานะเอกสาร</label>
                        <select
                          value={deletedFilter}
                          onChange={(event) => {
                            setDeletedFilter(event.target.value as DeletedFilter);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="all">ทุกสถานะ</option>
                          <option value="active">เอกสารปกติ</option>
                          <option value="deleted">เอกสารถูกลบ</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* SENDER / RECEIVER */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="h-5 w-1 rounded-full bg-violet-500" />
                      <h4 className="font-bold text-slate-800">หน่วยงานที่เกี่ยวข้อง</h4>
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">ผู้ส่ง / หน่วยงานต้นทาง</label>
                        <select
                          value={senderFilter}
                          onChange={(event) => {
                            setSenderFilter(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="">ทุกผู้ส่ง</option>
                          {availableSenders.map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">ผู้รับ / หน่วยงานปลายทาง</label>
                        <select
                          value={receiverFilter}
                          onChange={(event) => {
                            setReceiverFilter(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        >
                          <option value="">ทุกผู้รับ</option>
                          {availableReceivers.map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* DATE RANGES */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="h-5 w-1 rounded-full bg-emerald-500" />
                      <h4 className="font-bold text-slate-800">ช่วงวันที่</h4>
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่เอกสารตั้งแต่</label>
                        <input
                          type="date"
                          value={documentDateFrom}
                          max={documentDateTo || undefined}
                          onChange={(event) => {
                            setDocumentDateFrom(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่เอกสารถึง</label>
                        <input
                          type="date"
                          value={documentDateTo}
                          min={documentDateFrom || undefined}
                          onChange={(event) => {
                            setDocumentDateTo(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่บันทึกตั้งแต่</label>
                        <input
                          type="date"
                          value={createdDateFrom}
                          max={createdDateTo || undefined}
                          onChange={(event) => {
                            setCreatedDateFrom(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่บันทึกถึง</label>
                        <input
                          type="date"
                          value={createdDateTo}
                          min={createdDateFrom || undefined}
                          onChange={(event) => {
                            setCreatedDateTo(event.target.value);
                            setCurrentPage(1);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                        />
                      </div>
                    </div>
                  </div>

                  {/* CLEAR */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                    <p className="text-xs text-slate-500">
                      ตัวกรองค้นหาจากเอกสารทั้งหมดในหมวดนี้ ไม่จำกัดเฉพาะหน้าที่กำลังแสดง
                    </p>
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <span>↺</span>
                      ล้างตัวกรองทั้งหมด
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Result Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#FDF8F9] px-5 py-3">

              <p className="text-xs text-slate-500">
                พบ{" "}
                <span className="font-bold text-[#7F1D2D]">
                  {totalDocuments.toLocaleString("th-TH")}
                </span>
                {" "}รายการ
              </p>

              <p className="text-xs text-slate-400">
                หน้า {currentPage} จาก {Math.max(totalPages, 1)}
              </p>

            </div>

            {/* Empty State */}
            {documents.length === 0 ? (
              <div className="px-6 py-20 text-center">

                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[#F5E8EB] text-4xl">
                  🔐
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-700">
                  {(activeFilterCount > 0)
                    ? "ไม่พบรายการที่ค้นหา"
                    : "ยังไม่มีเอกสารลับมากในระบบ"}
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  {(activeFilterCount > 0)
                    ? "กรุณาปรับคำค้นหาหรือตัวกรองแล้วลองอีกครั้ง"
                    : "รายการเอกสารลงรับทั่วไป ลับมากจะแสดงที่นี่"}
                </p>

                {(activeFilterCount > 0) && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="mt-5 rounded-xl bg-[#7F1D2D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#641525]"
                  >
                    ล้างคำค้นหา
                  </button>
                )}

              </div>
            ) : (
              <>
                {/* Table */}
                <div className="overflow-x-auto">

                  <table className="w-full min-w-[1100px] text-left text-sm">

                    <thead className="bg-[#7F1D2D] text-xs font-bold tracking-wide text-white">
                      <tr>
                        <th className="w-[8%] px-5 py-5">เลขที่รับ</th>
                        <th className="w-[8%] px-5 py-5">เลขที่หนังสือ</th>
                        <th className="px-5 py-5">จาก / ถึง</th>
<th className="w-[35%] px-5 py-5">
  เรื่อง / การปฏิบัติ
</th>
                        <th className="w-[10%] px-5 py-5">วันที่ลงรับ</th>
                        <th className="w-[8%] px-5 py-5">ความเร่งด่วน</th>
                        <th className="px-5 py-5 text-center">จัดการ</th>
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
                                ? "bg-white hover:bg-[#FDF3F5]"
                                : "bg-[#FDF8F9] hover:bg-[#FDF3F5]"
                          }`}
                        >

                          {/* Registration Number */}
                          <td className="whitespace-nowrap px-5 py-5">

                            <span className="inline-flex min-w-12 items-center justify-center rounded-lg border border-[#E8C9D0] bg-[#F5E8EB] px-3 py-2 font-extrabold text-[#7F1D2D]">
                              {document.registration_number}
                            </span>

                            {document.is_deleted && (
                              <span className="ml-2 inline-flex rounded-md border border-red-200 bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700">
                                ถูกลบ
                              </span>
                            )}

                          </td>

                          {/* Book Number */}
                          <td className="px-5 py-5">
                            <span className="font-medium text-slate-600">
                              {document.book_number || "-"}
                            </span>
                          </td>

                          {/* Sender / Receiver */}
                          <td className="px-5 py-5">

                            <div className="space-y-2">

                              <div>
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  จาก
                                </p>

                                <p className="font-semibold text-slate-700">
                                  {document.sender_name || "-"}
                                </p>
                              </div>

                              <div className="border-t border-slate-100 pt-2">
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  ถึง
                                </p>

                                <p className="text-slate-600">
                                  {document.receiver_name || "-"}
                                </p>
                              </div>

                            </div>

                          </td>

                          {/* Title / Action */}
                          <td className="px-5 py-5">

<p
  className={`min-w-0 whitespace-normal break-all font-bold leading-6 ${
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
                                onClick={() => handleEditClick(document)}
                                className="group flex w-full items-start gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-left text-xs leading-6 text-slate-600 transition hover:border-[#9B3046] hover:bg-[#FDF3F5] hover:text-[#7F1D2D] disabled:cursor-not-allowed disabled:opacity-50"
                              >

                                <span className="mt-0.5 text-sm text-[#7F1D2D]">
                                  ✎
                                </span>

<span className="min-w-0 flex-1 whitespace-normal break-all">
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

                          {/* Date */}
                          <td className="whitespace-nowrap px-5 py-5">

                            <div className="flex items-center gap-2 text-slate-600">
                              <span className="text-slate-400">📅</span>

                              {formatDate(
                               document.created_at
                              )}
                            </div>

                          </td>

                          {/* Urgency */}
                          <td className="px-5 py-5">

                            <span
                              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold ${getUrgencyStyle(document.urgency)}`}
                            >
                              <span>●</span>
                              {document.urgency || "ปกติ"}
                            </span>

                          </td>

                          {/* Action Buttons */}
                          <td className="px-5 py-5">

                            <div className="flex min-w-[145px] flex-col gap-2">

                              <Link
                                to={`/documents/${document.id}`}
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E8C9D0] bg-[#F5E8EB] px-3 py-2.5 text-xs font-bold text-[#7F1D2D] transition hover:border-[#7F1D2D] hover:bg-[#7F1D2D] hover:text-white"
                              >
                                <span>👁</span>
                                ดูรายละเอียด
                              </Link>

                              {!document.is_deleted && (
                                <>

                                  <Link
                                    to={`/documents/${document.id}/edit`}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-700 transition hover:border-amber-500 hover:bg-amber-500 hover:text-white"
                                  >
                                    <span>✎</span>
                                    แก้ไขข้อมูล
                                  </Link>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteClick(document)
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-600 transition hover:border-red-500 hover:bg-red-500 hover:text-white"
                                  >
                                    <span>🗑</span>
                                    ลบเอกสาร
                                  </button>

                                </>
                              )}

                              {document.is_deleted && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-xs font-bold text-red-700">

                                  <div>🗑 ถูกลบแล้ว</div>

                                  <div className="mt-2 font-normal">
                                    ผู้ลบ: {document.deleted_by_name || "ไม่ทราบ"}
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

                {/* Footer + Pagination */}
                <div className="border-t border-[#E8C9D0] bg-[#FDF8F9] px-5 py-5">

                  <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">

                    {/* Item Count */}
                    <div className="text-sm text-slate-500">

                      แสดง{" "}

                      <span className="font-bold text-[#7F1D2D]">
                        {totalDocuments === 0
                          ? 0
                          : ((currentPage - 1) * ITEMS_PER_PAGE + 1).toLocaleString("th-TH")}
                      </span>

                      {" - "}

                      <span className="font-bold text-[#7F1D2D]">
                        {Math.min(
                          currentPage * ITEMS_PER_PAGE,
                          totalDocuments
                        ).toLocaleString("th-TH")}
                      </span>

                      {" จาก "}

                      <span className="font-bold text-slate-800">
                        {totalDocuments.toLocaleString("th-TH")}
                      </span>

                      {" รายการ"}

                    </div>

                    {/* Pagination */}
                    <div className="flex flex-wrap items-center justify-center gap-2">

                      <button
                        type="button"
                        onClick={() =>
                          setCurrentPage((prev) => Math.max(prev - 1, 1))
                        }
                        disabled={currentPage === 1}
                        className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-[#9B3046] hover:bg-[#FDF3F5] hover:text-[#7F1D2D] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ← ก่อนหน้า
                      </button>

                      {currentPage > 3 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setCurrentPage(1)}
                            className="h-10 min-w-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-600 transition hover:bg-[#FDF3F5] hover:text-[#7F1D2D]"
                          >
                            1
                          </button>

                          {currentPage > 4 && (
                            <span className="px-1 text-slate-400">
                              ...
                            </span>
                          )}
                        </>
                      )}

                      {getPageNumbers().map((page) => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`h-10 min-w-10 rounded-lg px-3 text-sm font-bold transition ${
                            currentPage === page
                              ? "bg-gradient-to-r from-[#641525] to-[#9B3046] text-white shadow-md shadow-rose-900/20"
                              : "border border-slate-200 bg-white text-slate-600 hover:border-[#9B3046] hover:bg-[#FDF3F5] hover:text-[#7F1D2D]"
                          }`}
                        >
                          {page}
                        </button>
                      ))}

                      {currentPage < totalPages - 2 && (
                        <>
                          {currentPage < totalPages - 3 && (
                            <span className="px-1 text-slate-400">
                              ...
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => setCurrentPage(totalPages)}
                            className="h-10 min-w-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-600 transition hover:bg-[#FDF3F5] hover:text-[#7F1D2D]"
                          >
                            {totalPages}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPages)
                          )
                        }
                        disabled={
                          currentPage >= totalPages ||
                          totalPages === 0
                        }
                        className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-[#9B3046] hover:bg-[#FDF3F5] hover:text-[#7F1D2D] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ถัดไป →
                      </button>

                    </div>

                  </div>

                  {/* Confidential Label */}
                  <div className="mt-5 flex justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#E8C9D0] bg-[#F5E8EB] px-4 py-1.5 text-xs font-bold text-[#7F1D2D]">
                      🔐 เอกสารลับมาก
                    </span>
                  </div>

                </div>

              </>
            )}

          </section>
        )}

        {/* Footer */}
        <footer className="mt-8 pb-5 text-center text-xs text-slate-400">
          TOP SECRET DOCUMENT MANAGEMENT SYSTEM
          <span className="mx-2">·</span>
          ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
        </footer>

      </main>

      {/* Edit Form */}
      {selectedDocument && (
        <Editform
          variant="topsecret"
          isOpen={showEditForm}
          onClose={handleCloseClick}
          currentData={
            selectedDocument.action ||
            "ยังไม่มีข้อมูลการปฏิบัติ"
          }
          onSave={handleSaveClick}
        />
      )}

    </div>
  );
}
