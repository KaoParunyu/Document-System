



import pool from "../config/db.js";
import { createAuditLog } from "../services/auditLogService.js";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { stampPdf, getStampDate } from "../utils/stampPdf.js";
import {
    canOpenDepartmentDocumentPdf
} from "./documentDepartmentController.js";

// ============================================================
// PDF STAMP CONFIGURATION
// ============================================================

// วิธีส่งเอกสารที่ไม่ต้องประทับตรา PDF
// 3 = ส่งแผนก ลับ
// 4 = ส่งทั่วไป ลับ
// 7 = ส่งแผนก ลับมาก
// 8 = ส่งทั่วไป ลับมาก

const OUTGOING_DOCUMENT_METHOD_IDS = new Set([
    3,
    4,
    7,
    8
]);

// ตรวจสอบว่าวิธีลงทะเบียนนี้ต้องประทับตราหรือไม่
const shouldStampPdf = (documentMethodId) => {
    return !OUTGOING_DOCUMENT_METHOD_IDS.has(
        Number(documentMethodId)
    );
};

// ============================================================
// HELPER FUNCTIONS
// ============================================================

// ตรวจสอบ ID จำนวนเต็มบวก
const isValidId = (value) => {
    const number = Number(value);

    return (
        Number.isSafeInteger(number) &&
        number > 0
    );
};

// แปลงค่า ID ที่อาจเป็น null หรือค่าว่าง
const parseNullableId = (value, fieldName) => {
    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return null;
    }

    const number = Number(value);

    if (
        !Number.isSafeInteger(number) ||
        number < 1
    ) {
        throw new Error(`${fieldName} ไม่ถูกต้อง`);
    }

    return number;
};

// ดึง ID ของผู้ใช้ที่ล็อกอินจาก JWT Middleware
const getActorId = (req) => {
    const value =
        req.user?.id ??
        req.user?.userId ??
        req.user?.user_id;

    if (!isValidId(value)) {
        return null;
    }

    return Number(value);
};

// ลบไฟล์อย่างปลอดภัย
const removeFile = (filePath) => {
    if (!filePath) return;

    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.error("Remove File Error:", error);
    }
};

// โฟลเดอร์เก็บ PDF
const getUploadDirectory = () => {
    return path.resolve(
        process.cwd(),
        "uploads",
        "documents"
    );
};

// สร้าง Absolute Path ของไฟล์เอกสาร
const getStoredFileAbsolutePath = (filePath) => {
    if (!filePath) return null;

    const uploadDir = getUploadDirectory();

    const fileName = path.basename(filePath);

    const absolutePath = path.resolve(
        uploadDir,
        fileName
    );

    // ป้องกันการเข้าถึงไฟล์นอกโฟลเดอร์
    if (!absolutePath.startsWith(uploadDir + path.sep)) {
        return null;
    }

    return absolutePath;
};

// ตรวจสอบว่าไฟล์เป็น PDF
const isPdfFile = (file) => {
    if (!file) return true;

    const extension = path.extname(
        file.originalname || ""
    ).toLowerCase();

    return extension === ".pdf";
};

// สร้างชื่อไฟล์จากชื่อวิธีลงทะเบียนและเลขทะเบียน
// ตัวอย่าง: ลงรับแผนก_ลับ_1.pdf
// หากชื่อซ้ำ (เช่น มีเลขเดียวกันคนละปี หรืออัปโหลดไฟล์ใหม่)
// จะเติมปี พ.ศ. และลำดับต่อท้ายเพื่อป้องกันการเขียนทับไฟล์เดิม
const generatePdfFileName = (
    methodName,
    registrationNumber,
    registrationYear,
    uploadDir
) => {
    const safeMethodName = String(methodName || "เอกสาร")
        .normalize("NFKC")
        .trim()
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
        .replace(/\s+/g, "_")
        .replace(/_+/g, "_")
        .replace(/[. ]+$/g, "")
        .slice(0, 100) || "เอกสาร";

    const baseName = `${safeMethodName}_${registrationNumber}`;
    const firstCandidate = `${baseName}.pdf`;

    if (!fs.existsSync(path.join(uploadDir, firstCandidate))) {
        return firstCandidate;
    }

    const yearCandidate = `${baseName}_${registrationYear}.pdf`;

    if (!fs.existsSync(path.join(uploadDir, yearCandidate))) {
        return yearCandidate;
    }

    let suffix = 2;
    let candidate = `${baseName}_${registrationYear}_${suffix}.pdf`;

    while (fs.existsSync(path.join(uploadDir, candidate))) {
        suffix += 1;
        candidate = `${baseName}_${registrationYear}_${suffix}.pdf`;
    }

    return candidate;
};

// ตรวจสอบวิธีลงทะเบียน
const validateMethodAndYear = async (
    db,
    documentMethodId
) => {
    const result = await db.query(
        `
        SELECT
            id,
            method_name
        FROM document_methods
        WHERE id = $1
        `,
        [documentMethodId]
    );

    return result.rows[0] || null;
};

// สร้างเลขทะเบียนถัดไป
const getNextNumberFromDatabase = async (
    db,
    registrationYear,
    documentMethodId
) => {
    const result = await db.query(
        `
        SELECT
            COALESCE(MAX(registration_number), 0) + 1
                AS next_number
        FROM documents
        WHERE registration_year = $1
          AND document_method_id = $2
        `,
        [
            registrationYear,
            documentMethodId
        ]
    );

    return Number(result.rows[0].next_number);
};

// ล็อกการสร้างเลขทะเบียนตามปีและวิธีลงทะเบียน
// ต้องใช้รูปแบบนี้ให้เหมือนกันทุกฟังก์ชัน
const lockRegistrationNumber = async (
    db,
    registrationYear,
    documentMethodId
) => {
    await db.query(
        `
        SELECT pg_advisory_xact_lock(
            $1::integer,
            $2::integer
        )
        `,
        [
            registrationYear,
            documentMethodId
        ]
    );
};

// ============================================================
// GET NEXT REGISTRATION NUMBER
//
// GET /api/documents/next-registration-number
//
// Query:
// document_method_id=3
//
// ใช้แสดงเลขทะเบียนถัดไปในหน้า Insendsimple
// ============================================================

export const getNextRegistrationNumber = async (req, res) => {
    try {
        const documentMethodId = Number(
            req.query.document_method_id
        );

        if (
            !Number.isSafeInteger(documentMethodId) ||
            documentMethodId < 1
        ) {
            return res.status(400).json({
                message: "กรุณาระบุวิธีลงทะเบียนให้ถูกต้อง"
            });
        }

        // ใช้ปี พ.ศ. จากระบบเดิม
        // แม้เอกสารส่งจะไม่ประทับตรา ก็ยังต้องใช้ปีทะเบียน
        const stampedAt = new Date();

        const { registrationYear } = getStampDate(stampedAt);

        // ตรวจสอบวิธีลงทะเบียน
        const method = await validateMethodAndYear(
            pool,
            documentMethodId
        );

        if (!method) {
            return res.status(404).json({
                message: "ไม่พบวิธีลงทะเบียน"
            });
        }

        const nextNumber = await getNextNumberFromDatabase(
            pool,
            registrationYear,
            documentMethodId
        );

        return res.json({
            registration_year: registrationYear,
            document_method_id: documentMethodId,
            document_method_name: method.method_name,
            registration_number: nextNumber
        });

    } catch (err) {
        console.error(
            "Get Next Registration Number Error:",
            err
        );

        return res.status(500).json({
            message: "ไม่สามารถดึงเลขทะเบียนถัดไปได้",
            error: err.message
        });
    }
};

// ============================================================
// GET DOCUMENTS
//
// GET /api/documents
//
// Query:
// search
// year
// document_type_id
// urgency
// document_method_id
// is_deleted
// page
// limit
// ============================================================

export const getDocuments = async (req, res) => {
    try {
        const {
            search,
            year,
            document_type_id,
            urgency,
            document_method_id,
            is_deleted,
            page = "1",
            limit = "20"
        } = req.query;

        // ----------------------------------------
        // PAGINATION VALIDATION
        // ----------------------------------------
        const sortOrder =
    req.query.sort === "created_at_desc"
        ? "d.created_at DESC NULLS LAST, d.id DESC"
        : "d.registration_year DESC, d.registration_number DESC, d.id DESC";
        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        if (
            !Number.isSafeInteger(pageNumber) ||
            pageNumber < 1 ||
            !Number.isSafeInteger(limitNumber) ||
            limitNumber < 1 ||
            limitNumber > 100
        ) {
            return res.status(400).json({
                message:
                    "page ต้องไม่น้อยกว่า 1 และ limit ต้องอยู่ระหว่าง 1 ถึง 100"
            });
        }

        const conditions = [];
        const values = [];

        const addCondition = (sql, value) => {
            values.push(value);

            conditions.push(
                sql.replace("?", `$${values.length}`)
            );
        };

        // ----------------------------------------
        // SEARCH
        // ----------------------------------------

        if (
            search &&
            String(search).trim()
        ) {
            values.push(`%${String(search).trim()}%`);

            const p = `$${values.length}`;

            conditions.push(`
                (
                    d.title ILIKE ${p}

                    OR d.book_number ILIKE ${p}

                    OR d.registration_number::TEXT ILIKE ${p}

                    OR EXISTS (
                        SELECT 1
                        FROM organizations search_sender
                        WHERE search_sender.id = d.sender_id
                          AND search_sender.organization_name ILIKE ${p}
                    )

                    OR EXISTS (
                        SELECT 1
                        FROM organizations search_receiver
                        WHERE search_receiver.id = d.receiver_id
                          AND search_receiver.organization_name ILIKE ${p}
                    )
                )
            `);
        }

        // ----------------------------------------
        // YEAR
        // ----------------------------------------

        if (
            year !== undefined &&
            year !== ""
        ) {
            const yearNumber = Number(year);

            if (
                !Number.isSafeInteger(yearNumber) ||
                yearNumber < 2500
            ) {
                return res.status(400).json({
                    message: "ปีทะเบียนไม่ถูกต้อง"
                });
            }

            addCondition(
                "d.registration_year = ?",
                yearNumber
            );
        }

        // ----------------------------------------
        // DOCUMENT TYPE
        // ----------------------------------------

        if (
            document_type_id !== undefined &&
            document_type_id !== ""
        ) {
            const typeId = Number(document_type_id);

            if (
                !Number.isSafeInteger(typeId) ||
                typeId < 1
            ) {
                return res.status(400).json({
                    message: "document_type_id ไม่ถูกต้อง"
                });
            }

            addCondition(
                "d.document_type_id = ?",
                typeId
            );
        }

        // ----------------------------------------
        // URGENCY
        // ----------------------------------------

        if (
            urgency &&
            String(urgency).trim()
        ) {
            addCondition(
                "d.urgency = ?",
                String(urgency).trim()
            );
        }

        // ----------------------------------------
        // DOCUMENT METHOD
        //
        // 1 = ลงรับแผนก ลับ
        // 2 = ลงรับทั่วไป ลับ
        // 3 = ส่งแผนก ลับ
        // 4 = ส่งทั่วไป ลับ
        // 5 = ลงรับแผนก ลับมาก
        // 6 = ลงรับทั่วไป ลับมาก
        // 7 = ส่งแผนก ลับมาก
        // 8 = ส่งทั่วไป ลับมาก
        // ----------------------------------------

        if (
            document_method_id !== undefined &&
            document_method_id !== ""
        ) {
            const methodId = Number(document_method_id);

            if (
                !Number.isSafeInteger(methodId) ||
                methodId < 1
            ) {
                return res.status(400).json({
                    message: "document_method_id ไม่ถูกต้อง"
                });
            }

            addCondition(
                "d.document_method_id = ?",
                methodId
            );
        }

        // ----------------------------------------
        // SOFT DELETE FILTER
        //
        // ไม่ส่ง is_deleted:
        // แสดงทั้งหมด
        //
        // true:
        // เฉพาะรายการที่ถูกลบ
        //
        // false:
        // เฉพาะรายการปกติ
        // ----------------------------------------

        if (
            is_deleted !== undefined &&
            is_deleted !== ""
        ) {
            if (
                is_deleted !== "true" &&
                is_deleted !== "false"
            ) {
                return res.status(400).json({
                    message: "is_deleted ต้องเป็น true หรือ false"
                });
            }

            addCondition(
                "COALESCE(d.is_deleted, FALSE) = ?",
                is_deleted === "true"
            );
        }

        const whereClause = conditions.length > 0
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        // ====================================================
        // COUNT
        // ====================================================

        const countResult = await pool.query(
            `
            SELECT COUNT(*) AS total

            FROM documents d

            ${whereClause}
            `,
            values
        );

        const total = Number(
            countResult.rows[0].total
        );

        // ====================================================
        // PAGINATION VALUES
        // ====================================================

        const offset =
            (pageNumber - 1) * limitNumber;

        const dataValues = [
            ...values,
            limitNumber,
            offset
        ];

        // ====================================================
        // DOCUMENT LIST
        // ====================================================

        const result = await pool.query(
            `
            SELECT
                d.id,

                d.registration_year,
                d.registration_number,

                d.document_date,
                d.book_number,
                d.title,

                d.document_type_id,
                dt.type_name AS document_type_name,

                d.urgency,
                d.received_date,
                d.imported_at,

                d.document_method_id,
                dm.method_name AS document_method_name,

                d.sender_id,
                sender.organization_name AS sender_name,

                d.receiver_id,
                receiver.organization_name AS receiver_name,

                d.recorder_id,
                u.full_name AS recorder_name,

                d.action,
                d.remark,
                d.file_path,

                d.created_at,
                d.updated_at,

                -- SOFT DELETE
                COALESCE(d.is_deleted, FALSE) AS is_deleted,
                d.deleted_at,
                d.deleted_by,
                deleted_user.full_name AS deleted_by_name,
                d.delete_reason,

                -- DEPARTMENTS
                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'id', dd.id,
                                'department_id', dd.department_id,
                                'department_code', dep.department_code,
                                'department_name', dep.department_name,

                                'sent_at', dd.sent_at,
                                'received_at', dd.received_at,

                                'received_by', dd.received_by,
                                'received_by_name', receiver_user.full_name,

                                'status', dd.status,
                                'remark', dd.remark,

                                'recalled_at', dd.recalled_at,
                                'recalled_by', dd.recalled_by,
                                'recall_remark', dd.recall_remark
                            )
                            ORDER BY dd.id
                        )

                        FROM document_departments dd

                        INNER JOIN departments dep
                            ON dep.id = dd.department_id

                        LEFT JOIN users receiver_user
                            ON receiver_user.id = dd.received_by

                        WHERE dd.document_id = d.id
                    ),
                    '[]'::json
                ) AS departments

            FROM documents d

            LEFT JOIN document_types dt
                ON dt.id = d.document_type_id

            LEFT JOIN document_methods dm
                ON dm.id = d.document_method_id

            LEFT JOIN organizations sender
                ON sender.id = d.sender_id

            LEFT JOIN organizations receiver
                ON receiver.id = d.receiver_id

            LEFT JOIN users u
                ON u.id = d.recorder_id

            LEFT JOIN users deleted_user
                ON deleted_user.id = d.deleted_by

            ${whereClause}

    ORDER BY ${sortOrder}

            LIMIT $${values.length + 1}
            OFFSET $${values.length + 2}
            `,
            dataValues
        );

        return res.json({
            data: result.rows,

            pagination: {
                page: pageNumber,
                limit: limitNumber,
                total,
                totalPages: Math.ceil(
                    total / limitNumber
                )
            }
        });

    } catch (err) {
        console.error("Get Documents Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถค้นหาเอกสารได้",
            error: err.message,
            code: err.code
        });
    }
};

// ============================================================
// GET DOCUMENT BY ID
//
// GET /api/documents/:id
//
// รายละเอียดเอกสาร + ประวัติส่งแผนก
// ============================================================

export const getDocumentById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        // ----------------------------------------
        // DOCUMENT
        // ----------------------------------------

        const documentResult = await pool.query(
            `
            SELECT
                d.id,

                d.registration_year,
                d.registration_number,

                d.document_date,
                d.book_number,
                d.title,

                d.document_type_id,
                dt.type_name AS document_type_name,

                d.urgency,
                d.received_date,
                d.imported_at,

                d.document_method_id,
                dm.method_name AS document_method_name,

                d.sender_id,
                sender.organization_name AS sender_name,

                d.receiver_id,
                receiver.organization_name AS receiver_name,

                d.recorder_id,
                u.full_name AS recorder_name,

                d.action,
                d.remark,
                d.file_path,

                d.created_at,
                d.updated_at,

                -- SOFT DELETE
                COALESCE(d.is_deleted, FALSE) AS is_deleted,
                d.deleted_at,
                d.deleted_by,
                deleted_user.full_name AS deleted_by_name,
                d.delete_reason

            FROM documents d

            LEFT JOIN document_types dt
                ON dt.id = d.document_type_id

            LEFT JOIN document_methods dm
                ON dm.id = d.document_method_id

            LEFT JOIN organizations sender
                ON sender.id = d.sender_id

            LEFT JOIN organizations receiver
                ON receiver.id = d.receiver_id

            LEFT JOIN users u
                ON u.id = d.recorder_id

            LEFT JOIN users deleted_user
                ON deleted_user.id = d.deleted_by

            WHERE d.id = $1
            `,
            [id]
        );

        if (documentResult.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบเอกสาร"
            });
        }

        const document = documentResult.rows[0];

        // ----------------------------------------
        // DEPARTMENT DISPATCH HISTORY
        // ----------------------------------------

        const departmentResult = await pool.query(
            `
            SELECT
                dd.id,
                dd.document_id,

                dd.department_id,
                dep.department_code,
                dep.department_name,

                dd.sent_at,
                dd.received_at,

                dd.received_by,
                receiver_user.full_name AS received_by_name,

                dd.status,
                dd.remark,

                dd.recalled_at,
                dd.recalled_by,
                recalled_user.full_name AS recalled_by_name,
                dd.recall_remark

            FROM document_departments dd

            INNER JOIN departments dep
                ON dep.id = dd.department_id

            LEFT JOIN users receiver_user
                ON receiver_user.id = dd.received_by

            LEFT JOIN users recalled_user
                ON recalled_user.id = dd.recalled_by

            WHERE dd.document_id = $1

            ORDER BY dd.id
            `,
            [id]
        );

        return res.json({
            document,
            departments: departmentResult.rows
        });

    } catch (err) {
        console.error("Get Document Detail Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถโหลดรายละเอียดเอกสารได้",
            error: err.message,
            code: err.code
        });
    }
};

// ============================================================
// CREATE DOCUMENT
//
// POST /api/documents
//
// รองรับ:
// 1 = ลงรับแผนก ลับ
// 2 = ลงรับทั่วไป ลับ
// 3 = ส่งแผนก ลับ
// 4 = ส่งทั่วไป ลับ
// 5 = ลงรับแผนก ลับมาก
// 6 = ลงรับทั่วไป ลับมาก
// 7 = ส่งแผนก ลับมาก
// 8 = ส่งทั่วไป ลับมาก
//
// registration_number:
// ส่งมา = ใช้เลขที่ระบุ
// ไม่ส่งมา = สร้างเลขถัดไป
//
// PDF:
// field name = file
//
// วิธี 3, 4, 7, 8:
// เก็บ PDF ต้นฉบับ ไม่ประทับตรา
//
// วิธี 1, 2, 5, 6:
// ประทับตรา PDF
// ============================================================

export const createDocument = async (req, res) => {
    const client = await pool.connect();

    let transactionStarted = false;

    let finalFilePath = null;
    let temporaryStampedPath = null;

    try {
        const {
            registration_number,

            document_date,
            book_number,
            title,
            document_type_id,
            urgency,
            received_date,
            document_method_id,

            sender_id,
            receiver_id,
            recorder_id,

            action,
            remark
        } = req.body;

        // ----------------------------------------
        // VALIDATE TITLE
        // ----------------------------------------

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            return res.status(400).json({
                message: "กรุณาระบุชื่อเรื่องเอกสาร"
            });
        }

        // ----------------------------------------
        // VALIDATE DOCUMENT TYPE
        // ----------------------------------------

        const typeId = Number(document_type_id);

        if (
            !Number.isSafeInteger(typeId) ||
            typeId < 1
        ) {
            return res.status(400).json({
                message: "กรุณาระบุประเภทเอกสาร"
            });
        }

        // ----------------------------------------
        // VALIDATE DOCUMENT METHOD
        // ----------------------------------------

        const documentMethodId = Number(
            document_method_id
        );

        if (
            !Number.isSafeInteger(documentMethodId) ||
            documentMethodId < 1
        ) {
            return res.status(400).json({
                message: "กรุณาระบุวิธีลงทะเบียน"
            });
        }

        // ----------------------------------------
        // VALIDATE REGISTRATION NUMBER
        // ----------------------------------------

        let requestedRegistrationNumber = null;

        if (
            registration_number !== undefined &&
            registration_number !== null &&
            String(registration_number).trim() !== ""
        ) {
            requestedRegistrationNumber = Number(
                registration_number
            );

            if (
                !Number.isSafeInteger(
                    requestedRegistrationNumber
                ) ||
                requestedRegistrationNumber < 1
            ) {
                return res.status(400).json({
                    message:
                        "เลขทะเบียนต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป"
                });
            }
        }

        // ----------------------------------------
        // VALIDATE IDS
        // ----------------------------------------

        let senderId;
        let receiverId;
        let recorderId;

        try {
            senderId = parseNullableId(
                sender_id,
                "sender_id"
            );

            receiverId = parseNullableId(
                receiver_id,
                "receiver_id"
            );

            // ถ้าฟอร์มไม่ได้ส่ง recorder_id ให้ใช้ผู้ใช้ที่ล็อกอิน
            recorderId = recorder_id
                ? parseNullableId(
                    recorder_id,
                    "recorder_id"
                )
                : getActorId(req);

        } catch (validationError) {
            return res.status(400).json({
                message: validationError.message
            });
        }

        // ----------------------------------------
        // VALIDATE PDF
        // ----------------------------------------

        if (!isPdfFile(req.file)) {
            return res.status(400).json({
                message:
                    "อนุญาตให้อัปโหลดเฉพาะไฟล์ PDF เท่านั้น"
            });
        }

        // ----------------------------------------
        // REGISTRATION YEAR
        //
        // ใช้ปี พ.ศ. เหมือนเดิม
        // แม้เอกสารส่งจะไม่ประทับตรา PDF
        // ----------------------------------------

        const stampedAt = new Date();

        const { registrationYear } = getStampDate(
            stampedAt
        );

        // ----------------------------------------
        // BEGIN TRANSACTION
        // ----------------------------------------

        await client.query("BEGIN");
        transactionStarted = true;

        // ล็อกเลขทะเบียนตามปีและวิธีลงทะเบียน
        await lockRegistrationNumber(
            client,
            registrationYear,
            documentMethodId
        );

        // ----------------------------------------
        // CHECK DOCUMENT METHOD
        // ----------------------------------------

        const method = await validateMethodAndYear(
            client,
            documentMethodId
        );

        if (!method) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "ไม่พบวิธีลงทะเบียนที่เลือก"
            });
        }

        // ----------------------------------------
        // DETERMINE REGISTRATION NUMBER
        // ----------------------------------------

        let registrationNumber;

        if (requestedRegistrationNumber !== null) {
            // ใช้เลขที่ผู้ใช้กรอกเอง
            registrationNumber =
                requestedRegistrationNumber;

        } else {
            // ใช้เลขถัดไปอัตโนมัติ
            registrationNumber =
                await getNextNumberFromDatabase(
                    client,
                    registrationYear,
                    documentMethodId
                );
        }

        // ----------------------------------------
        // CHECK DUPLICATE REGISTRATION NUMBER
        // ----------------------------------------

        const duplicateResult = await client.query(
            `
            SELECT id

            FROM documents

            WHERE registration_year = $1
              AND document_method_id = $2
              AND registration_number = $3

            LIMIT 1
            `,
            [
                registrationYear,
                documentMethodId,
                registrationNumber
            ]
        );

        if (duplicateResult.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    `เลขทะเบียน ${registrationNumber} ถูกใช้งานแล้วในปีนี้`,

                registration_year: registrationYear,
                registration_number: registrationNumber,
                document_method_id: documentMethodId
            });
        }

        // ----------------------------------------
        // CREATE PDF
        //
        // วิธีส่ง 3, 4, 7, 8:
        // คัดลอกไฟล์ PDF ต้นฉบับ ไม่ประทับตรา
        //
        // วิธีลงรับ 1, 2, 5, 6:
        // ประทับตรา PDF
        // ----------------------------------------

        const stampPdfFile = shouldStampPdf(
            documentMethodId
        );

        if (req.file) {
            const uploadDir = getUploadDirectory();

            fs.mkdirSync(uploadDir, {
                recursive: true
            });

            const newFileName = generatePdfFileName(
                method.method_name,
                registrationNumber,
                registrationYear,
                uploadDir
            );

            finalFilePath = path.join(
                uploadDir,
                newFileName
            );

            if (stampPdfFile) {
                // ----------------------------------------
                // วิธีลงรับ: ประทับตรา PDF
                // ----------------------------------------

                temporaryStampedPath = path.join(
                    uploadDir,
                    `.stamped-${crypto.randomUUID()}.pdf`
                );

                await stampPdf({
                    inputPath: req.file.path,
                    outputPath: temporaryStampedPath,
                    registrationNumber,
                    stampedAt
                });

                fs.renameSync(
                    temporaryStampedPath,
                    finalFilePath
                );

                temporaryStampedPath = null;

            } else {
                // ----------------------------------------
                // วิธีส่ง: เก็บ PDF ต้นฉบับ
                // โดยไม่ประทับตรา
                // ----------------------------------------

                fs.copyFileSync(
                    req.file.path,
                    finalFilePath
                );
            }
        }

        const filePath = finalFilePath
            ? `/uploads/documents/${path.basename(finalFilePath)}`
            : null;

        // ----------------------------------------
        // INSERT DOCUMENT
        // ----------------------------------------

        const result = await client.query(
            `
            INSERT INTO documents (
                registration_year,
                registration_number,

                document_date,
                book_number,
                title,

                document_type_id,
                urgency,
                received_date,

                document_method_id,

                sender_id,
                receiver_id,
                recorder_id,

                action,
                remark,

                file_path,
                created_at
            )
            VALUES (
                $1, $2,
                $3, $4, $5,
                $6, $7, $8,
                $9,
                $10, $11, $12,
                $13, $14,
                $15,
                $16
            )
            RETURNING *
            `,
            [
                registrationYear,
                registrationNumber,

                document_date || null,
                book_number || null,
                title.trim(),

                typeId,
                urgency || null,
                received_date || null,

                documentMethodId,

                senderId,
                receiverId,
                recorderId,

                action || null,
                remark || null,

                filePath,
                stampedAt
            ]
        );

        const document = result.rows[0];

        // ----------------------------------------
        // AUDIT LOG
        // ----------------------------------------

        await createAuditLog({
            db: client,

            documentId: document.id,
            userId: document.recorder_id,

            action: "CREATE",

            newValue: JSON.stringify({
                registration_year: document.registration_year,
                registration_number: document.registration_number,

                document_method_id: document.document_method_id,
                document_method_name: method.method_name,

                title: document.title,
                file_path: document.file_path
            }),

            description:
                `สร้างเอกสารเลขทะเบียน ${document.registration_number}`
        });

        // ----------------------------------------
        // COMMIT
        // ----------------------------------------

        await client.query("COMMIT");
        transactionStarted = false;

        // ป้องกันไม่ให้ catch ลบไฟล์หลังบันทึกสำเร็จ
        finalFilePath = null;

        return res.status(201).json({
            message: stampPdfFile
                ? "บันทึกเอกสารและประทับตรา PDF สำเร็จ"
                : "บันทึกเอกสารสำเร็จ โดยเก็บไฟล์ PDF ต้นฉบับ",

            data: document
        });

    } catch (err) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
            transactionStarted = false;
        }

        removeFile(temporaryStampedPath);
        removeFile(finalFilePath);

        console.error("Create Document Error:", err);

        if (err.code === "23505") {
            return res.status(409).json({
                message:
                    "เลขทะเบียนนี้ถูกใช้งานแล้ว กรุณาเลือกเลขอื่น",
                code: err.code
            });
        }

        return res.status(500).json({
            message: "ไม่สามารถบันทึกเอกสารได้",
            error: err.message,
            code: err.code
        });

    } finally {
        // ลบไฟล์ต้นฉบับจาก Multer
        removeFile(req.file?.path);

        client.release();
    }
};

// ============================================================
// UPDATE DOCUMENT
//
// PUT /api/documents/:id
//
// ถ้าไม่ได้ส่ง field มา จะเก็บค่าเดิม
//
// ถ้ามี PDF ใหม่:
// - วิธีส่ง 3, 4, 7, 8: ไม่ประทับตรา
// - วิธีลงรับ 1, 2, 5, 6: ประทับตรา
//
// ถ้าไม่มี PDF ใหม่:
// ใช้ไฟล์เดิม
// ============================================================

export const updateDocument = async (req, res) => {
    const client = await pool.connect();

    let transactionStarted = false;

    let temporaryStampedPath = null;
    let newFinalFilePath = null;

    let oldFilePath = null;

    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        if (!isPdfFile(req.file)) {
            return res.status(400).json({
                message:
                    "อนุญาตให้อัปโหลดเฉพาะไฟล์ PDF เท่านั้น"
            });
        }

        const {
            document_date,
            book_number,
            title,
            document_type_id,
            urgency,
            received_date,
            document_method_id,
            sender_id,
            receiver_id,
            recorder_id,
            action,
            remark
        } = req.body;

        // ----------------------------------------
        // BEGIN TRANSACTION
        // ----------------------------------------

        await client.query("BEGIN");
        transactionStarted = true;

        // ----------------------------------------
        // GET OLD DOCUMENT
        // ----------------------------------------

        const existingResult = await client.query(
            `
            SELECT *

            FROM documents

            WHERE id = $1

            FOR UPDATE
            `,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "ไม่พบเอกสาร"
            });
        }

        const oldDocument = existingResult.rows[0];

        // ป้องกันแก้ไขเอกสารที่ถูกลบ
        if (oldDocument.is_deleted) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขได้"
            });
        }

        // ----------------------------------------
        // PREPARE NEW DOCUMENT DATA
        // ----------------------------------------

        const effectiveTitle =
            title === undefined
                ? oldDocument.title
                : String(title).trim();

        if (!effectiveTitle) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "กรุณาระบุชื่อเรื่องเอกสาร"
            });
        }

        const keepOldValue = (value, oldValue) => {
            if (value === undefined) {
                return oldValue;
            }

            if (value === "") {
                return null;
            }

            return value;
        };

        let effectiveMethodId;
        let effectiveTypeId;

        let newSenderId;
        let newReceiverId;
        let newRecorderId;

        try {
            effectiveMethodId =
                document_method_id === undefined ||
                document_method_id === ""
                    ? Number(oldDocument.document_method_id)
                    : Number(document_method_id);

            if (
                !Number.isSafeInteger(effectiveMethodId) ||
                effectiveMethodId < 1
            ) {
                throw new Error(
                    "วิธีลงทะเบียนไม่ถูกต้อง"
                );
            }

            const rawTypeId = keepOldValue(
                document_type_id,
                oldDocument.document_type_id
            );

            effectiveTypeId = parseNullableId(
                rawTypeId,
                "document_type_id"
            );

            newSenderId = sender_id === undefined
                ? oldDocument.sender_id
                : parseNullableId(sender_id, "sender_id");

            newReceiverId = receiver_id === undefined
                ? oldDocument.receiver_id
                : parseNullableId(receiver_id, "receiver_id");

            newRecorderId = recorder_id === undefined
                ? oldDocument.recorder_id
                : parseNullableId(recorder_id, "recorder_id");

        } catch (validationError) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: validationError.message
            });
        }

        const newDocument = {
            document_date: keepOldValue(
                document_date,
                oldDocument.document_date
            ),

            book_number: keepOldValue(
                book_number,
                oldDocument.book_number
            ),

            title: effectiveTitle,

            document_type_id: effectiveTypeId,

            urgency: keepOldValue(
                urgency,
                oldDocument.urgency
            ),

            received_date: keepOldValue(
                received_date,
                oldDocument.received_date
            ),

            document_method_id: effectiveMethodId,

            sender_id: newSenderId,
            receiver_id: newReceiverId,
            recorder_id: newRecorderId,

            action: keepOldValue(
                action,
                oldDocument.action
            ),

            remark: keepOldValue(
                remark,
                oldDocument.remark
            ),

            file_path: oldDocument.file_path
        };

        // ----------------------------------------
        // CHECK DOCUMENT METHOD
        // ----------------------------------------

        const method = await validateMethodAndYear(
            client,
            newDocument.document_method_id
        );

        if (!method) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "ไม่พบวิธีลงทะเบียน"
            });
        }

        // ----------------------------------------
        // CHECK IF METHOD CHANGED
        //
        // เมื่อต้องเปลี่ยนวิธีลงทะเบียน
        // เลขเดิมต้องไม่ซ้ำในวิธีปลายทาง
        // ----------------------------------------

        if (
            Number(newDocument.document_method_id) !==
            Number(oldDocument.document_method_id)
        ) {
            const methodIds = [
                Number(oldDocument.document_method_id),
                Number(newDocument.document_method_id)
            ];

            // ล็อกตามลำดับ ID เพื่อป้องกัน Deadlock
            const uniqueMethodIds = [
                ...new Set(methodIds)
            ].sort((a, b) => a - b);

            for (const methodId of uniqueMethodIds) {
                await lockRegistrationNumber(
                    client,
                    Number(oldDocument.registration_year),
                    methodId
                );
            }

            const duplicateResult = await client.query(
                `
                SELECT id

                FROM documents

                WHERE registration_year = $1
                  AND document_method_id = $2
                  AND registration_number = $3
                  AND id <> $4

                LIMIT 1
                `,
                [
                    oldDocument.registration_year,
                    newDocument.document_method_id,
                    oldDocument.registration_number,
                    id
                ]
            );

            if (duplicateResult.rows.length > 0) {
                await client.query("ROLLBACK");
                transactionStarted = false;

                return res.status(409).json({
                    message:
                        "เลขทะเบียนเดิมซ้ำกับเอกสารในวิธีลงทะเบียนปลายทาง"
                });
            }
        }

        // ----------------------------------------
        // REPLACE PDF IF UPLOADED
        //
        // วิธีส่ง 3, 4, 7, 8:
        // เก็บ PDF ต้นฉบับ ไม่ประทับตรา
        //
        // วิธีลงรับ 1, 2, 5, 6:
        // ประทับตรา PDF
        // ----------------------------------------

        const stampPdfFile = shouldStampPdf(
            newDocument.document_method_id
        );

        if (req.file) {
            const uploadDir = getUploadDirectory();

            fs.mkdirSync(uploadDir, {
                recursive: true
            });

            const newFileName = generatePdfFileName(
                method.method_name,
                oldDocument.registration_number,
                oldDocument.registration_year,
                uploadDir
            );

            newFinalFilePath = path.join(
                uploadDir,
                newFileName
            );

            if (stampPdfFile) {
                // ----------------------------------------
                // วิธีลงรับ: ประทับตรา PDF ใหม่
                // ----------------------------------------

                temporaryStampedPath = path.join(
                    uploadDir,
                    `.stamped-${crypto.randomUUID()}.pdf`
                );

                await stampPdf({
                    inputPath: req.file.path,
                    outputPath: temporaryStampedPath,

                    registrationNumber:
                        oldDocument.registration_number,

                    stampedAt: new Date()
                });

                fs.renameSync(
                    temporaryStampedPath,
                    newFinalFilePath
                );

                temporaryStampedPath = null;

            } else {
                // ----------------------------------------
                // วิธีส่ง: คัดลอก PDF ต้นฉบับ
                // โดยไม่ประทับตรา
                // ----------------------------------------

                fs.copyFileSync(
                    req.file.path,
                    newFinalFilePath
                );
            }

            newDocument.file_path =
                `/uploads/documents/${newFileName}`;
        }

        // ----------------------------------------
        // UPDATE DOCUMENT
        // ----------------------------------------

        const updateResult = await client.query(
            `
            UPDATE documents

            SET
                document_date = $1,
                book_number = $2,
                title = $3,
                document_type_id = $4,
                urgency = $5,
                received_date = $6,
                document_method_id = $7,
                sender_id = $8,
                receiver_id = $9,
                recorder_id = $10,
                action = $11,
                remark = $12,
                file_path = $13,

                updated_at = CURRENT_TIMESTAMP

            WHERE id = $14

            RETURNING *
            `,
            [
                newDocument.document_date,
                newDocument.book_number,
                newDocument.title,
                newDocument.document_type_id,
                newDocument.urgency,
                newDocument.received_date,
                newDocument.document_method_id,
                newDocument.sender_id,
                newDocument.receiver_id,
                newDocument.recorder_id,
                newDocument.action,
                newDocument.remark,
                newDocument.file_path,
                id
            ]
        );

        const updatedDocument = updateResult.rows[0];

        // ----------------------------------------
        // AUDIT LOG
        // ----------------------------------------

        const fieldsToCheck = [
            "document_date",
            "book_number",
            "title",
            "document_type_id",
            "urgency",
            "received_date",
            "document_method_id",
            "sender_id",
            "receiver_id",
            "recorder_id",
            "action",
            "remark",
            "file_path"
        ];

        for (const field of fieldsToCheck) {
            const oldValue =
                oldDocument[field] == null
                    ? null
                    : String(oldDocument[field]);

            const newValue =
                updatedDocument[field] == null
                    ? null
                    : String(updatedDocument[field]);

            if (oldValue !== newValue) {
                await createAuditLog({
                    db: client,

                    documentId: updatedDocument.id,

                    userId:
                        getActorId(req) ||
                        updatedDocument.recorder_id,

                    action: "UPDATE",

                    fieldName: field,

                    oldValue,
                    newValue,

                    description: `แก้ไขข้อมูล ${field}`
                });
            }
        }

        oldFilePath = oldDocument.file_path;

        // ----------------------------------------
        // COMMIT
        // ----------------------------------------

        await client.query("COMMIT");
        transactionStarted = false;

        // ลบไฟล์เก่าหลังจากบันทึกสำเร็จแล้วเท่านั้น
        if (req.file && oldFilePath) {
            const oldAbsolutePath =
                getStoredFileAbsolutePath(oldFilePath);

            if (
                oldAbsolutePath &&
                oldAbsolutePath !== newFinalFilePath
            ) {
                removeFile(oldAbsolutePath);
            }
        }

        newFinalFilePath = null;

        return res.json({
            message: req.file
                ? stampPdfFile
                    ? "แก้ไขเอกสารและประทับตรา PDF สำเร็จ"
                    : "แก้ไขเอกสารและบันทึก PDF โดยไม่ประทับตราสำเร็จ"
                : "แก้ไขเอกสารสำเร็จ",

            data: updatedDocument
        });

    } catch (err) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
            transactionStarted = false;
        }

        removeFile(temporaryStampedPath);
        removeFile(newFinalFilePath);

        console.error("Update Document Error:", err);

        if (err.code === "23505") {
            return res.status(409).json({
                message:
                    "ข้อมูลเอกสารซ้ำกับรายการที่มีอยู่แล้ว",
                code: err.code
            });
        }

        return res.status(500).json({
            message: "ไม่สามารถแก้ไขเอกสารได้",
            error: err.message,
            code: err.code
        });

    } finally {
        removeFile(req.file?.path);

        client.release();
    }
};

// ============================================================
// CHANGE REGISTRATION NUMBER
//
// PATCH /api/documents/:id/registration-number
//
// เปลี่ยนเลขทะเบียนหลังจากสร้างเอกสาร
// ============================================================

export const changeRegistrationNumber = async (req, res) => {
    const client = await pool.connect();

    let transactionStarted = false;

    try {
        const { id } = req.params;

        const { registration_number, changed_by } = req.body;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        const newNumber = Number(registration_number);

        if (
            registration_number === undefined ||
            registration_number === null ||
            registration_number === "" ||
            !Number.isSafeInteger(newNumber) ||
            newNumber < 1
        ) {
            return res.status(400).json({
                message: "เลขทะเบียนต้องเป็นจำนวนเต็มบวก"
            });
        }

        await client.query("BEGIN");
        transactionStarted = true;

        // ----------------------------------------
        // GET AND LOCK DOCUMENT
        // ----------------------------------------

        const documentResult = await client.query(
            `
            SELECT
                id,
                registration_year,
                registration_number,
                document_method_id,
                recorder_id,
                title,
                is_deleted

            FROM documents

            WHERE id = $1

            FOR UPDATE
            `,
            [id]
        );

        if (documentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "ไม่พบเอกสาร"
            });
        }

        const document = documentResult.rows[0];

        if (document.is_deleted) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "เอกสารถูกลบแล้ว ไม่สามารถเปลี่ยนเลขทะเบียนได้"
            });
        }

        const oldNumber = Number(
            document.registration_number
        );

        const registrationYear = Number(
            document.registration_year
        );

        const documentMethodId = Number(
            document.document_method_id
        );

        if (oldNumber === newNumber) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message:
                    "เลขทะเบียนใหม่ต้องแตกต่างจากเลขทะเบียนเดิม"
            });
        }

        // ----------------------------------------
        // LOCK SAME KEY AS CREATE DOCUMENT
        // ----------------------------------------

        await lockRegistrationNumber(
            client,
            registrationYear,
            documentMethodId
        );

        // ----------------------------------------
        // CHECK DUPLICATE
        //
        // ตรวจเฉพาะปีและวิธีลงทะเบียนเดียวกัน
        // ----------------------------------------

        const duplicateResult = await client.query(
            `
            SELECT id

            FROM documents

            WHERE registration_year = $1
              AND document_method_id = $2
              AND registration_number = $3
              AND id <> $4

            LIMIT 1
            `,
            [
                registrationYear,
                documentMethodId,
                newNumber,
                id
            ]
        );

        if (duplicateResult.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "เลขทะเบียนนี้ถูกใช้งานแล้วในวิธีลงทะเบียนนี้"
            });
        }

        // ----------------------------------------
        // UPDATE NUMBER
        // ----------------------------------------

        const updateResult = await client.query(
            `
            UPDATE documents

            SET
                registration_number = $1,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $2

            RETURNING *
            `,
            [
                newNumber,
                id
            ]
        );

        // ----------------------------------------
        // AUDIT LOG
        // ----------------------------------------

        await createAuditLog({
            db: client,

            documentId: document.id,

            userId:
                getActorId(req) ||
                (isValidId(changed_by)
                    ? Number(changed_by)
                    : document.recorder_id),

            action: "CHANGE_REGISTRATION_NUMBER",

            fieldName: "registration_number",

            oldValue: String(oldNumber),
            newValue: String(newNumber),

            description:
                `เปลี่ยนเลขทะเบียนจาก ${oldNumber} เป็น ${newNumber}`
        });

        await client.query("COMMIT");
        transactionStarted = false;

        return res.json({
            message: "เปลี่ยนเลขทะเบียนสำเร็จ",
            data: updateResult.rows[0]
        });

    } catch (err) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
            transactionStarted = false;
        }

        console.error(
            "Change Registration Number Error:",
            err
        );

        if (err.code === "23505") {
            return res.status(409).json({
                message:
                    "เลขทะเบียนนี้ถูกใช้งานแล้วในวิธีลงทะเบียนนี้",
                code: err.code
            });
        }

        return res.status(500).json({
            message: "ไม่สามารถเปลี่ยนเลขทะเบียนได้",
            error: err.message,
            code: err.code
        });

    } finally {
        client.release();
    }
};

// ============================================================
// OPEN DOCUMENT FILE
//
// GET /api/documents/:id/file
//
// เงื่อนไข:
// 1. ต้องล็อกอิน
// 2. ต้องเป็นผู้ใช้ของแผนกปลายทาง
// 3. ต้องยืนยันรับเอกสารแล้ว (status = received)
// 4. pending เปิด PDF ไม่ได้
// 5. recalled เปิด PDF ไม่ได้
// 6. เอกสารที่ถูก Soft Delete เปิด PDF ไม่ได้
// ============================================================

export const openDocumentFile = async (req, res) => {
    try {
        const { id } = req.params;

        // ----------------------------------------
        // VALIDATE DOCUMENT ID
        // ----------------------------------------

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        // ----------------------------------------
        // VALIDATE LOGIN
        // ----------------------------------------

        const userId = getActorId(req);

        if (!userId) {
            return res.status(401).json({
                message: "กรุณาเข้าสู่ระบบก่อนเปิดเอกสาร"
            });
        }

        // ----------------------------------------
        // CHECK DEPARTMENT ACCESS
        //
        // ตรวจสอบว่า:
        // - ผู้ใช้เป็นสมาชิกของแผนกปลายทาง
        // - มีรายการส่งเอกสารมายังแผนกนั้น
        // - รายการส่งมีสถานะ received
        //
        // pending และ recalled จะถูกปฏิเสธ
        // ----------------------------------------

        const access = await canOpenDepartmentDocumentPdf({
            documentId: Number(id),
            userId
        });

        if (!access?.allowed) {
            return res.status(access?.status || 403).json({
                message:
                    access?.message ||
                    "คุณไม่มีสิทธิ์เปิดไฟล์เอกสารนี้ หรือยังไม่ได้ยืนยันรับเอกสาร"
            });
        }

        // ----------------------------------------
        // CHECK DOCUMENT AND FILE
        //
        // ไม่อนุญาตให้เปิดเอกสารที่ถูก Soft Delete
        // ----------------------------------------

        const result = await pool.query(
            `
            SELECT
                id,
                file_path,
                title

            FROM documents

            WHERE id = $1
              AND COALESCE(is_deleted, FALSE) = FALSE
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบเอกสาร หรือเอกสารถูกลบแล้ว"
            });
        }

        const filePath = result.rows[0].file_path;

        if (!filePath) {
            return res.status(404).json({
                message: "เอกสารนี้ไม่มีไฟล์แนบ"
            });
        }

        // ----------------------------------------
        // RESOLVE FILE PATH
        // ----------------------------------------

        const absolutePath =
            getStoredFileAbsolutePath(filePath);

        if (
            !absolutePath ||
            !fs.existsSync(absolutePath)
        ) {
            return res.status(404).json({
                message: "ไม่พบไฟล์ในระบบจัดเก็บ"
            });
        }

        // ----------------------------------------
        // SEND PDF TO BROWSER
        // ----------------------------------------

        const fileName = path.basename(absolutePath);

        const encodedFileName =
            encodeURIComponent(fileName);

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            `inline; filename="document.pdf"; filename*=UTF-8''${encodedFileName}`
        );

        res.setHeader(
            "X-Content-Type-Options",
            "nosniff"
        );

        return res.sendFile(absolutePath);

    } catch (err) {
        console.error("Open Document File Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถเปิดไฟล์ได้",
            error: err.message,
            code: err.code
        });
    }
};

// ============================================================
// UPDATE DOCUMENT ACTION
//
// PATCH /api/documents/:id/action
//
// action = การปฏิบัติต่อเอกสาร
// remark = สถานะและรายละเอียดการส่งต่อแผนก
//
// สองฟิลด์นี้มีหน้าที่แตกต่างกัน
// ============================================================

export const updateDocumentAction = async (req, res) => {
    const client = await pool.connect();

    let transactionStarted = false;

    try {
        const { id } = req.params;
        const { action } = req.body;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        if (typeof action !== "string") {
            return res.status(400).json({
                message: "ข้อมูลการปฏิบัติไม่ถูกต้อง"
            });
        }

        await client.query("BEGIN");
        transactionStarted = true;

        // ----------------------------------------
        // GET OLD DOCUMENT
        // ----------------------------------------

        const existingResult = await client.query(
            `
            SELECT
                id,
                action,
                recorder_id,
                is_deleted

            FROM documents

            WHERE id = $1

            FOR UPDATE
            `,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "ไม่พบเอกสาร"
            });
        }

        const oldDocument = existingResult.rows[0];

        if (oldDocument.is_deleted) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "เอกสารนี้ถูกลบแล้ว ไม่สามารถแก้ไขการปฏิบัติได้"
            });
        }

        const newAction = action.trim();

        // ----------------------------------------
        // UPDATE ACTION
        // ----------------------------------------

        const updateResult = await client.query(
            `
            UPDATE documents

            SET
                action = $1,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $2

            RETURNING
                id,
                action,
                updated_at
            `,
            [
                newAction,
                id
            ]
        );

        const updatedDocument = updateResult.rows[0];

        // ----------------------------------------
        // AUDIT LOG
        // ----------------------------------------

        if (
            oldDocument.action !==
            updatedDocument.action
        ) {
            await createAuditLog({
                db: client,

                documentId: id,

                userId:
                    getActorId(req) ||
                    oldDocument.recorder_id,

                action: "UPDATE",

                fieldName: "action",

                oldValue: oldDocument.action,
                newValue: updatedDocument.action,

                description: "แก้ไขข้อมูลการปฏิบัติ"
            });
        }

        await client.query("COMMIT");
        transactionStarted = false;

        return res.json({
            message: "บันทึกการปฏิบัติสำเร็จ",
            data: updatedDocument
        });

    } catch (err) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
            transactionStarted = false;
        }

        console.error(
            "Update Document Action Error:",
            err
        );

        return res.status(500).json({
            message: "ไม่สามารถบันทึกการปฏิบัติได้",
            error: err.message,
            code: err.code
        });

    } finally {
        client.release();
    }
};

// ============================================================
// SOFT DELETE DOCUMENT
//
// DELETE /api/documents/:id
//
// กติกา:
// 1. Admin ลบได้
// 2. ผู้ใช้งานในแผนกต้นทางลบได้
// 3. ถ้ามี pending ให้เปลี่ยนเป็น recalled
// 4. ถ้ามี received จะไม่อนุญาตให้ลบ
// 5. เก็บข้อมูลเอกสารไว้ ไม่ลบจริง
// ============================================================

export const deleteDocument = async (req, res) => {
    const client = await pool.connect();

    let transactionStarted = false;

    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        const actorId = getActorId(req);

        if (!actorId) {
            return res.status(401).json({
                message: "กรุณาเข้าสู่ระบบก่อนลบเอกสาร"
            });
        }

        const deleteReason =
            typeof req.body?.delete_reason === "string"
                ? req.body.delete_reason.trim() || null
                : null;

        await client.query("BEGIN");
        transactionStarted = true;

        // ----------------------------------------
        // GET DOCUMENT AND SOURCE DEPARTMENT
        //
        // หาแผนกต้นทางจาก:
        // 1. document_departments.sent_by_department_id
        // 2. users.department_id ของผู้บันทึก
        // ----------------------------------------

        const documentResult = await client.query(
            `
            SELECT
                d.id,
                d.title,
                d.registration_year,
                d.registration_number,
                d.is_deleted,
                d.recorder_id,

                COALESCE(
                    (
                        SELECT dd.sent_by_department_id

                        FROM document_departments dd

                        WHERE dd.document_id = d.id
                          AND dd.sent_by_department_id IS NOT NULL

                        ORDER BY dd.id

                        LIMIT 1
                    ),
                    recorder.department_id
                ) AS origin_department_id

            FROM documents d

            LEFT JOIN users recorder
                ON recorder.id = d.recorder_id

            WHERE d.id = $1

            FOR UPDATE OF d
            `,
            [id]
        );

        if (documentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "ไม่พบเอกสาร"
            });
        }

        const document = documentResult.rows[0];

        // ----------------------------------------
        // PREVENT DELETE TWICE
        // ----------------------------------------

        if (document.is_deleted) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message: "เอกสารถูกลบไปแล้ว"
            });
        }

        // ----------------------------------------
        // GET CURRENT USER
        // ----------------------------------------

        const actorResult = await client.query(
            `
            SELECT
                id,
                full_name,
                role,
                department_id,
                is_active

            FROM users

            WHERE id = $1
            `,
            [actorId]
        );

        if (
            actorResult.rows.length === 0 ||
            actorResult.rows[0].is_active !== true
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(403).json({
                message:
                    "ไม่พบผู้ใช้งานหรือบัญชีถูกปิดใช้งาน"
            });
        }

        const actor = actorResult.rows[0];

        // ----------------------------------------
        // CHECK DELETE PERMISSION
        //
        // Admin หรือผู้ใช้ในแผนกต้นทางเท่านั้น
        // ----------------------------------------

        const isAdmin =
            String(actor.role).toLowerCase() === "admin";

        const isOriginDepartment =
            actor.department_id != null &&
            document.origin_department_id != null &&
            String(actor.department_id) ===
                String(document.origin_department_id);

        if (!isAdmin && !isOriginDepartment) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(403).json({
                message:
                    "คุณไม่มีสิทธิ์ลบเอกสารนี้ อนุญาตเฉพาะ Admin และผู้ใช้งานในแผนกต้นทาง"
            });
        }

        if (!document.origin_department_id) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "ไม่พบแผนกต้นทางของเอกสาร จึงไม่สามารถลบได้"
            });
        }

        // ----------------------------------------
        // GET AND LOCK DISPATCH RECORDS
        // ----------------------------------------

        const dispatchResult = await client.query(
            `
            SELECT
                id,
                department_id,
                status

            FROM document_departments

            WHERE document_id = $1

            ORDER BY id

            FOR UPDATE
            `,
            [id]
        );

        const dispatches = dispatchResult.rows;

        // ----------------------------------------
        // CHECK RECEIVED DISPATCHES
        //
        // ถ้ามีแผนกปลายทางรับแล้ว
        // ห้ามลบเอกสาร
        // ----------------------------------------

        const receivedDispatches = dispatches.filter(
            (item) => item.status === "received"
        );

        if (receivedDispatches.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "ไม่สามารถลบเอกสารได้ เนื่องจากมีแผนกปลายทางรับเอกสารไปแล้ว",

                received_count: receivedDispatches.length
            });
        }

        // ----------------------------------------
        // RECALL PENDING DISPATCHES
        //
        // pending -> recalled
        // เก็บประวัติรายการส่งเดิมไว้
        // ----------------------------------------

        const pendingDispatches = dispatches.filter(
            (item) => item.status === "pending"
        );

        const recallMessage =
            "ดึงกลับอัตโนมัติเนื่องจากลบเอกสาร";

        for (const item of pendingDispatches) {
            await client.query(
                `
                UPDATE document_departments

                SET
                    status = 'recalled',
                    recalled_at = CURRENT_TIMESTAMP,
                    recalled_by = $1,
                    recall_remark = $2

                WHERE id = $3
                `,
                [
                    actorId,
                    recallMessage,
                    item.id
                ]
            );

            // บันทึกประวัติการดึงกลับ
            await createAuditLog({
                db: client,

                documentId: id,
                userId: actorId,

                action: "RECALL",

                fieldName: "status",

                oldValue: "pending",
                newValue: "recalled",

                description:
                    `ดึงกลับรายการส่งเอกสาร ID ${item.id} อัตโนมัติเนื่องจากลบเอกสาร`
            });
        }

        // ----------------------------------------
        // SOFT DELETE
        // ----------------------------------------

        const updateResult = await client.query(
            `
            UPDATE documents

            SET
                is_deleted = TRUE,
                deleted_at = CURRENT_TIMESTAMP,
                deleted_by = $1,
                delete_reason = $2,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $3

            RETURNING *
            `,
            [
                actorId,
                deleteReason,
                id
            ]
        );

        // ----------------------------------------
        // AUDIT LOG DELETE
        // ----------------------------------------

        await createAuditLog({
            db: client,

            documentId: id,
            userId: actorId,

            action: "DELETE",

            fieldName: "is_deleted",

            oldValue: "false",
            newValue: "true",

            description: deleteReason
                ? `ลบเอกสาร: ${deleteReason}`
                : "ลบเอกสารแบบ Soft Delete"
        });

        // ----------------------------------------
        // COMMIT
        // ----------------------------------------

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(200).json({
            message: "ลบเอกสารเรียบร้อยแล้ว",

            document_id: Number(id),

            is_deleted: true,

            recalled_count: pendingDispatches.length,

            data: updateResult.rows[0]
        });

    } catch (err) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
            transactionStarted = false;
        }

        console.error("Delete Document Error:", err);

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดในการลบเอกสาร",
            error: err.message,
            code: err.code
        });

    } finally {
        client.release();
    }
};
 
