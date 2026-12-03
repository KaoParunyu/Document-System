
import api from "./axios";

// ========================================
// TYPES
// ========================================

export type IdType = string | number;

export interface CommandEntry {
    id: IdType;
    record_date: string;
    signed_date: string;
    order_number: string;
    details: string;
    remark: string;
}

export interface CommandFile {
    id: IdType;
    entry_id: IdType;
    file_name: string;
}

export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

// ========================================
// API RESPONSE TYPES
// ========================================

interface ApiResponse<T> {
    message: string;
    data: T;
}

export interface CommandEntryListResponse {
    message: string;
    data: CommandEntry[];
    pagination: Pagination;
}

export interface CommandEntryResponse
    extends ApiResponse<CommandEntry> {}

export interface CommandFileListResponse {
    message: string;
    data: CommandFile[];
}

export interface CommandFileResponse
    extends ApiResponse<CommandFile> {}

export interface DeleteResponse {
    message: string;
    deleted_id?: IdType;
    warning?: string;
}

// ========================================
// GET: ดึงรายการทะเบียนคำสั่ง
// ========================================

export interface GetCommandEntriesParams {
    search?: string;
    page?: number;
    limit?: number;
}

export const getCommandEntries = async (
    params: GetCommandEntriesParams = {}
): Promise<CommandEntryListResponse> => {
    const response = await api.get<CommandEntryListResponse>(
        "/command-registry",
        { params }
    );

    return response.data;
};

// ========================================
// GET: ดึงรายละเอียดคำสั่ง
// ========================================

export const getCommandEntry = async (
    id: IdType
): Promise<CommandEntry> => {
    const response = await api.get<CommandEntryResponse>(
        `/command-registry/${id}`
    );

    return response.data.data;
};

// ========================================
// POST: เพิ่มทะเบียนคำสั่ง
// ========================================

export interface CreateCommandEntryData {
    signed_date: string;
    order_number: string;
    details: string;
    remark: string;
}

export const createCommandEntry = async (
    data: CreateCommandEntryData
): Promise<CommandEntryResponse> => {
    const response = await api.post<CommandEntryResponse>(
        "/command-registry",
        data
    );

    return response.data;
};

// ========================================
// PUT: แก้ไขทะเบียนคำสั่ง
// ========================================

export const updateCommandEntry = async (
    id: IdType,
    data: CreateCommandEntryData
): Promise<CommandEntryResponse> => {
    const response = await api.put<CommandEntryResponse>(
        `/command-registry/${id}`,
        data
    );

    return response.data;
};

// ========================================
// DELETE: ลบทะเบียนคำสั่ง
// ========================================

export const deleteCommandEntry = async (
    id: IdType
): Promise<DeleteResponse> => {
    const response = await api.delete<DeleteResponse>(
        `/command-registry/${id}`
    );

    return response.data;
};

// ========================================
// GET: ดึงรายการไฟล์แนบ
// ========================================

export const getCommandFiles = async (
    entryId: IdType
): Promise<CommandFileListResponse> => {
    const response = await api.get<CommandFileListResponse>(
        `/command-registry/${entryId}/files`
    );

    return response.data;
};

// ========================================
// POST: อัปโหลด PDF
// อัปโหลดครั้งละ 1 ไฟล์
// ========================================

export const uploadCommandFile = async (
    entryId: IdType,
    file: File
): Promise<CommandFileResponse> => {
    const formData = new FormData();

    formData.append("file", file);

    const response = await api.post<CommandFileResponse>(
        `/command-registry/${entryId}/files`,
        formData
    );

    return response.data;
};

// ========================================
// GET: ดาวน์โหลดไฟล์แนบ
// ========================================

export const downloadCommandFile = async (
    fileId: IdType
): Promise<Blob> => {
    const response = await api.get(
        `/command-registry/files/${fileId}/download`,
        {
            responseType: "blob"
        }
    );

    return response.data as Blob;
};

// ========================================
// DELETE: ลบไฟล์แนบ
// ========================================

export const deleteCommandFile = async (
    fileId: IdType
): Promise<DeleteResponse> => {
    const response = await api.delete<DeleteResponse>(
        `/command-registry/files/${fileId}`
    );

    return response.data;
};
