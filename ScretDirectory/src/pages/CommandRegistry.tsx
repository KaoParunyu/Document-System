
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
    type ChangeEvent,
} from "react";

import Navbar from "../components/Navbar";

import {
    getCommandEntries,
    createCommandEntry,
    updateCommandEntry,
    deleteCommandEntry,
    getCommandFiles,
    uploadCommandFile,
    downloadCommandFile,
    deleteCommandFile,
} from "../api/commandRegistryApi";

import type {
    CommandEntry,
    CommandFile,
    IdType,
    Pagination,
    CreateCommandEntryData,
} from "../api/commandRegistryApi";

// ========================================
// CONSTANTS
// ========================================

const PAGE_SIZE = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// ========================================
// HELPERS
// ========================================

const getToday = () => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const formatThaiDate = (value: string) => {
    if (!value) return "-";

    const parts = value.slice(0, 10).split("-");

    if (parts.length !== 3) return value;

    const [year, month, day] = parts;

    return `${day}/${month}/${Number(year) + 543}`;
};

const getErrorMessage = (
    error: unknown,
    fallback: string
): string => {
    if (
        error &&
        typeof error === "object" &&
        "response" in error
    ) {
        const response = (
            error as {
                response?: {
                    data?: {
                        message?: unknown;
                    };
                };
            }
        ).response;

        if (typeof response?.data?.message === "string") {
            return response.data.message;
        }
    }

    return error instanceof Error ? error.message : fallback;
};

const initialFormData = (): CreateCommandEntryData => ({
    signed_date: getToday(),
    order_number: "",
    details: "",
    remark: "",
});

// ========================================
// COMPONENT
// ========================================

function CommandRegistry() {

    // ========================================
    // LIST STATE
    // ========================================

    const [entries, setEntries] = useState<CommandEntry[]>([]);

    const [pagination, setPagination] = useState<Pagination>({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });

    const [page, setPage] = useState(1);

    const [searchText, setSearchText] = useState("");
    const [search, setSearch] = useState("");

    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");

    // ========================================
    // FORM STATE
    // ========================================

    const [formOpen, setFormOpen] = useState(false);
    const [editingEntry, setEditingEntry] =
        useState<CommandEntry | null>(null);

    const [formData, setFormData] =
        useState<CreateCommandEntryData>(initialFormData);

    const [saving, setSaving] = useState(false);

    // ========================================
    // SUCCESS NOTIFICATION
    // ========================================

    const [successNotice, setSuccessNotice] = useState<{
        title: string;
        message: string;
        detail?: string;
    } | null>(null);

    const showSuccessNotice = (
        title: string,
        message: string,
        detail?: string
    ) => {
        setSuccessNotice({ title, message, detail });
    };

    // ========================================
    // FILE STATE
    // ========================================

    const [fileEntry, setFileEntry] =
        useState<CommandEntry | null>(null);

    const [files, setFiles] = useState<CommandFile[]>([]);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const [filesLoading, setFilesLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // ========================================
    // LOAD ENTRIES
    // ========================================

    const loadEntries = useCallback(async () => {
        try {
            setLoading(true);
            setPageError("");

            const result = await getCommandEntries({
                search,
                page,
                limit: PAGE_SIZE,
            });

            setEntries(result.data);
            setPagination(result.pagination);

        } catch (error) {
            console.error(error);

            setPageError(
                getErrorMessage(
                    error,
                    "ไม่สามารถโหลดรายการทะเบียนคำสั่งได้"
                )
            );

        } finally {
            setLoading(false);
        }
    }, [search, page]);

    useEffect(() => {
        void loadEntries();
    }, [loadEntries]);

    // ========================================
    // SEARCH
    // ========================================

    const handleSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        setPage(1);
        setSearch(searchText.trim());
    };

    const clearSearch = () => {
        setSearchText("");
        setSearch("");
        setPage(1);
    };

    // ========================================
    // OPEN CREATE FORM
    // ========================================

    const openCreateForm = () => {
        setEditingEntry(null);
        setFormData(initialFormData());
        setFormOpen(true);
    };

    // ========================================
    // OPEN EDIT FORM
    // ========================================

    const openEditForm = (entry: CommandEntry) => {
        setEditingEntry(entry);

        setFormData({
            signed_date: entry.signed_date.slice(0, 10),
            order_number: entry.order_number,
            details: entry.details,
            remark: entry.remark,
        });

        setFormOpen(true);
    };

    // ========================================
    // FORM CHANGE
    // ========================================

    const handleFormChange = (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const field = event.target.name as keyof CreateCommandEntryData;

        setFormData((previous) => ({
            ...previous,
            [field]: event.target.value,
        }));
    };

    // ========================================
    // SAVE ENTRY
    // ========================================

    const handleSaveEntry = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        const payload = {
            ...formData,
            order_number: formData.order_number.trim(),
            details: formData.details.trim(),
            remark: formData.remark.trim(),
        };

        if (
            !payload.signed_date ||
            !payload.order_number ||
            !payload.details ||
            !payload.remark
        ) {
            window.alert("กรุณากรอกข้อมูลให้ครบทุกช่อง");
            return;
        }

        try {
            setSaving(true);

            if (editingEntry) {
                await updateCommandEntry(
                    editingEntry.id,
                    payload
                );

                setFormOpen(false);
                setEditingEntry(null);

                await loadEntries();

                showSuccessNotice(
                    "แก้ไขข้อมูลสำเร็จ!",
                    "ปรับปรุงข้อมูลทะเบียนคำสั่งเรียบร้อยแล้ว",
                    `เลขที่คำสั่ง ${payload.order_number}`
                );

            } else {
                await createCommandEntry(payload);

                setFormOpen(false);

                // แสดงรายการใหม่ที่หน้าแรก
                setSearch("");
                setSearchText("");

                if (page !== 1) {
                    setPage(1);
                } else {
                    await loadEntries();
                }

                showSuccessNotice(
                    "ลงทะเบียนสำเร็จแล้ว!",
                    "บันทึกทะเบียนคำสั่งเข้าสู่ระบบเรียบร้อยแล้ว",
                    `เลขที่คำสั่ง ${payload.order_number}`
                );
            }

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถบันทึกทะเบียนคำสั่งได้"
                )
            );

        } finally {
            setSaving(false);
        }
    };

    // ========================================
    // DELETE ENTRY
    // ========================================

    const handleDeleteEntry = async (entry: CommandEntry) => {
        const confirmed = window.confirm(
            `ต้องการลบทะเบียนคำสั่ง ${entry.order_number} หรือไม่?\n\nไฟล์แนบของรายการนี้จะถูกลบไปด้วย`
        );

        if (!confirmed) return;

        try {
            await deleteCommandEntry(entry.id);

            if (entries.length === 1 && page > 1) {
                setPage((previous) => previous - 1);
            } else {
                await loadEntries();
            }

            showSuccessNotice(
                "ลบรายการสำเร็จ!",
                "ลบทะเบียนคำสั่งและไฟล์แนบของรายการนี้เรียบร้อยแล้ว",
                `เลขที่คำสั่ง ${entry.order_number}`
            );

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถลบทะเบียนคำสั่งได้"
                )
            );
        }
    };

    // ========================================
    // LOAD FILES
    // ========================================

    const loadFiles = useCallback(async (entryId: IdType) => {
        try {
            setFilesLoading(true);

            const result = await getCommandFiles(entryId);

            setFiles(result.data);

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถโหลดไฟล์แนบได้"
                )
            );

        } finally {
            setFilesLoading(false);
        }
    }, []);

    // ========================================
    // OPEN FILE MODAL
    // ========================================

    const openFileModal = (entry: CommandEntry) => {
        setFiles([]);
        setSelectedFile(null);
        setFileEntry(entry);
    };

    useEffect(() => {
        if (fileEntry) {
            void loadFiles(fileEntry.id);
        } else {
            setFiles([]);
            setSelectedFile(null);
        }
    }, [fileEntry, loadFiles]);

    // ========================================
    // SELECT PDF
    // ========================================

    const handleSelectFile = (
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const file = event.target.files?.[0] || null;

        if (!file) {
            setSelectedFile(null);
            return;
        }

        const isPdf =
            file.type === "application/pdf" &&
            file.name.toLowerCase().endsWith(".pdf");

        if (!isPdf) {
            window.alert("กรุณาเลือกไฟล์ PDF เท่านั้น");

            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            window.alert("ไฟล์ต้องมีขนาดไม่เกิน 10 MB");

            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        setSelectedFile(file);
    };

    // ========================================
    // UPLOAD FILE
    // ========================================

    const handleUploadFile = async () => {
        if (!fileEntry || !selectedFile) {
            window.alert("กรุณาเลือกไฟล์ PDF");
            return;
        }

        try {
            setUploading(true);

            await uploadCommandFile(
                fileEntry.id,
                selectedFile
            );

            setSelectedFile(null);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }

            await loadFiles(fileEntry.id);

            showSuccessNotice(
                "อัปโหลดไฟล์สำเร็จ!",
                "เพิ่มไฟล์ PDF ในทะเบียนคำสั่งเรียบร้อยแล้ว",
                selectedFile.name
            );

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถอัปโหลดไฟล์ได้"
                )
            );

        } finally {
            setUploading(false);
        }
    };
// ========================================
// VIEW FILE
// ========================================

const handleViewFile = async (file: CommandFile) => {
    // เปิดหน้าต่างทันที เพื่อป้องกัน Browser บล็อก Popup
    const previewWindow = window.open("", "_blank");

    if (!previewWindow) {
        window.alert("กรุณาอนุญาตให้เว็บไซต์เปิดหน้าต่างใหม่");
        return;
    }

    try {
        const blob = await downloadCommandFile(file.id);

        // กำหนดชนิดไฟล์ให้ Browser แสดงเป็น PDF
        const pdfBlob = new Blob([blob], {
            type: "application/pdf",
        });

        const url = URL.createObjectURL(pdfBlob);

        previewWindow.opener = null;
        previewWindow.location.href = url;

        // คืนพื้นที่หน่วยความจำหลังจากเปิดไฟล์แล้ว
        window.setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 60000);

    } catch (error) {
        previewWindow.close();

        console.error(error);

        window.alert(
            getErrorMessage(
                error,
                "ไม่สามารถเปิดไฟล์ได้"
            )
        );
    }
};
    // ========================================
    // DOWNLOAD FILE
    // ========================================

    const handleDownloadFile = async (file: CommandFile) => {
        try {
            const blob = await downloadCommandFile(file.id);

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;
            link.download = file.file_name;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถดาวน์โหลดไฟล์ได้"
                )
            );
        }
    };

    // ========================================
    // DELETE FILE
    // ========================================

    const handleDeleteFile = async (file: CommandFile) => {
        const confirmed = window.confirm(
            `ต้องการลบไฟล์ ${file.file_name} หรือไม่?`
        );

        if (!confirmed || !fileEntry) return;

        try {
            await deleteCommandFile(file.id);

            await loadFiles(fileEntry.id);

            showSuccessNotice(
                "ลบไฟล์สำเร็จ!",
                "นำไฟล์ออกจากรายการไฟล์แนบเรียบร้อยแล้ว",
                file.file_name
            );

        } catch (error) {
            console.error(error);

            window.alert(
                getErrorMessage(
                    error,
                    "ไม่สามารถลบไฟล์ได้"
                )
            );
        }
    };

    // ========================================
    // RENDER
    // ========================================

    return (
        <div className="min-h-screen bg-[#ECFDF5] text-slate-800">

            <Navbar variant="commandRegistry" />

            <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">

                {/* ========================================
                    PAGE HEADER
                ======================================== */}

                <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                    <div>
                        <p className="mb-2 text-sm font-medium text-[#047857]">
                            ระบบงานทะเบียน
                        </p>

                        <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
                            ทะเบียนคำสั่ง
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            ระบบบันทึกและจัดการข้อมูลทะเบียนคำสั่ง
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateForm}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#047857] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#065F46]"
                    >
                        <span className="text-lg">＋</span>
                        เพิ่มทะเบียนคำสั่ง
                    </button>

                </div>

                {/* ========================================
                    SUMMARY
                ======================================== */}

                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

                        <p className="text-sm text-slate-500">
                            จำนวนทะเบียนคำสั่งทั้งหมด
                        </p>

                        <p className="mt-2 text-3xl font-bold text-[#047857]">
                            {pagination.total.toLocaleString("th-TH")}
                            <span className="ml-2 text-sm font-normal text-slate-500">
                                รายการ
                            </span>
                        </p>

                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

                        <p className="text-sm text-slate-500">
                            จำนวนรายการในหน้านี้
                        </p>

                        <p className="mt-2 text-3xl font-bold text-slate-700">
                            {entries.length.toLocaleString("th-TH")}
                            <span className="ml-2 text-sm font-normal text-slate-500">
                                รายการ
                            </span>
                        </p>

                    </div>

                </div>

                {/* ========================================
                    TABLE CARD
                ======================================== */}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                    {/* SEARCH */}

                    <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">

                        <div>
                            <h2 className="font-semibold text-slate-800">
                                รายการทะเบียนคำสั่ง
                            </h2>

                            <p className="mt-1 text-xs text-slate-500">
                                ค้นหาจากเลขคำสั่ง รายละเอียด หรือหมายเหตุ
                            </p>
                        </div>

                        <form
                            onSubmit={handleSearch}
                            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
                        >

                            <input
                                type="text"
                                value={searchText}
                                onChange={(event) =>
                                    setSearchText(event.target.value)
                                }
                                placeholder="ค้นหาทะเบียนคำสั่ง..."
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/10 sm:w-72"
                            />

                            <button
                                type="submit"
                                className="rounded-lg bg-[#047857] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#065F46]"
                            >
                                ค้นหา
                            </button>

                            <button
                                type="button"
                                onClick={clearSearch}
                                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
                            >
                                ล้าง
                            </button>

                        </form>

                    </div>

                    {/* TABLE */}

                    <div className="overflow-x-auto">

                        <table className="w-full min-w-[1050px] border-collapse text-left">

                            <thead className="bg-slate-50">

                                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">

                                    <th className="w-16 px-4 py-4 text-center">
                                        ลำดับ
                                    </th>

                                    <th className="w-32 px-4 py-4">
                                        วันที่ลงทะเบียน
                                    </th>

                                    <th className="w-32 px-4 py-4">
                                        วันที่ลงนาม
                                    </th>

                                    <th className="w-36 px-4 py-4">
                                        เลขที่คำสั่ง
                                    </th>

                                    <th className="px-4 py-4">
                                        รายละเอียด
                                    </th>

                                    <th className="px-4 py-4">
                                        หมายเหตุ
                                    </th>

                                    <th className="w-48 px-4 py-4 text-center">
                                        จัดการ
                                    </th>

                                </tr>

                            </thead>

                            <tbody className="divide-y divide-slate-100">

                                {loading ? (

                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-16 text-center text-sm text-slate-500"
                                        >
                                            กำลังโหลดข้อมูล...
                                        </td>
                                    </tr>

                                ) : pageError ? (

                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-16 text-center"
                                        >
                                            <p className="mb-3 text-sm text-red-600">
                                                {pageError}
                                            </p>

                                            <button
                                                type="button"
                                                onClick={() => void loadEntries()}
                                                className="rounded-lg bg-[#047857] px-4 py-2 text-sm text-white"
                                            >
                                                ลองอีกครั้ง
                                            </button>
                                        </td>
                                    </tr>

                                ) : entries.length === 0 ? (

                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-16 text-center text-sm text-slate-500"
                                        >
                                            ไม่พบข้อมูลทะเบียนคำสั่ง
                                        </td>
                                    </tr>

                                ) : (

                                    entries.map((entry, index) => (

                                        <tr
                                            key={entry.id}
                                            className="transition hover:bg-slate-50/80"
                                        >

                                            <td className="px-4 py-4 text-center text-sm text-slate-500">
                                                {pagination.total - ((page - 1) * PAGE_SIZE + index)}
                                            </td>

                                            <td className="px-4 py-4 text-sm tabular-nums text-slate-600">
                                                {formatThaiDate(entry.record_date)}
                                            </td>

                                            <td className="px-4 py-4 text-sm tabular-nums text-slate-600">
                                                {formatThaiDate(entry.signed_date)}
                                            </td>

                                            <td className="px-4 py-4">
                                                <span className="font-semibold text-[#047857]">
                                                    {entry.order_number}
                                                </span>
                                            </td>

                                            <td className="max-w-xs px-4 py-4">
                                                <p className="line-clamp-2 text-sm text-slate-700">
                                                    {entry.details}
                                                </p>
                                            </td>

                                            <td className="max-w-xs px-4 py-4">
                                                <p className="line-clamp-2 text-sm text-slate-600">
                                                    {entry.remark}
                                                </p>
                                            </td>

                                            <td className="px-4 py-4">

                                                <div className="flex items-center justify-center gap-2">

                                                    <button
                                                        type="button"
                                                        onClick={() => openFileModal(entry)}
                                                        title="จัดการไฟล์แนบ"
                                                        className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                                    >
                                                        ไฟล์แนบ
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => openEditForm(entry)}
                                                        title="แก้ไข"
                                                        className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50"
                                                    >
                                                        แก้ไข
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => void handleDeleteEntry(entry)}
                                                        title="ลบ"
                                                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                                    >
                                                        ลบ
                                                    </button>

                                                </div>

                                            </td>

                                        </tr>

                                    ))

                                )}

                            </tbody>

                        </table>

                    </div>

                    {/* PAGINATION */}

                    <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">

                        <p className="text-xs text-slate-500">
                            ทั้งหมด {pagination.total.toLocaleString("th-TH")} รายการ
                            <span className="mx-2">|</span>
                            หน้า {page} / {Math.max(1, pagination.totalPages)}
                        </p>

                        <div className="flex items-center gap-2">

                            <button
                                type="button"
                                disabled={page <= 1 || loading}
                                onClick={() => setPage((previous) => previous - 1)}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                ก่อนหน้า
                            </button>

                            <button
                                type="button"
                                disabled={
                                    page >= pagination.totalPages ||
                                    loading ||
                                    pagination.totalPages === 0
                                }
                                onClick={() => setPage((previous) => previous + 1)}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                ถัดไป
                            </button>

                        </div>

                    </div>

                </div>

            </main>

            {/* ========================================
                CREATE / EDIT MODAL
            ======================================== */}

            {formOpen && (

                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">

                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    {editingEntry
                                        ? "แก้ไขทะเบียนคำสั่ง"
                                        : "เพิ่มทะเบียนคำสั่ง"}
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    กรุณากรอกข้อมูลให้ครบทุกช่อง
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setFormOpen(false)}
                                className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                ×
                            </button>

                        </div>

                        <form onSubmit={handleSaveEntry}>

                            <div className="space-y-5 p-6">

                                {!editingEntry && (

                                    <div className="rounded-xl bg-slate-50 p-4">

                                        <p className="text-sm font-medium text-slate-700">
                                            วันที่ลงทะเบียน
                                        </p>

                                        <p className="mt-1 text-sm text-slate-500">
                                            ระบบจะบันทึกวันที่ปัจจุบันให้อัตโนมัติ
                                        </p>

                                    </div>

                                )}

                                {editingEntry && (

                                    <div className="rounded-xl bg-slate-50 p-4">

                                        <p className="text-sm font-medium text-slate-700">
                                            วันที่ลงทะเบียน
                                        </p>

                                        <p className="mt-1 text-sm text-slate-500">
                                            {formatThaiDate(editingEntry.record_date)}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-400">
                                            วันที่ลงทะเบียนจะไม่เปลี่ยนเมื่อแก้ไขข้อมูล
                                        </p>

                                    </div>

                                )}

                                <div>

                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        วันที่ลงนาม <span className="text-red-500">*</span>
                                    </label>

                                    <input
                                        type="date"
                                        name="signed_date"
                                        value={formData.signed_date}
                                        onChange={handleFormChange}
                                        required
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/10"
                                    />

                                </div>

                                <div>

                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        เลขที่คำสั่ง <span className="text-red-500">*</span>
                                    </label>

                                    <input
                                        type="text"
                                        name="order_number"
                                        value={formData.order_number}
                                        onChange={handleFormChange}
                                        placeholder="เช่น กห 123/2569"
                                        required
                                        maxLength={100}
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/10"
                                    />

                                    <p className="mt-1 text-xs text-slate-400">
                                        กรอกเลขคำสั่งด้วยตนเอง ระบบไม่สร้างเลขให้อัตโนมัติ
                                    </p>

                                </div>

                                <div>

                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        รายละเอียด <span className="text-red-500">*</span>
                                    </label>

                                    <textarea
                                        name="details"
                                        value={formData.details}
                                        onChange={handleFormChange}
                                        placeholder="กรอกรายละเอียดของคำสั่ง"
                                        required
                                        rows={4}
                                        className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/10"
                                    />

                                </div>

                                <div>

                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        หมายเหตุ <span className="text-red-500">*</span>
                                    </label>

                                    <textarea
                                        name="remark"
                                        value={formData.remark}
                                        onChange={handleFormChange}
                                        placeholder="กรอกหมายเหตุ"
                                        required
                                        rows={3}
                                        className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/10"
                                    />

                                </div>

                            </div>

                            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-5">

                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setFormOpen(false)}
                                    className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    ยกเลิก
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-[#047857] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving
                                        ? "กำลังบันทึก..."
                                        : editingEntry
                                            ? "บันทึกการแก้ไข"
                                            : "บันทึกทะเบียนคำสั่ง"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

            {/* ========================================
                FILE MODAL
            ======================================== */}

            {fileEntry && (

                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">

                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    ไฟล์แนบทะเบียนคำสั่ง
                                </h2>

                                <p className="mt-1 text-sm text-[#047857]">
                                    {fileEntry.order_number}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setFileEntry(null)}
                                className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                ×
                            </button>

                        </div>

                        <div className="space-y-6 p-6">

                            {/* UPLOAD */}

                            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">

                                <h3 className="mb-3 text-sm font-semibold text-slate-700">
                                    เพิ่มไฟล์ PDF
                                </h3>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf,application/pdf"
                                    onChange={handleSelectFile}
                                    className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#047857]/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-[#047857] hover:file:bg-[#047857]/20"
                                />

                                <p className="mt-2 text-xs text-slate-400">
                                    รองรับ PDF ขนาดไม่เกิน 10 MB ต่อไฟล์
                                </p>

                                {selectedFile && (

                                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                                        <p className="break-all text-sm text-slate-700">
                                            {selectedFile.name}
                                        </p>

                                        <button
                                            type="button"
                                            disabled={uploading}
                                            onClick={() => void handleUploadFile()}
                                            className="rounded-lg bg-[#047857] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#065F46] disabled:opacity-50"
                                        >
                                            {uploading
                                                ? "กำลังอัปโหลด..."
                                                : "อัปโหลดไฟล์"}
                                        </button>

                                    </div>

                                )}

                            </div>

                            {/* FILE LIST */}

                            <div>

                                <h3 className="mb-3 text-sm font-semibold text-slate-700">
                                    รายการไฟล์แนบ ({files.length})
                                </h3>

                                {filesLoading ? (

                                    <div className="py-8 text-center text-sm text-slate-500">
                                        กำลังโหลดไฟล์...
                                    </div>

                                ) : files.length === 0 ? (

                                    <div className="rounded-xl border border-slate-200 py-10 text-center text-sm text-slate-400">
                                        ยังไม่มีไฟล์แนบ
                                    </div>

                                ) : (

                                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">

                                        {files.map((file) => (

                                            <div
                                                key={file.id}
                                                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                            >

                                                <div className="flex min-w-0 items-center gap-3">

                                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-50 text-xs font-bold text-red-600">
                                                        PDF
                                                    </div>

                                                    <p className="break-all text-sm font-medium text-slate-700">
                                                        {file.file_name}
                                                    </p>

                                                </div>

                                                <div className="flex shrink-0 items-center gap-2">
                                                    <button
    type="button"
    onClick={() => void handleViewFile(file)}
    className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
>
    ดูไฟล์
</button>
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleDownloadFile(file)}
                                                        className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                                    >
                                                        ดาวน์โหลด
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => void handleDeleteFile(file)}
                                                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                                    >
                                                        ลบ
                                                    </button>

                                                </div>

                                            </div>

                                        ))}

                                    </div>

                                )}

                            </div>

                        </div>

                        <div className="flex justify-end border-t border-slate-200 px-6 py-5">

                            <button
                                type="button"
                                onClick={() => setFileEntry(null)}
                                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
                            >
                                ปิด
                            </button>

                        </div>

                    </div>

                </div>

            )}

            {/* ========================================
                SUCCESS NOTIFICATION
            ======================================== */}

            {successNotice && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
                    onClick={() => setSuccessNotice(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="success-notice-title"
                        onClick={(event) => event.stopPropagation()}
                        className="w-full max-w-md overflow-hidden rounded-[28px] border border-emerald-100 bg-white shadow-2xl shadow-emerald-950/20"
                    >
                        <div className="h-2 w-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500" />

                        <div className="px-7 pb-7 pt-8 text-center sm:px-9">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 ring-8 ring-emerald-50">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="h-11 w-11 text-emerald-600"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M5 12.5L9.2 16.5L19 7.5"
                                        stroke="currentColor"
                                        strokeWidth="2.6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </div>

                            <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                                ดำเนินการเรียบร้อย
                            </p>

                            <h2
                                id="success-notice-title"
                                className="mt-2 text-2xl font-bold text-slate-800"
                            >
                                {successNotice.title}
                            </h2>

                            <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-slate-500">
                                {successNotice.message}
                            </p>

                            {successNotice.detail && (
                                <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                                    <p className="break-all text-sm font-semibold text-emerald-800">
                                        {successNotice.detail}
                                    </p>
                                </div>
                            )}

                            <button
                                type="button"
                                autoFocus
                                onClick={() => setSuccessNotice(null)}
                                className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-[#047857] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition duration-200 hover:-translate-y-0.5 hover:bg-[#065F46] focus:outline-none focus:ring-4 focus:ring-emerald-200"
                            >
                                ตกลง
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

export default CommandRegistry;
