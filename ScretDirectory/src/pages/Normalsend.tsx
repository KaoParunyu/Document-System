import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../api/axios.js";

// ============================================================
// TYPES
// ============================================================

interface Document {
  id: number | string;
  registration_year: number;
  registration_number: number;
  book_number: string | null;
  title: string;
  urgency: string | null;
  document_date: string | null;
  created_at: string | null;
  received_date: string | null;
  sender_name: string | null;
  receiver_name: string | null;
  recipient_detail: string | null;
  action: string | null;
  remark: string | null;
  document_method_id: number | string | null;
  document_type_id?: number | string | null;
  document_type_name?: string | null;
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

type DeletedFilter = "all" | "active" | "deleted";

// ============================================================
// CONSTANTS
// ============================================================

const METHOD_ID = 4;
const ITEMS_PER_PAGE = 25;

// ============================================================
// HELPERS
// ============================================================

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as {
      response?: { data?: { message?: string } };
    }).response;
    return response?.data?.message || "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์";
  }

  if (error instanceof Error) return error.message;
  return "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";
};

const normalizeText = (value: unknown): string =>
  String(value ?? "").trim().toLocaleLowerCase("th-TH");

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

const formatDate = (date: string | null): string => {
  if (!date) return "-";
  const dateKey = getDateKey(date);
  if (!dateKey) return date;
  const parsedDate = new Date(`${dateKey}T00:00:00`);
  return parsedDate.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getUrgencyKey = (urgency: string | null): string => {
  const value = normalizeText(urgency).replace(/[\s-]+/g, "_");
  if (["most_urgent", "highest", "ด่วนที่สุด"].includes(value)) return "most_urgent";
  if (["very_urgent", "veryurgent", "ด่วนมาก"].includes(value)) return "very_urgent";
  if (["urgent", "ด่วน"].includes(value)) return "urgent";
  return "normal";
};

const getUrgencyStyle = (urgency: string | null) => {
  const value = getUrgencyKey(urgency);
  if (value === "most_urgent") {
    return { label: "ด่วนที่สุด", className: "bg-red-100 text-red-700 border-red-200" };
  }
  if (value === "very_urgent") {
    return { label: "ด่วนมาก", className: "bg-orange-100 text-orange-700 border-orange-200" };
  }
  if (value === "urgent") {
    return { label: "ด่วน", className: "bg-yellow-100 text-yellow-700 border-yellow-200" };
  }
  return { label: "ปกติ", className: "bg-slate-100 text-slate-600 border-slate-200" };
};

const getPageNumbers = (currentPage: number, totalPages: number) => {
  const pages: number[] = [];
  if (totalPages <= 5) {
    for (let page = 1; page <= totalPages; page += 1) pages.push(page);
    return pages;
  }
  let startPage = Math.max(1, currentPage - 2);
  let endPage = Math.min(totalPages, currentPage + 2);
  if (currentPage <= 3) {
    startPage = 1;
    endPage = 5;
  } else if (currentPage >= totalPages - 2) {
    startPage = totalPages - 4;
    endPage = totalPages;
  }
  for (let page = startPage; page <= endPage; page += 1) pages.push(page);
  return pages;
};

// ============================================================
// COMPONENT
// ============================================================

function Normalsend() {
  // โหลดข้อมูลทั้งหมดของ document_method_id นี้ก่อนกรองและแบ่งหน้า
  const [allDocuments, setAllDocuments] = useState<Document[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // ตัวกรอง: ซ่อนไว้ก่อนเพื่อให้หน้าไม่ยาวเกินไป
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [registrationNumberSearch, setRegistrationNumberSearch] = useState("");
  const [registrationNoFrom, setRegistrationNoFrom] = useState("");
  const [registrationNoTo, setRegistrationNoTo] = useState("");
  const [bookNumberSearch, setBookNumberSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [documentTypeFilter, setDocumentTypeFilter] = useState("");
  const [senderFilter, setSenderFilter] = useState("");
  const [receiverFilter, setReceiverFilter] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [createdDateFrom, setCreatedDateFrom] = useState("");
  const [createdDateTo, setCreatedDateTo] = useState("");
  const [documentDateFrom, setDocumentDateFrom] = useState("");
  const [documentDateTo, setDocumentDateTo] = useState("");
  const [receivedDateFrom, setReceivedDateFrom] = useState("");
  const [receivedDateTo, setReceivedDateTo] = useState("");
  const [deletedFilter, setDeletedFilter] = useState<DeletedFilter>("all");

  // แก้ไขการปฏิบัติ
  const [editingDocument, setEditingDocument] = useState<Document | null>(null);
  const [editAction, setEditAction] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  // ลบเอกสาร
  const [deletingId, setDeletingId] = useState<number | string | null>(null);

  // ----------------------------------------------------------
  // FETCH ALL DOCUMENTS
  // ----------------------------------------------------------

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
            document_method_id: METHOD_ID,
          },
        });

        if (!Array.isArray(firstResponse.data.data)) {
          throw new Error("รูปแบบข้อมูลที่ได้รับจากเซิร์ฟเวอร์ไม่ถูกต้อง");
        }

        const allRows: Document[] = [...firstResponse.data.data];
        const serverTotalPages = Math.max(
          1,
          Number(firstResponse.data.pagination?.totalPages || 1)
        );

        // ดึงทีละ 4 หน้า เพื่อลดจำนวน request ที่ทำงานพร้อมกัน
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
                  document_method_id: METHOD_ID,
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
        const methodDocuments = allRows.filter(
          (document) => Number(document.document_method_id) === METHOD_ID
        );
        setAllDocuments(methodDocuments);
        setCurrentPage(1);
      } catch (err) {
        console.error("Fetch documents error:", err);
        if (isMounted) {
          setAllDocuments([]);
          setError(getErrorMessage(err));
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

  // ----------------------------------------------------------
  // FILTER OPTIONS
  // ----------------------------------------------------------

  const availableYears = useMemo(
    () => Array.from(new Set(
      allDocuments
        .map((document) => Number(document.registration_year))
        .filter((year) => Number.isSafeInteger(year) && year > 0)
    )).sort((a, b) => b - a),
    [allDocuments]
  );

  const availableDocumentTypes = useMemo(
    () => Array.from(new Set(
      allDocuments
        .map((document) => String(document.document_type_name || "").trim())
        .filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, "th")),
    [allDocuments]
  );

  const availableSenders = useMemo(
    () => Array.from(new Set(
      allDocuments
        .map((document) => String(document.sender_name || "").trim())
        .filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, "th")),
    [allDocuments]
  );

  const availableReceivers = useMemo(
    () => Array.from(new Set(
      allDocuments
        .map((document) => String(document.receiver_name || document.recipient_detail || "").trim())
        .filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, "th")),
    [allDocuments]
  );

  // ----------------------------------------------------------
  // FILTER THE COMPLETE DATASET
  // ----------------------------------------------------------

  const filteredDocuments = useMemo(() => {
    const keyword = normalizeText(search);
    const registrationKeyword = registrationNumberSearch.trim();
    const bookKeyword = normalizeText(bookNumberSearch);
    const senderKeyword = normalizeText(senderFilter);
    const receiverKeyword = normalizeText(receiverFilter);

    return allDocuments.filter((document) => {
      if (keyword) {
        const searchableValues = [
          document.registration_number,
          document.registration_year,
          document.book_number,
          document.title,
          document.sender_name,
          document.receiver_name,
          document.recipient_detail,
          document.action,
          document.remark,
          document.document_type_name,
        ];
        if (!searchableValues.some((value) => normalizeText(value).includes(keyword))) {
          return false;
        }
      }

      if (
        registrationKeyword &&
        !String(document.registration_number ?? "").includes(registrationKeyword)
      ) return false;

      if (bookKeyword && !normalizeText(document.book_number).includes(bookKeyword)) {
        return false;
      }

      const registrationNumber = Number(document.registration_number);
      if (registrationNoFrom !== "") {
        const from = Number(registrationNoFrom);
        if (!Number.isFinite(registrationNumber) || registrationNumber < from) return false;
      }
      if (registrationNoTo !== "") {
        const to = Number(registrationNoTo);
        if (!Number.isFinite(registrationNumber) || registrationNumber > to) return false;
      }

      if (yearFilter && String(document.registration_year) !== yearFilter) return false;
      if (documentTypeFilter && String(document.document_type_name || "") !== documentTypeFilter) {
        return false;
      }
      if (senderKeyword && !normalizeText(document.sender_name).includes(senderKeyword)) {
        return false;
      }
      const receiverValue = document.receiver_name || document.recipient_detail || "";
      if (receiverKeyword && !normalizeText(receiverValue).includes(receiverKeyword)) {
        return false;
      }
      if (urgencyFilter && getUrgencyKey(document.urgency) !== urgencyFilter) return false;

      const documentDate = getDateKey(document.document_date);
      if (documentDateFrom && (!documentDate || documentDate < documentDateFrom)) return false;
      if (documentDateTo && (!documentDate || documentDate > documentDateTo)) return false;

      const receivedDate = getDateKey(document.received_date);
      if (receivedDateFrom && (!receivedDate || receivedDate < receivedDateFrom)) return false;
      if (receivedDateTo && (!receivedDate || receivedDate > receivedDateTo)) return false;

      if (deletedFilter === "active" && document.is_deleted) return false;
      if (deletedFilter === "deleted" && !document.is_deleted) return false;
      return true;
    });
  }, [
    allDocuments,
    search,
    registrationNumberSearch,
    registrationNoFrom,
    registrationNoTo,
    bookNumberSearch,
    yearFilter,
    documentTypeFilter,
    senderFilter,
    receiverFilter,
    urgencyFilter,
    documentDateFrom,
    documentDateTo,
    receivedDateFrom,
    receivedDateTo,
    deletedFilter,
  ]);

  const totalDocuments = filteredDocuments.length;
  const totalPages = Math.max(1, Math.ceil(totalDocuments / ITEMS_PER_PAGE));
  const documents = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredDocuments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredDocuments, currentPage]);

  const activeFilterCount = [
    Boolean(search.trim()),
    Boolean(registrationNumberSearch.trim()),
    Boolean(registrationNoFrom),
    Boolean(registrationNoTo),
    Boolean(bookNumberSearch.trim()),
    Boolean(yearFilter),
    Boolean(documentTypeFilter),
    Boolean(senderFilter),
    Boolean(receiverFilter),
    Boolean(urgencyFilter),
    Boolean(documentDateFrom),
    Boolean(documentDateTo),
    Boolean(receivedDateFrom),
    Boolean(receivedDateTo),
    deletedFilter !== "all",
  ].filter(Boolean).length;

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  // ----------------------------------------------------------
  // FILTER ACTIONS
  // ----------------------------------------------------------

  const clearFilters = () => {
    setSearch("");
    setRegistrationNumberSearch("");
    setRegistrationNoFrom("");
    setRegistrationNoTo("");
    setBookNumberSearch("");
    setYearFilter("");
    setDocumentTypeFilter("");
    setSenderFilter("");
    setReceiverFilter("");
    setUrgencyFilter("");
    setDocumentDateFrom("");
    setDocumentDateTo("");
    setReceivedDateFrom("");
    setReceivedDateTo("");
    setDeletedFilter("all");
    setCurrentPage(1);
  };

  const refreshDocuments = () => {
    setCurrentPage(1);
    setRefreshKey((previous) => previous + 1);
  };

  // ----------------------------------------------------------
  // EDIT ACTION
  // ----------------------------------------------------------

  const openEditAction = (document: Document) => {
    if (document.is_deleted) return;
    setEditingDocument(document);
    setEditAction(document.action || "");
  };

  const closeEditAction = () => {
    if (savingAction) return;
    setEditingDocument(null);
    setEditAction("");
  };

  const handleSaveAction = async () => {
    if (!editingDocument) return;
    try {
      setSavingAction(true);
      await api.patch(`/documents/${editingDocument.id}/action`, {
        action: editAction.trim(),
      });
      setEditingDocument(null);
      setEditAction("");
      refreshDocuments();
    } catch (err) {
      alert(getErrorMessage(err));
    } finally {
      setSavingAction(false);
    }
  };

  // ----------------------------------------------------------
  // SOFT DELETE
  // ----------------------------------------------------------

  const handleDeleteDocument = async (document: Document) => {
    if (document.is_deleted) return;
    const confirmed = window.confirm(
      `คุณต้องการลบเอกสารเลขส่ง ${document.registration_number} ใช่หรือไม่?\n\n` +
      "เอกสารจะถูกทำเครื่องหมายว่าถูกลบ และรายการส่งที่ยังรอรับจะถูกดึงกลับโดยอัตโนมัติ"
    );
    if (!confirmed) return;

    try {
      setDeletingId(document.id);
      await api.delete(`/documents/${document.id}`);
      alert("ลบเอกสารเรียบร้อยแล้ว");
      refreshDocuments();
    } catch (err) {
      alert(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <Navbar  />

      <header className="bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978] text-white shadow-lg">
        <div className="mx-auto max-w-[1500px] px-5 py-9 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-widest text-blue-200">
                <span>DOCUMENT MANAGEMENT SYSTEM</span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 tracking-normal">CONFIDENTIAL</span>
              </div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">ส่งเอกสารทั่วไป ลับ</h1>
              <p className="mt-2 text-sm text-blue-100">จัดการรายการเอกสารลับที่ส่งออกทั่วไป</p>
            </div>
            <Link to="/indepartment" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-white/20">
              <span>←</span> กลับไปหน้าเมนู
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-8">
        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <Link to="/home" className="transition hover:text-blue-700">หน้าหลัก</Link>
          <span>/</span>
          <Link to="/indepartment" className="transition hover:text-blue-700">เอกสารแผนก</Link>
          <span>/</span>
          <span className="font-semibold text-blue-800">ส่งเอกสารทั่วไป ลับ</span>
        </div>

        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-8 rounded-full bg-blue-700" />
              <span className="text-xs font-bold tracking-widest text-[#193b62]">DOCUMENT MANAGEMENT</span>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">จัดการรายการเอกสาร</h2>
            <p className="mt-2 text-sm text-slate-500">ตรวจสอบ ค้นหา และจัดการเอกสารที่ส่งออกทั่วไป</p>
          </div>
          <Link to="/insendsimple?method=4" className="group inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#174477] to-[#2465a3] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-1 hover:shadow-xl">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-xl transition group-hover:rotate-90">+</span>
            ส่งเอกสารใหม่
          </Link>
        </div>

        {/* SUMMARY */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">เอกสารในหมวดนี้ทั้งหมด</p>
                <p className="mt-2 text-3xl font-bold text-[#193b62]">{allDocuments.length.toLocaleString("th-TH")}</p>
                <p className="mt-1 text-xs text-slate-400">จำนวนข้อมูลทั้งหมดก่อนใช้ตัวกรอง</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">📤</div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">ผลลัพธ์หลังกรอง</p>
                <p className="mt-2 text-3xl font-bold text-slate-800">{totalDocuments.toLocaleString("th-TH")}</p>
                <p className="mt-1 text-xs text-slate-400">แสดง {documents.length.toLocaleString("th-TH")} รายการในหน้านี้</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-2xl">📄</div>
            </div>
          </div>
        </div>

        {/* DOCUMENT LIST + ADVANCED FILTERS */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf3fa] text-xl text-[#193b62]">📋</div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-800">รายการส่งเอกสารทั่วไป ลับ</h3>
                  <p className="mt-1 text-xs text-slate-400">ค้นหาจากเอกสารทั้งหมดในหมวดนี้ ไม่จำกัดเฉพาะหน้าที่กำลังแสดง</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-slate-500">
                  {activeFilterCount > 0 ? `กำลังใช้ตัวกรอง ${activeFilterCount} เงื่อนไข` : "ยังไม่ได้เลือกตัวกรองเพิ่มเติม"}
                </span>
                <button type="button" onClick={() => setShowFilters((current) => !current)} aria-expanded={showFilters} aria-controls="send-document-filter-panel" className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold shadow-sm transition ${showFilters ? "border-blue-700 bg-[#193b62] text-white hover:bg-[#142d4e]" : "border-blue-200 bg-blue-50 text-[#1b4775] hover:border-blue-300 hover:bg-blue-100"}`}>
                  <span aria-hidden="true">⚙</span>
                  {showFilters ? "ซ่อนตัวกรอง" : "แสดงตัวกรอง"}
                  {activeFilterCount > 0 && <span className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs ${showFilters ? "bg-white/15 text-white" : "bg-blue-700 text-white"}`}>{activeFilterCount}</span>}
                  <span className={`text-base transition-transform ${showFilters ? "rotate-180" : ""}`} aria-hidden="true">⌄</span>
                </button>
                <button type="button" onClick={refreshDocuments} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">↻ รีเฟรช</button>
              </div>
            </div>

            {showFilters && (
              <div id="send-document-filter-panel" className="mt-5 space-y-5">
                {/* SEARCH */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="mb-3">
                    <h4 className="font-bold text-slate-800">ค้นหาด้วยคำสำคัญ</h4>
                    <p className="mt-1 text-xs text-slate-500">ค้นหาได้จากเลขส่ง ปีทะเบียน เลขหนังสือ ชื่อเรื่อง ผู้ส่ง ผู้รับ ประเภทเอกสาร การปฏิบัติ และหมายเหตุการส่ง</p>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                    <input type="text" value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="พิมพ์คำค้นหา..." className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50" />
                  </div>
                </div>

                {/* IDENTIFIERS */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2"><span className="h-5 w-1 rounded-full bg-indigo-500" /><h4 className="font-bold text-slate-800">เลขส่งและเลขที่หนังสือ</h4></div>
                  <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขส่งที่ต้องการค้นหา</label><input type="text" inputMode="numeric" value={registrationNumberSearch} onChange={(event) => { setRegistrationNumberSearch(event.target.value); setCurrentPage(1); }} placeholder="ระบุเลขส่ง" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขที่หนังสือ</label><input type="text" value={bookNumberSearch} onChange={(event) => { setBookNumberSearch(event.target.value); setCurrentPage(1); }} placeholder="เช่น กห 0511.1/" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขส่งตั้งแต่</label><input type="number" min="1" value={registrationNoFrom} onChange={(event) => { setRegistrationNoFrom(event.target.value); setCurrentPage(1); }} placeholder="เลขเริ่มต้น" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">เลขส่งถึง</label><input type="number" min={registrationNoFrom || 1} value={registrationNoTo} onChange={(event) => { setRegistrationNoTo(event.target.value); setCurrentPage(1); }} placeholder="เลขสิ้นสุด" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                  </div>
                </div>

                {/* DOCUMENT DETAILS */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2"><span className="h-5 w-1 rounded-full bg-blue-600" /><h4 className="font-bold text-slate-800">รายละเอียดเอกสาร</h4></div>
                  <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">ปีทะเบียน</label><select value={yearFilter} onChange={(event) => { setYearFilter(event.target.value); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"><option value="">ทุกปีทะเบียน</option>{availableYears.map((year) => <option key={year} value={String(year)}>พ.ศ. {year}</option>)}</select></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">ประเภทเอกสาร</label><select value={documentTypeFilter} onChange={(event) => { setDocumentTypeFilter(event.target.value); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"><option value="">ทุกประเภทเอกสาร</option>{availableDocumentTypes.map((name) => <option key={name} value={name}>{name}</option>)}</select></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">ความเร่งด่วน</label><select value={urgencyFilter} onChange={(event) => { setUrgencyFilter(event.target.value); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"><option value="">ทุกระดับความเร่งด่วน</option><option value="normal">ปกติ</option><option value="urgent">ด่วน</option><option value="very_urgent">ด่วนมาก</option><option value="most_urgent">ด่วนที่สุด</option></select></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">สถานะเอกสาร</label><select value={deletedFilter} onChange={(event) => { setDeletedFilter(event.target.value as DeletedFilter); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"><option value="all">ทุกสถานะ</option><option value="active">เอกสารปกติ</option><option value="deleted">เอกสารถูกลบ</option></select></div>
                  </div>
                </div>

                {/* PARTIES */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2"><span className="h-5 w-1 rounded-full bg-violet-500" /><h4 className="font-bold text-slate-800">ผู้ส่งและผู้รับ</h4></div>
                  <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">ผู้ส่ง / หน่วยงานต้นทาง</label><input list="send-sender-options" type="text" value={senderFilter} onChange={(event) => { setSenderFilter(event.target.value); setCurrentPage(1); }} placeholder="พิมพ์หรือเลือกชื่อผู้ส่ง" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /><datalist id="send-sender-options">{availableSenders.map((name) => <option key={name} value={name} />)}</datalist></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">ผู้รับ / หน่วยงานปลายทาง</label><input list="send-receiver-options" type="text" value={receiverFilter} onChange={(event) => { setReceiverFilter(event.target.value); setCurrentPage(1); }} placeholder="พิมพ์หรือเลือกชื่อผู้รับ" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /><datalist id="send-receiver-options">{availableReceivers.map((name) => <option key={name} value={name} />)}</datalist></div>
                  </div>
                </div>

                {/* DATE RANGES */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2"><span className="h-5 w-1 rounded-full bg-emerald-500" /><h4 className="font-bold text-slate-800">ช่วงวันที่</h4></div>
                  <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่บันทึกตั้งแต่</label><input type="date" value={createdDateFrom} max={createdDateTo || undefined} onChange={(event) => { setCreatedDateFrom(event.target.value); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                    <div><label className="mb-1.5 block text-xs font-semibold text-slate-600">วันที่บันทึกถึง</label><input type="date" value={createdDateTo} min={createdDateFrom || undefined} onChange={(event) => { setCreatedDateTo(event.target.value); setCurrentPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></div>
                   </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                  <p className="text-xs text-slate-500">เงื่อนไขทั้งหมดใช้กับข้อมูลในหมวดนี้ก่อนแบ่งหน้า 25 รายการ</p>
                  <button type="button" onClick={clearFilters} className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50">↺ ล้างตัวกรองทั้งหมด</button>
                </div>
              </div>
            )}
          </div>

          {/* ERROR */}
          {error && <div className="m-5 rounded-xl border border-red-200 bg-red-50 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-red-700">{error}</p><button type="button" onClick={refreshDocuments} className="rounded-lg bg-red-100 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-200">ลองอีกครั้ง</button></div></div>}


{/* TABLE */}
<div className="overflow-x-auto">
  <table className="w-full min-w-[1290px] table-fixed border-collapse text-left text-sm">
    <thead>
      <tr className="bg-[#f1f5f9] text-xs font-semibold uppercase tracking-wide text-slate-600">
        <th className="w-[80px] whitespace-nowrap px-3 py-4 text-center">เลขส่ง</th>
        <th className="w-[120px] px-3 py-4">เลขที่หนังสือ</th>
        <th className="w-[170px] px-3 py-4">ผู้ส่ง / ผู้รับ</th>
        <th className="w-[340px] px-3 py-4">เรื่อง</th>
        <th className="w-[230px] px-3 py-4">การปฏิบัติ</th>
        <th className="w-[120px] px-3 py-4">วันที่บันทึก</th>
        <th className="w-[120px] px-3 py-4">ความเร่งด่วน</th>
        <th className="w-[160px] px-3 py-4 text-center">จัดการ</th>
      </tr>
    </thead>

    <tbody className="divide-y divide-slate-100">
      {loading && (
        <tr>
          <td colSpan={8} className="px-4 py-16 text-center text-slate-500">
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-[#1e4978]" />
              <span>กำลังโหลดข้อมูล...</span>
            </div>
          </td>
        </tr>
      )}

      {!loading && !error && documents.length === 0 && (
        <tr>
          <td colSpan={8} className="px-4 py-16 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="text-4xl">📂</div>
              <p className="font-medium text-slate-600">ไม่พบรายการเอกสาร</p>
              <p className="text-sm text-slate-400">
                {activeFilterCount > 0
                  ? "ไม่พบเอกสารที่ตรงกับเงื่อนไขตัวกรอง"
                  : "ยังไม่มีรายการในหมวดนี้"}
              </p>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-1 text-sm font-semibold text-[#193b62] underline"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </td>
        </tr>
      )}

      {!loading && documents.map((document) => {
        const urgency = getUrgencyStyle(document.urgency);
        const isDeleted = document.is_deleted === true;

        return (
          <tr
            key={document.id}
            className={`transition ${
              isDeleted
                ? "bg-red-50/70 text-slate-400"
                : "hover:bg-blue-50/40"
            }`}
          >
            {/* เลขส่ง */}
            <td className="whitespace-nowrap px-4 py-4 text-center">
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={`inline-flex min-w-12 items-center justify-center rounded-lg border px-3 py-2 font-extrabold ${
                    isDeleted
                      ? "border-red-200 bg-red-50 text-red-400 line-through"
                      : "border-blue-100 bg-blue-50 text-[#1b4775]"
                  }`}
                >
                  {document.registration_number}
                </span>

                {isDeleted && (
                  <span className="inline-flex rounded-md border border-red-200 bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700">
                    ถูกลบ
                  </span>
                )}
              </div>
            </td>

            {/* เลขที่หนังสือ */}
            <td className="break-all px-3 py-4 font-medium text-slate-700">
              {document.book_number || "-"}
            </td>

            {/* ผู้ส่ง / ผู้รับ */}
            <td className="min-w-0 break-words px-3 py-4">
              <div className="min-w-0 space-y-1">
                <p className="text-xs text-slate-400">ผู้ส่ง</p>
                <p className="break-words font-medium text-slate-700">
                  {document.sender_name || "-"}
                </p>

                <p className="pt-1 text-xs text-slate-400">ผู้รับ</p>
                <p className="break-words font-medium text-slate-700">
                  {document.receiver_name || document.recipient_detail || "-"}
                </p>
              </div>
            </td>

            {/* เรื่อง */}
            <td className="min-w-0 px-3 py-4">
              <p
                className={`min-w-0 whitespace-normal break-all font-medium ${
                  isDeleted
                    ? "text-slate-400 line-through"
                    : "text-slate-800"
                }`}
              >
                {document.title}
              </p>

              {isDeleted && (
                <div className="mt-2 min-w-0 space-y-1 break-words text-xs text-red-600">
                  <p>ผู้ลบ: {document.deleted_by_name || "-"}</p>
                  <p>วันที่ลบ: {formatDate(document.deleted_at)}</p>
                  {document.delete_reason && (
                    <p>เหตุผล: {document.delete_reason}</p>
                  )}
                </div>
              )}
            </td>

            {/* การปฏิบัติ */}
            <td className="min-w-0 px-3 py-4">
              <button
                type="button"
                disabled={isDeleted}
                onClick={() => openEditAction(document)}
                className="group flex w-full min-w-0 items-start gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-left text-xs leading-6 text-slate-600 transition hover:border-[#2465a3] hover:bg-blue-50 hover:text-[#1b4775] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="mt-0.5 shrink-0 text-sm text-[#193b62]">
                  ✎
                </span>

                <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
                  {isDeleted
                    ? "เอกสารนี้ถูกลบแล้ว"
                    : document.action || "คลิกเพื่อเพิ่มข้อมูลการปฏิบัติ"}
                </span>

                {!isDeleted && (
                  <span className="shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100">
                    แก้ไข
                  </span>
                )}
              </button>
            </td>

            {/* วันที่บันทึก */}
            <td className="whitespace-nowrap px-3 py-4 text-slate-600">
              {formatDate(document.created_at)}
            </td>

            {/* ความเร่งด่วน */}
            <td className="whitespace-nowrap px-3 py-4">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-1 text-xs font-medium ${urgency.className}`}
              >
                {urgency.label}
              </span>
            </td>

            {/* จัดการ */}
            <td className="min-w-0 px-3 py-4">
              <div className="flex min-w-0 flex-col gap-2">
                <Link
                  to={`/documents/${document.id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#d8e5f3] bg-[#edf3fa] px-3 py-2.5 text-xs font-bold text-[#1b4775] transition hover:border-[#1b4775] hover:bg-[#193b62] hover:text-white"
                >
                  👁 ดูรายละเอียด
                </Link>

                {!isDeleted && (
                  <>
                    <Link
                      to={`/documents/${document.id}/edit`}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-700 transition hover:border-amber-500 hover:bg-amber-500 hover:text-white"
                    >
                      ✎ แก้ไขข้อมูล
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleDeleteDocument(document)}
                      disabled={deletingId === document.id}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-600 transition hover:border-red-500 hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      🗑 {deletingId === document.id ? "กำลังลบ..." : "ลบเอกสาร"}
                    </button>
                  </>
                )}

                {isDeleted && (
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
        );
      })}
    </tbody>
  </table>
</div>


          {/* PAGINATION */}
          {!loading && documents.length > 0 && <div className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-500">แสดง {((currentPage - 1) * ITEMS_PER_PAGE + 1).toLocaleString("th-TH")}–{Math.min(currentPage * ITEMS_PER_PAGE, totalDocuments).toLocaleString("th-TH")} จาก {totalDocuments.toLocaleString("th-TH")} รายการ · หน้า {currentPage} จาก {totalPages}</p><div className="flex flex-wrap items-center justify-center gap-1"><button type="button" onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">«</button><button type="button" onClick={() => setCurrentPage((previous) => Math.max(1, previous - 1))} disabled={currentPage === 1} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">ก่อนหน้า</button>{getPageNumbers(currentPage, totalPages).map((page) => <button key={page} type="button" onClick={() => setCurrentPage(page)} className={`min-w-9 rounded-lg px-3 py-2 text-sm font-medium transition ${currentPage === page ? "bg-[#193b62] text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-100"}`}>{page}</button>)}<button type="button" onClick={() => setCurrentPage((previous) => Math.min(totalPages, previous + 1))} disabled={currentPage === totalPages} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">ถัดไป</button><button type="button" onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">»</button></div></div>}
        </section>

        <div className="mt-6 flex items-center justify-center"><div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-[#193b62]"><span className="h-2 w-2 rounded-full bg-blue-700" />ระบบจัดการเอกสารลับทั่วไป</div></div>
      </main>

      {/* EDIT ACTION MODAL */}
      {editingDocument && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#193b62] px-6 py-4 text-white"><div><h3 className="text-lg font-semibold">แก้ไขการปฏิบัติ</h3><p className="mt-1 text-xs text-blue-100">เลขส่ง {editingDocument.registration_number}{editingDocument.book_number ? ` · ${editingDocument.book_number}` : ""}</p></div><button type="button" onClick={closeEditAction} disabled={savingAction} className="rounded-lg px-3 py-1 text-xl text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50">×</button></div>
        <div className="p-6"><label htmlFor="edit-action" className="mb-2 block text-sm font-semibold text-slate-700">รายละเอียดการปฏิบัติ</label><textarea id="edit-action" value={editAction} onChange={(event) => setEditAction(event.target.value)} rows={5} placeholder="ระบุรายละเอียดการปฏิบัติ..." className="w-full resize-y rounded-xl border border-slate-300 p-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#1e4978] focus:ring-2 focus:ring-blue-100" /><p className="mt-2 text-xs text-slate-400">ข้อมูลนี้ใช้บันทึกการดำเนินการหรือการปฏิบัติต่อเอกสาร</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={closeEditAction} disabled={savingAction} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">ยกเลิก</button><button type="button" onClick={handleSaveAction} disabled={savingAction} className="rounded-lg bg-[#193b62] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#142d4e] disabled:cursor-not-allowed disabled:opacity-60">{savingAction ? "กำลังบันทึก..." : "บันทึก"}</button></div></div>
      </div></div>}
    </div>
  );
}

export default Normalsend;
