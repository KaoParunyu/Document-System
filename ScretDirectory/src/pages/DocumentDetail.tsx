
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";

type IdType = number | string;

type DispatchStatus = "pending" | "received" | "recalled";

// ========================================
// ข้อมูลเอกสารหลัก
// ========================================

interface DocumentDetailData {
  id: IdType;
  registration_year: number;
  registration_number: number;
  document_date: string | null;
  book_number: string | null;
  title: string;
  document_type_id?: IdType | null;
  document_type_name?: string | null;
  urgency?: string | null;
  received_date?: string | null;
  imported_at?: string | null;
  document_method_id?: IdType | null;
  document_method_name?: string | null;
  sender_id?: IdType | null;
  sender_name?: string | null;
  receiver_id?: IdType | null;
  receiver_name?: string | null;
  recorder_id?: IdType | null;
  recorder_name?: string | null;
  action?: string | null;
  remark?: string | null;
  file_path?: string | null;
}

// ========================================
// ประวัติการส่งต่อเอกสาร
// ========================================

interface DepartmentDispatch {
  id: number;
  document_id: IdType;
  department_id: IdType;
  department_code?: string | null;
  department_name: string;
  sent_at: string | null;
  received_at: string | null;
  received_by: IdType | null;
  received_by_name?: string | null;
  status: DispatchStatus;
  remark: string | null;

  recalled_at?: string | null;
  recalled_by?: IdType | null;
  recalled_by_name?: string | null;
  recall_remark?: string | null;
}

// ========================================
// รายชื่อแผนก
// ========================================

interface DepartmentOption {
  id: IdType;
  department_code?: string | null;
  department_name: string;
}

// ========================================
// COMPONENT
// ========================================

export default function DocumentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // --------------------------------------
  // Document states
  // --------------------------------------

  const [document, setDocument] =
    useState<DocumentDetailData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // --------------------------------------
  // Dispatch states
  // --------------------------------------

  const [departmentDispatches, setDepartmentDispatches] =
    useState<DepartmentDispatch[]>([]);

  const [loadingDispatches, setLoadingDispatches] =
    useState(false);

  const [dispatchError, setDispatchError] = useState("");

  // --------------------------------------
  // Department states
  // --------------------------------------

  const [departments, setDepartments] =
    useState<DepartmentOption[]>([]);

  const [loadingDepartments, setLoadingDepartments] =
    useState(false);

  // --------------------------------------
  // Send document states
  // --------------------------------------

  const [showSendForm, setShowSendForm] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] =
    useState("");

  const [sendRemark, setSendRemark] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendSuccess, setSendSuccess] = useState("");

  // --------------------------------------
  // Recall document states
  // --------------------------------------

  const [recallTarget, setRecallTarget] =
    useState<DepartmentDispatch | null>(null);

  const [recallRemark, setRecallRemark] = useState("");
  const [recalling, setRecalling] = useState(false);
  const [recallError, setRecallError] = useState("");
  const [recallSuccess, setRecallSuccess] = useState("");

  // ======================================
  // Format date
  // ======================================

  const formatDate = (date: string | null | undefined) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleString("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // ======================================
  // Load document
  // ======================================

  const loadDocument = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/documents/${id}`);

      const documentData =
        response.data?.document ?? response.data;

      if (!documentData) {
        throw new Error("ไม่พบข้อมูลเอกสาร");
      }

      setDocument(documentData);
    } catch (err: unknown) {
      console.error("Load Document Error:", err);

      const message =
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลเอกสารได้";

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  // ======================================
  // Load dispatch history
  // ======================================

  const loadDispatches = useCallback(async () => {
    if (!id) return;

    try {
      setLoadingDispatches(true);
      setDispatchError("");

      const response = await api.get(
        `/document-departments/document/${id}`
      );

      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data?.departments ?? data?.dispatches ?? [];

      setDepartmentDispatches(
        Array.isArray(list) ? list : []
      );
    } catch (err) {
      console.error("Load Dispatches Error:", err);
      setDispatchError("ไม่สามารถโหลดประวัติการส่งต่อได้");
    } finally {
      setLoadingDispatches(false);
    }
  }, [id]); 

  // ======================================
  // Load departments
  // ======================================

  const loadDepartments = useCallback(async () => {
    try {
      setLoadingDepartments(true);

      const response = await api.get("/departments");

      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data?.departments ?? [];

      setDepartments(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Load Departments Error:", err);
      setSendError("ไม่สามารถโหลดรายชื่อแผนกได้");
    } finally {
      setLoadingDepartments(false);
    }
  }, []);

  // ======================================
  // Initial load
  // ======================================

  useEffect(() => {
    void loadDocument();
    void loadDispatches();
    void loadDepartments();
  }, [loadDocument, loadDispatches, loadDepartments]);

  // ======================================
  // Get PDF filename
  // ======================================

  const getFileName = (
    filePath: string | null | undefined
  ) => {
    if (!filePath) return "-";

    const normalizedPath = filePath.replace(/\\/g, "/");
    const fileName = normalizedPath.split("/").pop();

    return fileName || "ไฟล์เอกสาร PDF";
  };

  // ======================================
  // Open PDF
  // ======================================

  const handleOpenFile = async () => {
    if (!document?.id) return;

    try {
      const response = await api.get(
        `/documents/${document.id}/file`,
        {
          responseType: "blob",
        }
      );

      const fileBlob = new Blob([response.data], {
        type: "application/pdf",
      });

      const fileUrl = window.URL.createObjectURL(fileBlob);

      window.open(fileUrl, "_blank", "noopener,noreferrer");

      window.setTimeout(() => {
        window.URL.revokeObjectURL(fileUrl);
      }, 60000);
    } catch (err) {
      console.error("Open File Error:", err);
      alert("ไม่สามารถเปิดไฟล์เอกสารได้");
    }
  };

  // ======================================
  // Open send form
  // ======================================

  const openSendForm = () => {
    setSelectedDepartmentId("");
    setSendRemark("");
    setSendError("");
    setSendSuccess("");
    setShowSendForm(true);
  };

  // ======================================
  // Close send form
  // ======================================

  const closeSendForm = () => {
    if (sending) return;

    setShowSendForm(false);
    setSelectedDepartmentId("");
    setSendRemark("");
    setSendError("");
  };

  // ======================================
  // Send document
  // ======================================

  const handleSendDocument = async () => {
    if (!document) return;

    if (!selectedDepartmentId) {
      setSendError("กรุณาเลือกแผนกปลายทาง");
      return;
    }

    if (sendRemark.trim().length > 1000) {
      setSendError("รายละเอียดการส่งต้องไม่เกิน 1,000 ตัวอักษร");
      return;
    }

    const selectedDepartment = departments.find(
      (department) =>
        String(department.id) === selectedDepartmentId
    );

    if (!selectedDepartment) {
      setSendError("ไม่พบข้อมูลแผนกที่เลือก");
      return;
    }

    const alreadySent = departmentDispatches.some(
      (dispatch) =>
        String(dispatch.department_id) === selectedDepartmentId &&
        dispatch.status !== "recalled"
    );

    if (alreadySent) {
      setSendError(
        "เอกสารนี้ยังมีรายการส่งไปยังแผนกดังกล่าวอยู่"
      );
      return;
    }

    try {
      setSending(true);
      setSendError("");

      await api.post("/document-departments", {
        document_id: document.id,
        department_id: selectedDepartmentId,
        remark: sendRemark.trim() || null,
      });

      setShowSendForm(false);
      setSelectedDepartmentId("");
      setSendRemark("");

      setSendSuccess(
        `ส่งเอกสารไปยัง ${selectedDepartment.department_name} สำเร็จ`
      );

      await loadDispatches();
    } catch (err: unknown) {
      console.error("Send Document Error:", err);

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

      setSendError(
        message || "ไม่สามารถส่งต่อเอกสารได้"
      );
    } finally {
      setSending(false);
    }
  };

  // ======================================
  // Open recall form
  // ======================================

  const openRecallForm = (dispatch: DepartmentDispatch) => {
    if (dispatch.status !== "pending") return;

    setRecallTarget(dispatch);
    setRecallRemark("");
    setRecallError("");
    setRecallSuccess("");
  };

  // ======================================
  // Close recall form
  // ======================================

  const closeRecallForm = () => {
    if (recalling) return;

    setRecallTarget(null);
    setRecallRemark("");
    setRecallError("");
  };

  // ======================================
  // Recall document
  // ======================================

  const handleRecall = async () => {
    if (!recallTarget) return;

    const reason = recallRemark.trim();

    if (!reason) {
      setRecallError("กรุณาระบุเหตุผลในการดึงกลับเอกสาร");
      return;
    }

    if (reason.length > 500) {
      setRecallError("เหตุผลต้องไม่เกิน 500 ตัวอักษร");
      return;
    }

    try {
      setRecalling(true);
      setRecallError("");

      await api.patch(
        `/document-departments/${recallTarget.id}/recall`,
        {
          recall_remark: reason,
        }
      );

      setRecallTarget(null);
      setRecallRemark("");

      setRecallSuccess("ดึงกลับเอกสารสำเร็จ");

      await loadDispatches();
    } catch (err: unknown) {
      console.error("Recall Document Error:", err);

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

      setRecallError(
        message || "ไม่สามารถดึงกลับเอกสารได้"
      );
    } finally {
      setRecalling(false);
    }
  };

  // ======================================
  // Loading
  // ======================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500">
          กำลังโหลดข้อมูลเอกสาร...
        </p>
      </div>
    );
  }

  // ======================================
  // Error
  // ======================================

  if (error || !document) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-4xl rounded-xl bg-white p-8 shadow-sm">
          <p className="text-red-600">
            {error || "ไม่พบข้อมูลเอกสาร"}
          </p>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-5 inline-block text-blue-600 hover:underline"
          >
            กลับหน้าก่อนหน้า
          </button>
        </div>
      </div>
    );
  }

  // ======================================
  // DOCUMENT THEME
  // 1, 2 = ลับ
  // 5, 6 = ลับมาก
  // ======================================

  const isTopsecret = [5, 6, 7, 8].includes(
    Number(document.document_method_id)
  );

  const theme = isTopsecret
    ? {
        page: "bg-[#FDF8F9]",

        heading: "text-[#7F1D2D]",
        headingHover: "hover:text-[#641525]",

        primaryButton:
          "bg-[#7F1D2D] hover:bg-[#641525]",

        primaryButtonGradient:
          "bg-gradient-to-r from-[#641525] to-[#9B3046]",

        primarySoft:
          "bg-[#F5E8EB]",

        primarySoftHover:
          "hover:bg-[#FDF3F5]",

        primaryText:
          "text-[#7F1D2D]",

        primaryBorder:
          "border-[#E8C9D0]",

        primaryFocus:
          "focus:border-[#9B3046] focus:ring-[#F5E8EB]",

        primaryRing:
          "focus:ring-[#F5E8EB]",

        primaryHeader:
          "bg-gradient-to-r from-[#641525] via-[#7F1D2D] to-[#9B3046]",

        tableBorder:
          "border-[#E8C9D0]",

        label: "🔐 เอกสารลับมาก",
      }
    : {
        page: "bg-gray-50",

        heading: "text-[#193b62]",
        headingHover: "hover:text-[#142d4e]",

        primaryButton:
          "bg-[#194675] hover:bg-[#142d4e]",

        primaryButtonGradient:
          "bg-gradient-to-r from-[#174477] to-[#2465a3]",

        primarySoft:
          "bg-[#edf3fa]",

        primarySoftHover:
          "hover:bg-blue-50",

        primaryText:
          "text-[#1b4775]",

        primaryBorder:
          "border-[#d8e5f3]",

        primaryFocus:
          "focus:border-blue-500 focus:ring-blue-50",

        primaryRing:
          "focus:ring-blue-50",

        primaryHeader:
          "bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978]",

        tableBorder:
          "border-gray-200",

        label: "🔒 เอกสารลับ",
      };

  // ======================================
  // RENDER
  // ======================================

  return (
    <main className={`min-h-screen p-4 sm:p-6 ${theme.page}`}>
      <div className="mx-auto max-w-6xl">

        {/* ==================================
            HEADER
        ================================== */}

        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">

              <h1 className={`text-2xl font-bold ${theme.heading}`}>
                รายละเอียดเอกสาร
              </h1>

              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${theme.primaryBorder} ${theme.primarySoft} ${theme.primaryText}`}
              >
                {theme.label}
              </span>

            </div>

            <p className="mt-1 text-sm text-gray-500">
              เลขทะเบียน {document.registration_number}
              / {document.registration_year}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              กลับ
            </button>

            <Link
              to={`/documents/${document.id}/edit`}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600"
            >
              แก้ไขเอกสาร
            </Link>

          </div>
        </div>

        {/* ==================================
            DOCUMENT INFORMATION
        ================================== */}

        <section className={`rounded-xl border ${theme.tableBorder} bg-white p-5 shadow-sm sm:p-6`}>

          <h2 className={`mb-5 border-b pb-3 text-lg font-bold ${theme.heading} ${theme.tableBorder}`}>
            ข้อมูลเอกสาร
          </h2>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

            <div>
              <p className="text-sm text-gray-500">
                เลขทะเบียน
              </p>

              <p className={`mt-1 font-semibold ${theme.heading}`}>
                {document.registration_number}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ปีทะเบียน
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.registration_year}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                วันที่เอกสาร
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {formatDate(document.document_date)}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                เลขที่หนังสือ
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.book_number || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ประเภทเอกสาร
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.document_type_name || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ชั้นความเร่งด่วน
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.urgency || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                วิธีดำเนินการ
              </p>

              <p className={`mt-1 font-semibold ${theme.heading}`}>
                {document.document_method_name || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ผู้ส่ง
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.sender_name || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ผู้รับ
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.receiver_name || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                ผู้บันทึก
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {document.recorder_name || "-"}
              </p>
            </div>

            {/* <div>
              <p className="text-sm text-gray-500">
                วันที่รับเอกสาร
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {formatDate(document.received_date)}
              </p>
            </div> */}

            <div>
              <p className="text-sm text-gray-500">
                วันที่บันทึก
              </p>

              <p className="mt-1 font-semibold text-gray-900">
                {formatDate(document.imported_at)}
              </p>
            </div>

          </div>

          <div className={`mt-6 border-t pt-5 ${theme.tableBorder}`}>
            <p className="text-sm text-gray-500">
              เรื่อง
            </p>

            <p className="mt-2 whitespace-pre-wrap font-semibold text-gray-900">
              {document.title}
            </p>
          </div>

          <div className={`mt-5 grid grid-cols-1 gap-5 border-t pt-5 sm:grid-cols-2 ${theme.tableBorder}`}>

            <div>
              <p className="text-sm text-gray-500">
                การปฏิบัติ
              </p>

              <p className="mt-1 whitespace-pre-wrap text-gray-900">
                {document.action || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                หมายเหตุ
              </p>

              <p className="mt-1 whitespace-pre-wrap text-gray-900">
                {document.remark || "-"}
              </p>
            </div>

          </div>

        </section>

        {/* ==================================
            ATTACHMENT
        ================================== */}

        <section className={`mt-6 rounded-xl border ${theme.tableBorder} bg-white p-5 shadow-sm sm:p-6`}>

          <h2 className={`mb-4 text-lg font-bold ${theme.heading}`}>
            ไฟล์เอกสารแนบ
          </h2>

          {document.file_path ? (
            <div className={`flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center ${theme.tableBorder}`}>

              <div className="flex items-center gap-3">

                <div className={`flex h-12 w-12 items-center justify-center rounded-lg text-xl ${theme.primarySoft} ${theme.primaryText}`}>
                  PDF
                </div>

                <div>
                  <p className="break-all font-medium text-gray-900">
                    {getFileName(document.file_path)}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    มีไฟล์แนบในระบบ
                  </p>
                </div>

              </div>

              <button
                type="button"
                onClick={() => void handleOpenFile()}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition ${theme.primaryButton}`}
              >
                เปิดเอกสาร PDF
              </button>

            </div>
          ) : (
            <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
              ไม่มีไฟล์เอกสารแนบ
            </p>
          )}

        </section>

        {/* ==================================
            DISPATCH HISTORY
        ================================== */}

        <section className={`mt-6 rounded-xl border ${theme.tableBorder} bg-white p-5 shadow-sm sm:p-6`}>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

            <div>
              <h2 className={`text-lg font-bold ${theme.heading}`}>
                ประวัติการส่งต่อแผนก
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                แสดงประวัติการส่ง รับ และดึงกลับเอกสาร
              </p>
            </div>

            <button
              type="button"
              onClick={openSendForm}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition ${theme.primaryButton}`}
            >
              + ส่งต่อเอกสาร
            </button>

          </div>

          {/* Success messages */}

          {sendSuccess && (
            <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {sendSuccess}
            </div>
          )}

          {recallSuccess && (
            <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {recallSuccess}
            </div>
          )}

          {dispatchError && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {dispatchError}
            </div>
          )}

          {/* Loading */}

          {loadingDispatches ? (
            <p className="py-8 text-center text-sm text-gray-500">
              กำลังโหลดประวัติการส่งต่อ...
            </p>
          ) : departmentDispatches.length === 0 ? (
            <div className="mt-5 rounded-lg bg-gray-50 p-8 text-center">
              <p className="text-gray-500">
                ยังไม่มีประวัติการส่งต่อเอกสาร
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">

              {departmentDispatches.map((dispatch) => (
                <div
                  key={dispatch.id}
                  className={`rounded-xl border p-4 ${theme.tableBorder}`}
                >

                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">

                    <div>
                      <h3 className={`font-semibold ${theme.heading}`}>
                        {dispatch.department_name}
                      </h3>

                      {dispatch.department_code && (
                        <p className="mt-1 text-xs text-gray-500">
                          รหัสแผนก: {dispatch.department_code}
                        </p>
                      )}
                    </div>

                    {/* Dispatch status */}

                    <span
                      className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                        dispatch.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : dispatch.status === "received"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {dispatch.status === "pending"
                        ? "รอรับเอกสาร"
                        : dispatch.status === "received"
                        ? "รับเอกสารแล้ว"
                        : "ดึงกลับแล้ว"}
                    </span>

                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">

                    <div>
                      <p className="text-gray-500">
                        วันที่ส่ง
                      </p>

                      <p className="mt-1 text-gray-900">
                        {formatDate(dispatch.sent_at)}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">
                        วันที่รับ
                      </p>

                      <p className="mt-1 text-gray-900">
                        {formatDate(dispatch.received_at)}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">
                        ผู้รับเอกสาร
                      </p>

                      <p className="mt-1 text-gray-900">
                        {dispatch.received_by_name || "-"}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">
                        รายละเอียดการส่ง
                      </p>

                      <p className="mt-1 whitespace-pre-wrap text-gray-900">
                        {dispatch.remark || "-"}
                      </p>
                    </div>

                  </div>

                  {/* Recall history */}

                  {dispatch.status === "recalled" && (
                    <div className="mt-4 rounded-lg border border-red-100 bg-red-50 p-4">

                      <p className="font-semibold text-red-700">
                        รายละเอียดการดึงกลับ
                      </p>

                      <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">

                        <div>
                          <p className="text-red-600/70">
                            วันที่ดึงกลับ
                          </p>

                          <p className="mt-1 text-red-900">
                            {formatDate(dispatch.recalled_at)}
                          </p>
                        </div>

                        <div>
                          <p className="text-red-600/70">
                            ผู้ดึงกลับ
                          </p>

                          <p className="mt-1 text-red-900">
                            {dispatch.recalled_by_name || "-"}
                          </p>
                        </div>

                      </div>

                      <div className="mt-3">
                        <p className="text-sm text-red-600/70">
                          เหตุผลในการดึงกลับ
                        </p>

                        <p className="mt-1 whitespace-pre-wrap text-sm text-red-900">
                          {dispatch.recall_remark || "-"}
                        </p>
                      </div>

                    </div>
                  )}

                  {/* Recall button */}

                  {dispatch.status === "pending" && (
                    <div className={`mt-4 flex justify-end border-t pt-4 ${theme.tableBorder}`}>
                      <button
                        type="button"
                        onClick={() => openRecallForm(dispatch)}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        ดึงกลับเอกสาร
                      </button>
                    </div>
                  )}

                </div>
              ))}

            </div>
          )}

        </section>

      </div>

      {/* ==================================
          SEND DOCUMENT MODAL
      ================================== */}

      {showSendForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="send-title"
            className={`w-full max-w-lg rounded-2xl border bg-white p-6 shadow-xl ${theme.tableBorder}`}
          >

            <div className="flex items-start justify-between">

              <div>
                <h2
                  id="send-title"
                  className={`text-xl font-bold ${theme.heading}`}
                >
                  ส่งต่อเอกสาร
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  เลขทะเบียน {document.registration_number}
                  / ปี {document.registration_year}
                </p>
              </div>

              <button
                type="button"
                onClick={closeSendForm}
                disabled={sending}
                className="text-2xl text-gray-400 hover:text-gray-700"
              >
                ×
              </button>

            </div>

            {/* Department */}

            <div className="mt-5">

              <label
                htmlFor="send-department"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                แผนกปลายทาง
                <span className="ml-1 text-red-600">*</span>
              </label>

              <select
                id="send-department"
                value={selectedDepartmentId}
                onChange={(event) => {
                  setSelectedDepartmentId(event.target.value);
                  setSendError("");
                }}
                disabled={sending || loadingDepartments}
                className={`w-full rounded-xl border border-gray-300 bg-white p-3 text-sm outline-none focus:ring-4 ${theme.primaryFocus}`}
              >
                <option value="">
                  {loadingDepartments
                    ? "กำลังโหลดรายชื่อแผนก..."
                    : "เลือกแผนกปลายทาง"}
                </option>

                {departments
                  .filter((department) => {
                    return !departmentDispatches.some(
                      (dispatch) =>
                        String(dispatch.department_id) ===
                          String(department.id) &&
                        dispatch.status !== "recalled"
                    );
                  })
                  .map((department) => (
                    <option
                      key={department.id}
                      value={String(department.id)}
                    >
                      {department.department_name}
                      {department.department_code
                        ? ` (${department.department_code})`
                        : ""}
                    </option>
                  ))}

              </select>

              {!loadingDepartments &&
                departments.length === 0 && (
                  <p className="mt-2 text-sm text-red-600">
                    ไม่พบรายชื่อแผนก
                  </p>
                )}

            </div>

            {/* Send remark */}

            <div className="mt-5">

              <label
                htmlFor="send-remark"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                รายละเอียดการส่ง

                <span className="ml-1 font-normal text-gray-400">
                  (ไม่บังคับ)
                </span>
              </label>

              <textarea
                id="send-remark"
                value={sendRemark}
                onChange={(event) => {
                  setSendRemark(event.target.value);
                  setSendError("");
                }}
                rows={4}
                maxLength={1000}
                disabled={sending}
                placeholder="ระบุรายละเอียดเพิ่มเติมเกี่ยวกับการส่งเอกสาร"
                className={`w-full resize-y rounded-xl border border-gray-300 p-3 text-sm outline-none focus:ring-4 ${theme.primaryFocus}`}
              />

              <p className="mt-1 text-right text-xs text-gray-400">
                {sendRemark.length}/1000
              </p>

            </div>

            {/* Error */}

            {sendError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {sendError}
              </div>
            )}

            {/* Actions */}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={closeSendForm}
                disabled={sending}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                ยกเลิก
              </button>

              <button
                type="button"
                onClick={() => void handleSendDocument()}
                disabled={
                  sending ||
                  loadingDepartments ||
                  !selectedDepartmentId
                }
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${theme.primaryButton}`}
              >
                {sending ? "กำลังส่ง..." : "ยืนยันส่งต่อ"}
              </button>

            </div>

          </div>
        </div>
      )}

      {/* ==================================
          RECALL DOCUMENT MODAL
      ================================== */}

      {recallTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="recall-title"
            className={`w-full max-w-lg rounded-2xl border bg-white p-6 shadow-xl ${theme.tableBorder}`}
          >

            <h2
              id="recall-title"
              className="text-xl font-bold text-red-700"
            >
              ดึงกลับเอกสาร
            </h2>

            <p className="mt-3 text-sm text-gray-600">
              คุณกำลังดึงเอกสารกลับจากแผนก

              <span className="font-semibold text-gray-900">
                {" "}{recallTarget.department_name}
              </span>
            </p>

            {/* Recall reason */}

            <div className="mt-5">

              <label
                htmlFor="recall-remark"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                เหตุผลในการดึงกลับ
                <span className="ml-1 text-red-600">*</span>
              </label>

              <textarea
                id="recall-remark"
                value={recallRemark}
                onChange={(event) => {
                  setRecallRemark(event.target.value);
                  setRecallError("");
                }}
                rows={4}
                maxLength={500}
                disabled={recalling}
                placeholder="ระบุเหตุผลในการดึงกลับเอกสาร"
                className="w-full resize-y rounded-xl border border-gray-300 p-3 text-sm outline-none focus:border-red-400 focus:ring-4 focus:ring-red-50"
              />

              <p className="mt-1 text-right text-xs text-gray-400">
                {recallRemark.length}/500
              </p>

            </div>

            {/* Error */}

            {recallError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {recallError}
              </div>
            )}

            {/* Actions */}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={closeRecallForm}
                disabled={recalling}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                ยกเลิก
              </button>

              <button
                type="button"
                onClick={() => void handleRecall()}
                disabled={recalling || !recallRemark.trim()}
                className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {recalling ? "กำลังดึงกลับ..." : "ยืนยันดึงกลับ"}
              </button>

            </div>

          </div>
        </div>
      )}

    </main>
  );
}
