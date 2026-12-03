import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../api/axios.js";

interface Organization {
  id: number | string;
  organization_name: string;
}

interface DocumentType {
  id: number | string;
  type_name?: string;
  document_type_name?: string;
}

interface Department {
  id: number | string;
  department_name: string;
  remark?: string | null;
  status?: string | null;
}

interface DocumentData {
  id: number | string;
  registration_year: number;
  registration_number: number;
  document_date: string | null;
  received_date: string | null;
  book_number: string | null;
  title: string;
  document_type_id: number | string | null;
  document_type_name?: string | null;
  urgency: string | null;
  document_method_id: number | string | null;
  sender_id: number | string | null;
  receiver_id: number | string | null;
  recorder_id: number | string | null;
  sender_name?: string | null;
  receiver_name?: string | null;
  recorder_name?: string | null;
  action: string | null;
  file_path: string | null;
}

interface FormData {
  document_date: string;
  received_date: string;
  book_number: string;
  title: string;
  document_type_id: string;
  urgency: string;
  document_method_id: string;
  sender_id: string;
  receiver_id: string;
  recorder_id: string;
  action: string;
  file: File | null;
}

const initialForm: FormData = {
  document_date: "",
  received_date: "",
  book_number: "",
  title: "",
  document_type_id: "",
  urgency: "ปกติ",
  document_method_id: "1",
  sender_id: "",
  receiver_id: "",
  recorder_id: "",
  action: "",
  file: null,
};

const urgencyOptions = ["ปกติ", "ด่วน", "ด่วนมาก", "ด่วนที่สุด"];

const methodLabels: Record<number, string> = {
  1: "ลงรับแผนก ลับ",
  2: "ลงรับทั่วไป ลับ",
  3: "ส่งแผนก ลับ",
  4: "ส่งทั่วไป ลับ",
  5: "ลงรับแผนก ลับมาก",
  6: "ลงรับทั่วไป ลับมาก",
  7: "ส่งแผนก ลับมาก",
  8: "ส่งทั่วไป ลับมาก",
};

function getArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value;

  if (
    value &&
    typeof value === "object" &&
    "data" in value &&
    Array.isArray((value as { data: unknown }).data)
  ) {
    return (value as { data: T[] }).data;
  }

  return [];
}

function formatDateForInput(value: string | null | undefined) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

export default function DocumentEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [form, setForm] = useState<FormData>(initialForm);
  const [documentData, setDocumentData] = useState<DocumentData | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // 1-4 = ลับ (สีน้ำเงิน), 5-8 = ลับมาก (สีแดงเลือดหมู)
  const methodId = Number(documentData?.document_method_id ?? form.document_method_id);
  const isTopSecret = [5, 6, 7, 8].includes(methodId);
  const methodLabel = methodLabels[methodId] || "เอกสาร";

  const theme = isTopSecret
    ? {
        page: "bg-[#FDF8F9]",
        header: "bg-gradient-to-r from-[#4b101d] via-[#681626] to-[#7F1D2D]",
        heading: "text-[#7F1D2D]",
        headingHover: "hover:text-[#681626]",
        sectionAccent: "border-[#7F1D2D]",
        primaryButton: "bg-[#7F1D2D] hover:bg-[#681626]",
        primaryGradient: "bg-gradient-to-r from-[#681626] to-[#7F1D2D]",
        primarySoft: "bg-rose-50",
        primarySoftStrong: "bg-[#F5E8EB]",
        primaryText: "text-[#7F1D2D]",
        primaryBorder: "border-[#E8C9D0]",
        primaryFocus: "focus:border-[#9B3046] focus:bg-white focus:ring-4 focus:ring-rose-100",
        spinner: "border-rose-100 border-t-[#7F1D2D]",
        tag: "TOP SECRET",
        tagText: "text-rose-100",
        subText: "text-rose-100",
        softButton: "border-rose-200 bg-rose-50 text-[#7F1D2D] hover:bg-[#7F1D2D] hover:text-white",
        fileBox: "border-rose-100 bg-rose-50",
        fileButton: "border-rose-200 text-[#7F1D2D] hover:bg-[#7F1D2D]",
        footerGradient: "bg-gradient-to-r from-[#681626] to-[#7F1D2D]",
        footerShadow: "shadow-red-900/20",
        footerLabel: "text-[#7F1D2D]",
        footerDot: "bg-[#7F1D2D]",
        footerBorder: "border-rose-200",
      }
    : {
        page: "bg-[#f4f7fb]",
        header: "bg-gradient-to-r from-[#142d4e] via-[#193b62] to-[#1e4978]",
        heading: "text-[#193b62]",
        headingHover: "hover:text-[#142d4e]",
        sectionAccent: "border-blue-700",
        primaryButton: "bg-blue-700 hover:bg-blue-800",
        primaryGradient: "bg-gradient-to-r from-[#174477] to-[#2465a3]",
        primarySoft: "bg-blue-50",
        primarySoftStrong: "bg-[#edf3fa]",
        primaryText: "text-[#1b4775]",
        primaryBorder: "border-blue-100",
        primaryFocus: "focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50",
        spinner: "border-blue-100 border-t-blue-700",
        tag: "CONFIDENTIAL",
        tagText: "text-blue-200",
        subText: "text-blue-100",
        softButton: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-700 hover:text-white",
        fileBox: "border-blue-100 bg-blue-50",
        fileButton: "border-blue-200 text-blue-700 hover:bg-blue-700",
        footerGradient: "bg-gradient-to-r from-[#174477] to-[#2465a3]",
        footerShadow: "shadow-blue-900/20",
        footerLabel: "text-[#1b4775]",
        footerDot: "bg-blue-700",
        footerBorder: "border-blue-200",
      };

  // โหลดข้อมูลเอกสารและข้อมูลตัวเลือก
  useEffect(() => {
    const loadData = async () => {
      if (!id) {
        setError("ไม่พบรหัสเอกสาร");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [
          documentResponse,
          departmentResponse,
          organizationResponse,
          documentTypeResponse,
        ] = await Promise.all([
          api.get(`/documents/${id}`),
          api.get("/departments"),
          api.get("/organizations"),
          api.get("/document-types"),
        ]);

        const result = documentResponse.data;
        const document: DocumentData =
          result.document || result.data?.document || result.data;

        if (!document || !document.id) {
          throw new Error("ไม่พบข้อมูลเอกสาร");
        }

        setDocumentData(document);
        setDepartments(
          getArray<Department>(result.departments || result.data?.departments)
        );
        setOrganizations(getArray<Organization>(organizationResponse.data));
        setDocumentTypes(getArray<DocumentType>(documentTypeResponse.data));

        setForm({
          document_date: formatDateForInput(document.document_date),
          received_date: formatDateForInput(document.received_date),
          book_number: document.book_number || "",
          title: document.title || "",
          document_type_id: document.document_type_id
            ? String(document.document_type_id)
            : "",
          urgency: document.urgency || "ปกติ",
          document_method_id: document.document_method_id
            ? String(document.document_method_id)
            : "1",
          sender_id: document.sender_id ? String(document.sender_id) : "",
          receiver_id: document.receiver_id ? String(document.receiver_id) : "",
          recorder_id: document.recorder_id ? String(document.recorder_id) : "",
          action: document.action || "",
          file: null,
        });
      } catch (err) {
        console.error("โหลดข้อมูลเอกสารไม่สำเร็จ:", err);
        setError("ไม่สามารถโหลดข้อมูลเอกสารได้ กรุณาลองอีกครั้ง");
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [id]);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;

    if (!file) {
      setForm((previous) => ({ ...previous, file: null }));
      return;
    }

    if (file.type !== "application/pdf") {
      alert("กรุณาเลือกไฟล์ PDF เท่านั้น");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("ไฟล์ PDF ต้องมีขนาดไม่เกิน 10 MB");
      event.target.value = "";
      return;
    }

    setForm((previous) => ({ ...previous, file }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id || !documentData) return;

    if (!form.title.trim()) {
      alert("กรุณากรอกชื่อเรื่อง");
      return;
    }

    if (!form.document_type_id) {
      alert("กรุณาเลือกประเภทเอกสาร");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        document_date: form.document_date || null,
        received_date: form.received_date || null,
        book_number: form.book_number || null,
        title: form.title.trim(),
        document_type_id: Number(form.document_type_id),
        urgency: form.urgency || null,
        document_method_id: Number(form.document_method_id),
        sender_id: form.sender_id ? Number(form.sender_id) : null,
        receiver_id: form.receiver_id ? Number(form.receiver_id) : null,
        recorder_id: form.recorder_id ? Number(form.recorder_id) : null,
        action: form.action || null,
        // คงไฟล์เดิมไว้เมื่อผู้ใช้ไม่ได้เลือก PDF ใหม่
        file_path: documentData.file_path || null,
      };

      if (form.file) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          formData.append(key, value === null ? "" : String(value));
        });
        formData.append("file", form.file);
        await api.put(`/documents/${id}`, formData);
      } else {
        await api.put(`/documents/${id}`, payload);
      }

setSuccess("บันทึกการแก้ไขเอกสารเรียบร้อยแล้ว");

window.setTimeout(() => {
  navigate(-1);
}, 1000);
    } catch (err) {
      console.error("แก้ไขเอกสารไม่สำเร็จ:", err);
      setError("ไม่สามารถบันทึกการแก้ไขได้ กรุณาตรวจสอบข้อมูลและลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  const getDocumentTypeName = (type: DocumentType) =>
    type.document_type_name || type.type_name || "-";

  if (loading) {
    return (
      <div className={`min-h-screen ${theme.page}`}>
        <Navbar />
        <div className="flex min-h-[70vh] flex-col items-center justify-center">
          <div className={`h-12 w-12 animate-spin rounded-full border-4 ${theme.spinner}`} />
          <p className="mt-5 text-sm font-medium text-slate-500">
            กำลังโหลดข้อมูลเอกสาร...
          </p>
        </div>
      </div>
    );
  }

  if (error && !documentData) {
    return (
      <div className={`min-h-screen ${theme.page}`}>
        <Navbar />
        <div className="mx-auto max-w-3xl px-5 py-20 text-center">
          <div className="text-5xl">⚠️</div>
          <h2 className="mt-5 text-xl font-bold text-slate-800">
            ไม่สามารถเปิดข้อมูลเอกสารได้
          </h2>
          <p className="mt-3 text-sm text-red-500">{error}</p>
          <Link
            to="/getindepartment"
            className={`mt-7 inline-flex rounded-xl px-6 py-3 text-sm font-bold text-white ${theme.primaryButton}`}
          >
            กลับไปหน้ารายการเอกสาร
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen text-slate-800 ${theme.page}`}>
      {/* Navbar: เปลี่ยนเป็นสีแดงเลือดหมูเฉพาะเอกสารลับมาก */}
      <div >

        {isTopSecret ? <Navbar variant="topsecret" /> : <Navbar />}
      </div>

      {/* Header */}
      <header className={`${theme.header} text-white shadow-lg`}>
        <div className="mx-auto max-w-[1200px] px-5 py-9 sm:px-8">
          <div className={`mb-3 flex items-center gap-2 text-xs font-bold tracking-widest ${theme.tagText}`}>
            <span>DOCUMENT MANAGEMENT SYSTEM</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 tracking-normal">
              {theme.tag}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            แก้ไขข้อมูลเอกสาร
          </h1>
          <p className={`mt-2 text-sm ${theme.subText}`}>
            แก้ไขรายละเอียดเอกสาร{methodLabel}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8">
        {/* Breadcrumb */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <Link to="/home" className={theme.headingHover}>
            หน้าหลัก
          </Link>
          <span>/</span>
          <Link
            to={isTopSecret ? "/topsecret" : "/getindepartment"}
            className={theme.headingHover}
          >
            {isTopSecret ? "เอกสารลับมาก" : "เอกสารลับ"}
          </Link>
          <span>/</span>
          <span className={`font-semibold ${theme.heading}`}>
            แก้ไขข้อมูลเอกสาร
          </span>
        </div>

        {/* Registration Information */}
        {documentData && (
          <section className={`mb-6 rounded-2xl border ${theme.primaryBorder} bg-white p-6 shadow-sm`}>
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  เลขทะเบียน{methodId >= 3 ? "ส่ง" : "รับ"}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <span className={`inline-flex min-w-16 items-center justify-center rounded-xl border ${theme.primaryBorder} ${theme.primarySoft} px-4 py-2 text-2xl font-extrabold ${theme.primaryText}`}>
                    {documentData.registration_number}
                  </span>
                  <span className="text-sm text-slate-500">
                    ประจำปี {documentData.registration_year}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                รหัสเอกสาร:{" "}
                <span className="font-bold text-slate-700">
                  {documentData.id}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Error / Success */}
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-5 py-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Form Header */}
            <div className={`border-b ${theme.primaryBorder} bg-white px-6 py-5 sm:px-8`}>
              <h2 className={`text-lg font-extrabold ${theme.heading}`}>
                รายละเอียดเอกสาร
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                แก้ไขข้อมูลในช่องที่ต้องการ แล้วกดบันทึก
              </p>
            </div>

            <div className="space-y-7 p-6 sm:p-8">
              {/* Sender / Receiver */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ข้อมูลผู้ส่งและผู้รับ
                </h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      จาก / หน่วยงานผู้ส่ง
                    </label>
                    <select
                      name="sender_id"
                      value={form.sender_id}
                      onChange={handleChange}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    >
                      <option value="">เลือกหน่วยงานผู้ส่ง</option>
                      {organizations.map((organization) => (
                        <option key={organization.id} value={organization.id}>
                          {organization.organization_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      ถึง / หน่วยงานผู้รับ
                    </label>
                    <select
                      name="receiver_id"
                      value={form.receiver_id}
                      onChange={handleChange}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    >
                      <option value="">เลือกหน่วยงานผู้รับ</option>
                      {organizations.map((organization) => (
                        <option key={organization.id} value={organization.id}>
                          {organization.organization_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* Date / Book Number */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ข้อมูลหนังสือ
                </h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      วันที่หนังสือ
                    </label>
                    <input
                      type="date"
                      name="document_date"
                      value={form.document_date}
                      onChange={handleChange}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      วันที่ลงรับ
                    </label>
                    <input
                      type="date"
                      name="received_date"
                      value={form.received_date}
                      onChange={handleChange}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      เลขที่หนังสือ
                    </label>
                    <input
                      type="text"
                      name="book_number"
                      value={form.book_number}
                      onChange={handleChange}
                      placeholder="กรอกเลขที่หนังสือ"
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    />
                  </div>
                </div>
              </section>

              {/* Document Type / Urgency */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ประเภทและความเร่งด่วน
                </h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      ประเภทเอกสาร
                    </label>
                    <select
                      name="document_type_id"
                      value={form.document_type_id}
                      onChange={handleChange}
                      required
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    >
                      <option value="">เลือกประเภทเอกสาร</option>
                      {documentTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {getDocumentTypeName(type)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-600">
                      ความเร่งด่วน
                    </label>
                    <select
                      name="urgency"
                      value={form.urgency}
                      onChange={handleChange}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                    >
                      {urgencyOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* Title */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ชื่อเรื่อง
                </h3>
                <label className="mb-2 block text-sm font-semibold text-slate-600">
                  เรื่อง / หัวข้อเอกสาร
                </label>
                <textarea
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  rows={3}
                  placeholder="กรอกชื่อเรื่องเอกสาร"
                  className={`w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                />
              </section>

              {/* Action */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  การปฏิบัติ
                </h3>
                <label className="mb-2 block text-sm font-semibold text-slate-600">
                  รายละเอียดการปฏิบัติต่อเอกสาร
                </label>
                <textarea
                  name="action"
                  value={form.action}
                  onChange={handleChange}
                  rows={4}
                  placeholder="กรอกรายละเอียดการปฏิบัติ"
                  className={`w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none ${theme.primaryFocus}`}
                />
              </section>

              {/* PDF */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ไฟล์เอกสาร
                </h3>
                {documentData?.file_path ? (
                  <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${theme.fileBox}`}>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-xl">
                        📄
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-700">
                          มีไฟล์ PDF อยู่ในระบบแล้ว
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          หากไม่เลือกไฟล์ใหม่ ระบบจะใช้ไฟล์เดิม
                        </p>
                      </div>
                    </div>
                    <a
                      href={`${api.defaults.baseURL}/documents/${id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className={`rounded-lg border bg-white px-4 py-2 text-xs font-bold transition hover:text-white ${theme.fileButton} ${theme.primaryBorder}`}
                    >
                      เปิดไฟล์เดิม
                    </a>
                  </div>
                ) : (
                  <div className="mb-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-700">
                    ไม่พบตำแหน่งไฟล์ PDF เดิมในข้อมูลเอกสาร
                  </div>
                )}
                <label className="mb-2 block text-sm font-semibold text-slate-600">
                  เลือกไฟล์ PDF ใหม่ (ถ้าต้องการเปลี่ยน)
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className={`block w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600 file:mr-4 file:border-0 file:px-5 file:py-3 file:font-semibold ${isTopSecret ? "file:bg-rose-50 file:text-[#7F1D2D] hover:file:bg-rose-100" : "file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"}`}
                />
                <p className="mt-2 text-xs text-slate-400">
                  รองรับ PDF เท่านั้น ขนาดไม่เกิน 10 MB
                </p>
                {form.file && (
                  <div className="mt-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
                    ไฟล์ใหม่: {form.file.name}
                  </div>
                )}
              </section>

              {/* Departments */}
              <section>
                <h3 className={`mb-4 border-l-4 pl-3 font-bold text-slate-700 ${theme.sectionAccent}`}>
                  ประวัติการส่งเอกสารไปยังแผนก
                </h3>
                {departments.length > 0 ? (
                  <div className="space-y-3">
                    {departments.map((department, index) => (
                      <div
                        key={`${department.id}-${index}`}
                        className={`rounded-xl border bg-slate-50 p-4 ${theme.primaryBorder}`}
                      >
                        <p className="font-semibold text-slate-700">
                          {department.department_name}
                        </p>
                        {department.remark && (
                          <p className="mt-1 text-sm text-slate-500">
                            {department.remark}
                          </p>
                        )}
                        {department.status && (
                          <p className="mt-1 text-xs text-slate-400">
                            สถานะ: {department.status}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-400">
                    ไม่มีข้อมูลการส่งเอกสารไปยังแผนก
                  </p>
                )}
                <p className="mt-3 text-xs text-slate-400">
                  ประวัติการส่งเอกสารจะแสดงเพื่อให้ตรวจสอบเท่านั้น
                  การแก้ไขหน้านี้จะไม่เปลี่ยนแปลงประวัติดังกล่าว
                </p>
              </section>
            </div>

            {/* Footer Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-5 sm:px-8">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`rounded-xl px-7 py-3 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 ${theme.primaryGradient} ${theme.footerShadow}`}
              >
                {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </button>
            </div>
          </div>
        </form>

        <footer className="mt-8 pb-5 text-center text-xs text-slate-400">
          DOCUMENT MANAGEMENT SYSTEM
          <span className="mx-2">·</span>
          ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์
          <div className={`mx-auto mt-3 inline-flex items-center gap-2 rounded-full border ${theme.footerBorder} bg-white px-4 py-2 ${theme.footerLabel}`}>
            <span className={`h-2 w-2 rounded-full ${theme.footerDot}`} />
            {isTopSecret ? "ระบบจัดการเอกสารลับมาก" : "ระบบจัดการเอกสารลับ"}
          </div>
        </footer>
      </main>
    </div>
  );
}
