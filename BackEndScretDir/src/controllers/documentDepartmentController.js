import pool from "../config/db.js";
import { createAuditLog } from "../services/auditLogService.js";

// ============================================================
// CONSTANTS
// ============================================================

// D2: กองแผนและโครงการ
// 3 = ส่งเอกสารแผนก ลับ
// 7 = ส่งเอกสารแผนก ลับมาก
const DEPARTMENT_SEND_METHOD_IDS = [3, 7];

const VALID_STATUSES = [
    "pending",
    "received",
    "recalled"
];

// ============================================================
// HELPERS
// ============================================================

const isAdmin = (user) =>
    String(user?.role || "").toLowerCase() === "admin";

const getUserDepartmentId = (user) => {
    const departmentId = Number(user?.department_id);

    return Number.isSafeInteger(departmentId) &&
        departmentId > 0
        ? departmentId
        : null;
};

const sendError = (res, status, message) => {
    return res.status(status).json({ message });
};

const isValidDate = (value) => {
    return (
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value)
    );
};

// ตรวจสอบผู้ใช้จากฐานข้อมูลทุกครั้ง
const getActiveRequestUser = async (db, userId) => {
    if (!userId) return null;

    const result = await db.query(
        `
        SELECT
            id,
            username,
            full_name,
            department_id,
            role
        FROM users
        WHERE id = $1
          AND is_active = TRUE
        LIMIT 1
        `,
        [userId]
    );

    return result.rows[0] || null;
};

// ============================================================
// GET /api/document-departments
// ดูรายการส่งต่อเอกสาร
// Admin เห็นทั้งหมด
// User เห็นเฉพาะรายการที่เกี่ยวข้องกับแผนกตัวเอง
// ============================================================

export const getDocumentDepartments = async (req, res) => {
    try {
        const currentUser = await getActiveRequestUser(
            pool,
            req.user?.id
        );

        if (!currentUser) {
            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        const values = [];
        let whereCondition = "";

        if (!isAdmin(currentUser)) {
            const departmentId =
                getUserDepartmentId(currentUser);

            if (!departmentId) {
                return sendError(
                    res,
                    403,
                    "บัญชีนี้ไม่ได้สังกัดแผนก"
                );
            }

            values.push(departmentId);

            whereCondition = `
                WHERE (
                    dd.department_id = $1
                    OR dd.sent_by_department_id = $1
                )
            `;
        }

        const result = await pool.query(
            `
            SELECT
                dd.id,
                dd.document_id,

                d.registration_year,
                d.registration_number,
                d.title,
                d.book_number,
                d.document_method_id,
                d.file_path,
                d.is_deleted,

                dd.department_id,
                target_department.department_code,
                target_department.department_name,

                dd.sent_by_department_id,
                source_department.department_code
                    AS sender_department_code,
                source_department.department_name
                    AS sender_department_name,

                sender_organization.organization_name
                    AS sender_name,

                dd.sent_at,
                dd.received_at,
                dd.received_by,

                received_user.full_name
                    AS received_by_name,

                dd.status,
                dd.remark,

                dd.recalled_at,
                dd.recalled_by,

                recalled_user.full_name
                    AS recalled_by_name,

                dd.recall_remark

            FROM document_departments dd

            INNER JOIN documents d
                ON d.id = dd.document_id

            INNER JOIN departments target_department
                ON target_department.id = dd.department_id

            LEFT JOIN departments source_department
                ON source_department.id =
                   dd.sent_by_department_id

            LEFT JOIN organizations sender_organization
                ON sender_organization.id = d.sender_id

            LEFT JOIN users received_user
                ON received_user.id = dd.received_by

            LEFT JOIN users recalled_user
                ON recalled_user.id = dd.recalled_by

            ${whereCondition}

            ORDER BY dd.id DESC
            `,
            values
        );

        return res.json(result.rows);

    } catch (error) {
        console.error(
            "Get Document Departments Error:",
            error
        );

        return res.status(500).json({
            message: "ไม่สามารถโหลดรายการส่งต่อเอกสารได้",
            error: error.message,
            code: error.code
        });
    }
};

// ============================================================
// GET /api/document-departments/document/:documentId
// ดูประวัติการส่งต่อของเอกสาร
// ============================================================

export const getDepartmentsByDocument = async (req, res) => {
    try {
        const { documentId } = req.params;

        if (!/^\d+$/.test(String(documentId))) {
            return sendError(
                res,
                400,
                "รหัสเอกสารไม่ถูกต้อง"
            );
        }

        const currentUser = await getActiveRequestUser(
            pool,
            req.user?.id
        );

        if (!currentUser) {
            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        if (!isAdmin(currentUser)) {
            const departmentId =
                getUserDepartmentId(currentUser);

            if (!departmentId) {
                return sendError(
                    res,
                    403,
                    "บัญชีนี้ไม่ได้สังกัดแผนก"
                );
            }

const accessResult = await pool.query(
    `
    SELECT EXISTS (
        SELECT 1
        FROM documents d

        LEFT JOIN users recorder
            ON recorder.id = d.recorder_id

        WHERE d.id = $1
          AND (
              recorder.department_id = $2

              OR EXISTS (
                  SELECT 1
                  FROM document_departments dd
                  WHERE dd.document_id = d.id
                    AND (
                        dd.department_id = $2
                        OR dd.sent_by_department_id = $2
                    )
              )
          )
    ) AS allowed
    `,
    [
        documentId,
        departmentId
    ]
);

            if (!accessResult.rows[0]?.allowed) {
                return sendError(
                    res,
                    403,
                    "คุณไม่มีสิทธิ์ดูประวัติการส่งต่อเอกสารนี้"
                );
            }
        }

        const result = await pool.query(
            `
            SELECT
                dd.id,
                dd.document_id,

                dd.department_id,
                target_department.department_code,
                target_department.department_name,

                dd.sent_by_department_id,
                source_department.department_code
                    AS sender_department_code,
                source_department.department_name
                    AS sender_department_name,

                dd.sent_at,
                dd.received_at,
                dd.received_by,

                received_user.full_name
                    AS received_by_name,

                dd.status,
                dd.remark,

                dd.recalled_at,
                dd.recalled_by,

                recalled_user.full_name
                    AS recalled_by_name,

                dd.recall_remark

            FROM document_departments dd

            INNER JOIN departments target_department
                ON target_department.id = dd.department_id

            LEFT JOIN departments source_department
                ON source_department.id =
                   dd.sent_by_department_id

            LEFT JOIN users received_user
                ON received_user.id = dd.received_by

            LEFT JOIN users recalled_user
                ON recalled_user.id = dd.recalled_by

            WHERE dd.document_id = $1

            ORDER BY dd.id ASC
            `,
            [documentId]
        );

        return res.json(result.rows);

    } catch (error) {
        console.error(
            "Get Departments By Document Error:",
            error
        );

        return res.status(500).json({
            message: "ไม่สามารถโหลดประวัติการส่งต่อได้",
            error: error.message,
            code: error.code
        });
    }
};

// ============================================================
// POST /api/document-departments
// ส่งเอกสารไปยังแผนกปลายทาง
// ============================================================

export const sendDocumentToDepartment = async (req, res) => {
    const userId = req.user?.id;

    const {
        document_id,
        department_id,
        remark
    } = req.body || {};

    const documentId = Number(document_id);
    const targetDepartmentId = Number(department_id);

    if (!userId) {
        return sendError(
            res,
            401,
            "กรุณาเข้าสู่ระบบใหม่อีกครั้ง"
        );
    }

    if (
        !Number.isSafeInteger(documentId) ||
        documentId < 1 ||
        !Number.isSafeInteger(targetDepartmentId) ||
        targetDepartmentId < 1
    ) {
        return sendError(
            res,
            400,
            "กรุณาระบุ document_id และ department_id ให้ถูกต้อง"
        );
    }

    if (
        remark != null &&
        (
            typeof remark !== "string" ||
            remark.length > 1000
        )
    ) {
        return sendError(
            res,
            400,
            "รายละเอียดการส่งต้องไม่เกิน 1,000 ตัวอักษร"
        );
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const currentUser = await getActiveRequestUser(
            client,
            userId
        );

        if (!currentUser) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        const senderDepartmentId =
            getUserDepartmentId(currentUser);

        if (!senderDepartmentId) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                403,
                "บัญชีนี้ไม่ได้สังกัดแผนก"
            );
        }

        if (senderDepartmentId === targetDepartmentId) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                400,
                "ไม่สามารถส่งเอกสารไปยังแผนกเดียวกันได้"
            );
        }

        // ตรวจสอบเอกสาร
        const documentResult = await client.query(
            `
            SELECT
                id,
                registration_number,
                title,
                is_deleted
            FROM documents
            WHERE id = $1
            FOR UPDATE
            `,
            [documentId]
        );

        if (documentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                404,
                "ไม่พบเอกสาร"
            );
        }

        const document = documentResult.rows[0];

        if (document.is_deleted === true) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                "เอกสารถูกลบแล้ว ไม่สามารถส่งต่อได้"
            );
        }

        // ตรวจสอบแผนกปลายทาง
        const departmentResult = await client.query(
            `
            SELECT
                id,
                department_name
            FROM departments
            WHERE id = $1
              AND is_active = TRUE
            `,
            [targetDepartmentId]
        );

        if (departmentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                404,
                "ไม่พบแผนกหรือแผนกถูกปิดใช้งาน"
            );
        }

        // ป้องกันการส่งซ้ำ
        const duplicateResult = await client.query(
            `
            SELECT id
            FROM document_departments
            WHERE document_id = $1
              AND department_id = $2
              AND status <> 'recalled'
            LIMIT 1
            `,
            [
                documentId,
                targetDepartmentId
            ]
        );

        if (duplicateResult.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                "เอกสารถูกส่งให้แผนกนี้แล้ว"
            );
        }

        // บันทึกเอกสารส่งต่อ พร้อมบันทึกแผนกต้นทาง
        const sendResult = await client.query(
            `
            INSERT INTO document_departments (
                document_id,
                department_id,
                sent_by_department_id,
                sent_at,
                status,
                remark
            )
            VALUES (
                $1,
                $2,
                $3,
                CURRENT_TIMESTAMP,
                'pending',
                $4
            )
            RETURNING *
            `,
            [
                documentId,
                targetDepartmentId,
                senderDepartmentId,
                remark?.trim() || null
            ]
        );

        const sentRecord = sendResult.rows[0];
        const department = departmentResult.rows[0];

        await createAuditLog({
            db: client,
            documentId,
            userId,
            action: "SEND",

            newValue: JSON.stringify({
                department_id: department.id,
                department_name: department.department_name,
                sent_by_department_id: senderDepartmentId,
                status: sentRecord.status
            }),

            description:
                `ส่งเอกสารเลขทะเบียน ${document.registration_number} ไปยัง${department.department_name}`
        });

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            message: "ส่งเอกสารสำเร็จ",
            data: sentRecord
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "Send Document Error:",
            error
        );

        return res.status(500).json({
            message: "ไม่สามารถส่งเอกสารได้",
            error: error.message,
            code: error.code
        });

    } finally {
        client?.release();
    }
};

// ============================================================
// PATCH /api/document-departments/:id/receive
// ยืนยันรับเอกสาร
// ============================================================

export const receiveDocument = async (req, res) => {
    const dispatchId = Number(req.params.id);
    const receivedBy = req.user?.id;

    if (
        !Number.isSafeInteger(dispatchId) ||
        dispatchId < 1
    ) {
        return sendError(
            res,
            400,
            "รหัสรายการส่งเอกสารไม่ถูกต้อง"
        );
    }

    if (!receivedBy) {
        return sendError(
            res,
            401,
            "กรุณาเข้าสู่ระบบใหม่อีกครั้ง"
        );
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // ล็อกแถว ป้องกันการกดรับซ้ำ
        const recordResult = await client.query(
            `
            SELECT
                dd.*,
                d.registration_number,
                d.title,
                d.document_method_id,
                target_department.department_name

            FROM document_departments dd

            INNER JOIN documents d
                ON d.id = dd.document_id

            INNER JOIN departments target_department
                ON target_department.id = dd.department_id

            WHERE dd.id = $1

            FOR UPDATE OF dd
            `,
            [dispatchId]
        );

        if (recordResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                404,
                "ไม่พบรายการส่งเอกสาร"
            );
        }

        const record = recordResult.rows[0];

        if (record.status !== "pending") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                record.status === "received"
                    ? "เอกสารรายการนี้ถูกรับแล้ว"
                    : "เอกสารถูกดึงกลับแล้ว ไม่สามารถรับได้"
            );
        }

        const receiver = await getActiveRequestUser(
            client,
            receivedBy
        );

        if (!receiver) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        if (
            String(receiver.department_id) !==
            String(record.department_id)
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                403,
                "คุณไม่มีสิทธิ์รับเอกสารของแผนกนี้"
            );
        }

        // บันทึกผู้รับและเวลารับ
        const updateResult = await client.query(
            `
            UPDATE document_departments
            SET
                received_at = CURRENT_TIMESTAMP,
                received_by = $1,
                status = 'received'
            WHERE id = $2
              AND status = 'pending'
            RETURNING *
            `,
            [
                receivedBy,
                dispatchId
            ]
        );

        if (updateResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                "สถานะเอกสารเปลี่ยนแปลงแล้ว กรุณารีเฟรชรายการ"
            );
        }

        const updatedRecord = updateResult.rows[0];

        await createAuditLog({
            db: client,
            documentId: record.document_id,
            userId: receivedBy,
            action: "RECEIVE",

            oldValue: JSON.stringify({
                status: record.status
            }),

            newValue: JSON.stringify({
                status: updatedRecord.status,
                department_id: record.department_id,
                department_name: record.department_name,
                received_by: receivedBy,
                received_by_name: receiver.full_name
            }),

            description:
                `${record.department_name} รับเอกสารเลขทะเบียน ${record.registration_number}`
        });

        await client.query("COMMIT");
        transactionStarted = false;

        return res.json({
            message: "รับเอกสารสำเร็จ",
            data: updatedRecord
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "Receive Document Error:",
            error
        );

        return res.status(500).json({
            message: "ไม่สามารถรับเอกสารได้",
            error: error.message,
            code: error.code
        });

    } finally {
        client?.release();
    }
};

// ============================================================
// GET /api/document-departments/inbox
//
// กล่องรับเอกสารของแผนกที่ Login อยู่
//
// D2 รวม:
// 3 = ส่งแผนก ลับ
// 7 = ส่งแผนก ลับมาก
//
// ============================================================

// ============================================================
// GET /api/document-departments/inbox
//
// กล่องรับเอกสารของแผนกที่ Login อยู่
//
// แสดงเอกสารทุกประเภท ทั้ง 8 วิธี
// document_method_id = 1, 2, 3, 4, 5, 6, 7, 8
//
// เงื่อนไข:
// 1. แสดงเฉพาะเอกสารที่ส่งมายังแผนกของผู้ใช้
// 2. ใช้ document_departments.department_id เป็นตัวกรอง
// 3. แสดงทุกสถานะ pending, received, recalled
// 4. ไม่กรองประเภทเอกสารที่ Backend
// 5. ไม่กรองสถานะที่ Backend
// 6. ไม่แบ่งหน้า Backend เพื่อให้ Frontend ได้ข้อมูลครบ
// 7. Frontend เป็นผู้ค้นหา กรอง และแบ่งหน้าเอง
// ============================================================

export const getDocumentsForDepartment = async (req, res) => {
    try {
        // ====================================================
        // 1. ตรวจสอบผู้ใช้ที่เข้าสู่ระบบ
        // ====================================================

        const currentUser = await getActiveRequestUser(
            pool,
            req.user?.id
        );

        if (!currentUser) {
            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        // ====================================================
        // 2. ตรวจสอบแผนกของผู้ใช้
        // ====================================================

        const departmentId = getUserDepartmentId(currentUser);

        if (!departmentId) {
            return sendError(
                res,
                403,
                "บัญชีนี้ไม่ได้สังกัดแผนก"
            );
        }

        // ====================================================
        // 3. ดึงเอกสารทุกฉบับที่ส่งมายังแผนกนี้
        //
        // สำคัญ:
        // ไม่มีเงื่อนไข document_method_id
        // ไม่มีเงื่อนไข status
        // ไม่มีเงื่อนไข search
        // ไม่มีเงื่อนไข urgency
        // ไม่มีเงื่อนไขวันที่
        // ไม่มี LIMIT หรือ OFFSET
        //
        // จึงได้เอกสารทุกประเภทและทุกสถานะ
        // ====================================================

        const result = await pool.query(
            `
            SELECT
                -- ==========================================
                -- ข้อมูลรายการส่งเอกสาร
                -- ==========================================

                dd.id,
                dd.id AS document_department_id,

                dd.document_id,
                dd.department_id,

                target_department.department_name,
                target_department.department_code,

                -- ==========================================
                -- แผนกต้นทาง
                -- ==========================================

                dd.sent_by_department_id,

                COALESCE(
                    source_department.department_name,
                    'ไม่ทราบแผนกต้นทาง'
                ) AS sender_department_name,

                source_department.department_code
                    AS sender_department_code,

                -- ==========================================
                -- ข้อมูลการส่ง
                -- ==========================================

                dd.sent_at,
                dd.received_at,
                dd.received_by,

                received_user.full_name
                    AS received_by_name,

                dd.status,
                dd.remark,

                -- ==========================================
                -- ข้อมูลการดึงเอกสารกลับ
                -- ==========================================

                dd.recalled_at,
                dd.recalled_by,

                recalled_user.full_name
                    AS recalled_by_name,

                dd.recall_remark,

                -- ==========================================
                -- ข้อมูลผู้ส่ง
                -- ==========================================

                sender_organization.organization_name
                    AS sender_name,

                receiver_organization.organization_name
                    AS receiver_name,

                -- ==========================================
                -- ข้อมูลเอกสาร
                -- ==========================================

                d.file_path,
                d.document_method_id,
                d.is_deleted,

                -- ==========================================
                -- รวมข้อมูลเอกสารไว้ใน object document
                -- เพื่อให้ Frontend ใช้ข้อมูลได้สะดวก
                -- ==========================================

                jsonb_build_object(
                    'id',
                    d.id,

                    'registration_year',
                    d.registration_year,

                    'registration_number',
                    d.registration_number,

                    'document_date',
                    d.document_date,

                    'received_date',
                    d.received_date,

                    'book_number',
                    d.book_number,

                    'title',
                    d.title,

                    'urgency',
                    d.urgency,

                    'action',
                    d.action,

                    'document_method_id',
                    d.document_method_id,

                    'document_method_name',
                    document_method.method_name,

                    'sender_name',
                    sender_organization.organization_name,

                    'receiver_name',
                    receiver_organization.organization_name,

                    'file_path',
                    d.file_path,

                    'is_deleted',
                    COALESCE(d.is_deleted, FALSE)
                ) AS document

            FROM document_departments dd

            -- เอกสารหลัก
            INNER JOIN documents d
                ON d.id = dd.document_id

            -- แผนกปลายทาง
            INNER JOIN departments target_department
                ON target_department.id = dd.department_id

            -- ผู้บันทึกเอกสาร
            LEFT JOIN users recorder
                ON recorder.id = d.recorder_id

            -- แผนกต้นทาง
            LEFT JOIN departments source_department
                ON source_department.id =
                   COALESCE(
                       dd.sent_by_department_id,
                       recorder.department_id
                   )

            -- หน่วยงานผู้ส่ง
            LEFT JOIN organizations sender_organization
                ON sender_organization.id = d.sender_id

            -- หน่วยงานผู้รับ
            LEFT JOIN organizations receiver_organization
                ON receiver_organization.id = d.receiver_id

            -- ประเภทวิธีรับ/ส่งเอกสาร
            LEFT JOIN document_methods document_method
                ON document_method.id = d.document_method_id

            -- ผู้รับเอกสาร
            LEFT JOIN users received_user
                ON received_user.id = dd.received_by

            -- ผู้ดึงเอกสารกลับ
            LEFT JOIN users recalled_user
                ON recalled_user.id = dd.recalled_by

            -- ==========================================
            -- เงื่อนไขสำคัญที่สุด
            --
            -- แสดงเฉพาะรายการที่ส่งมายังแผนกของผู้ใช้
            --
            -- ไม่จำกัด document_method_id
            -- ไม่จำกัด status
            -- ==========================================

            WHERE dd.department_id = $1

            ORDER BY
                dd.sent_at DESC NULLS LAST,
                dd.id DESC
            `,
            [departmentId]
        );

        // ====================================================
        // 4. สรุปจำนวนเอกสารตามสถานะ
        //
        // นับจากข้อมูลทั้งหมดที่ดึงมา
        // ไม่จำกัดประเภทเอกสาร
        // ====================================================

        const summary = {
            pending: 0,
            received: 0,
            recalled: 0,
            total: result.rows.length
        };

        for (const row of result.rows) {
            if (row.status === "pending") {
                summary.pending++;
            } else if (row.status === "received") {
                summary.received++;
            } else if (row.status === "recalled") {
                summary.recalled++;
            }
        }

        // ====================================================
        // 5. ส่งข้อมูลกลับ Frontend
        //
        // ส่งข้อมูลทั้งหมดในครั้งเดียว
        // Frontend สามารถค้นหาและแบ่งหน้าเองได้
        // ====================================================

        return res.json({
            data: result.rows,

            pagination: {
                page: 1,
                limit: result.rows.length || 1,
                total: result.rows.length,
                totalPages: 1
            },

            summary
        });

    } catch (error) {
        console.error(
            "Get Documents For Department Error:",
            error
        );

        return res.status(500).json({
            message: "ไม่สามารถดึงกล่องรับเอกสารของแผนกได้",
            error: error.message,
            code: error.code
        });
    }
};
// ============================================================
// PATCH /api/document-departments/:id/recall
// ดึงเอกสารกลับได้เฉพาะแผนกต้นทาง
// ============================================================

export const recallDocument = async (req, res) => {
    const dispatchId = Number(req.params.id);
    const userId = req.user?.id;

    const recallRemark = String(
        req.body?.recall_remark || ""
    ).trim();

    if (
        !Number.isSafeInteger(dispatchId) ||
        dispatchId < 1
    ) {
        return sendError(
            res,
            400,
            "รหัสรายการส่งเอกสารไม่ถูกต้อง"
        );
    }

    if (!userId) {
        return sendError(
            res,
            401,
            "กรุณาเข้าสู่ระบบใหม่อีกครั้ง"
        );
    }

    if (!recallRemark) {
        return sendError(
            res,
            400,
            "กรุณาระบุเหตุผลในการดึงเอกสารกลับ"
        );
    }

    if (recallRemark.length > 500) {
        return sendError(
            res,
            400,
            "เหตุผลต้องไม่เกิน 500 ตัวอักษร"
        );
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const currentUser = await getActiveRequestUser(
            client,
            userId
        );

        if (!currentUser) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                401,
                "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
            );
        }

        const userDepartmentId =
            getUserDepartmentId(currentUser);

        if (!userDepartmentId) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                403,
                "บัญชีนี้ไม่ได้สังกัดแผนก"
            );
        }

        const result = await client.query(
            `
            SELECT
                dd.id,
                dd.document_id,
                dd.department_id,
                dd.sent_by_department_id,
                dd.status,

                d.registration_number,
                d.title,

                target_department.department_name

            FROM document_departments dd

            INNER JOIN documents d
                ON d.id = dd.document_id

            INNER JOIN departments target_department
                ON target_department.id = dd.department_id

            WHERE dd.id = $1

            FOR UPDATE OF dd
            `,
            [dispatchId]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                404,
                "ไม่พบรายการส่งเอกสาร"
            );
        }

        const record = result.rows[0];

        if (
            String(record.sent_by_department_id) !==
            String(userDepartmentId)
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                403,
                "เฉพาะแผนกต้นทางเท่านั้นที่ดึงเอกสารกลับได้"
            );
        }

        if (record.status !== "pending") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                record.status === "received"
                    ? "แผนกปลายทางรับเอกสารแล้ว ไม่สามารถดึงกลับได้"
                    : "เอกสารถูกดึงกลับไปแล้ว"
            );
        }

        const updateResult = await client.query(
            `
            UPDATE document_departments
            SET
                status = 'recalled',
                recalled_at = CURRENT_TIMESTAMP,
                recalled_by = $1,
                recall_remark = $2
            WHERE id = $3
              AND status = 'pending'
            RETURNING *
            `,
            [
                userId,
                recallRemark,
                dispatchId
            ]
        );

        if (updateResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                409,
                "สถานะเอกสารเปลี่ยนแปลงแล้ว กรุณารีเฟรชรายการ"
            );
        }

        await createAuditLog({
            db: client,
            documentId: record.document_id,
            userId,
            action: "RECALL",

            oldValue: JSON.stringify({
                status: "pending",
                department_id: record.department_id
            }),

            newValue: JSON.stringify({
                status: "recalled",
                recall_remark: recallRemark
            }),

            description:
                `ดึงเอกสารเลขทะเบียน ${record.registration_number} กลับจาก${record.department_name}: ${recallRemark}`
        });

        await client.query("COMMIT");
        transactionStarted = false;

        return res.json({
            message: "ดึงเอกสารกลับสำเร็จ",
            data: updateResult.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "Recall Document Error:",
            error
        );

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดในการดึงเอกสารกลับ",
            error: error.message,
            code: error.code
        });

    } finally {
        client?.release();
    }
};

// ============================================================
// PDF ACCESS CHECK
//
// ใช้ใน documentController.js ก่อนส่งไฟล์ PDF
//
// - เจ้าของเอกสาร/แผนกต้นทางเปิดได้
// - แผนกปลายทางเปิดได้เมื่อ status = received
// - pending และ recalled เปิดไม่ได้
// - Admin เปิดได้
// ============================================================

export const canOpenDepartmentDocumentPdf = async ({
    documentId,
    userId,
    db = pool
}) => {
    const currentUser = await getActiveRequestUser(
        db,
        userId
    );

    if (!currentUser) {
        return {
            allowed: false,
            status: 401,
            message: "ไม่พบผู้ใช้หรือบัญชีถูกปิดใช้งาน"
        };
    }

    // Admin เปิดได้ตามสิทธิ์ผู้ดูแลระบบ
    if (isAdmin(currentUser)) {
        return {
            allowed: true,
            user: currentUser
        };
    }

    const departmentId =
        getUserDepartmentId(currentUser);

    if (!departmentId) {
        return {
            allowed: false,
            status: 403,
            message: "บัญชีนี้ไม่ได้สังกัดแผนก"
        };
    }

    const documentResult = await db.query(
        `
        SELECT
            d.id,
            d.document_method_id,
            d.recorder_id,
            recorder.department_id AS recorder_department_id

        FROM documents d

        LEFT JOIN users recorder
            ON recorder.id = d.recorder_id

        WHERE d.id = $1
        `,
        [documentId]
    );

    if (documentResult.rows.length === 0) {
        return {
            allowed: false,
            status: 404,
            message: "ไม่พบเอกสาร"
        };
    }

    const document = documentResult.rows[0];

    // แผนกเจ้าของเอกสารสามารถเปิดไฟล์ของตนเองได้
    if (
        String(document.recorder_department_id) ===
        String(departmentId)
    ) {
        return {
            allowed: true,
            user: currentUser
        };
    }

    // ตรวจสอบรายการส่งล่าสุดของแผนกนี้
    const dispatchResult = await db.query(
        `
        SELECT
            dd.id,
            dd.department_id,
            dd.sent_by_department_id,
            dd.status

        FROM document_departments dd

        WHERE dd.document_id = $1
          AND (
              dd.department_id = $2
              OR dd.sent_by_department_id = $2
          )

        ORDER BY
            CASE
                WHEN dd.department_id = $2 THEN 0
                ELSE 1
            END,
            dd.id DESC

        LIMIT 1
        `,
        [
            documentId,
            departmentId
        ]
    );

    if (dispatchResult.rows.length === 0) {
        return {
            allowed: false,
            status: 403,
            message: "แผนกของคุณไม่มีสิทธิ์เปิดไฟล์เอกสารนี้"
        };
    }

    const dispatch = dispatchResult.rows[0];

    // ถ้าเป็นแผนกต้นทาง อนุญาตให้เปิดไฟล์
    if (
        String(dispatch.sent_by_department_id) ===
        String(departmentId)
    ) {
        return {
            allowed: true,
            user: currentUser
        };
    }

    // ถ้าเป็นปลายทาง ต้องรับเอกสารก่อน
    if (dispatch.status !== "received") {
        return {
            allowed: false,
            status: 403,
            message:
                dispatch.status === "pending"
                    ? "กรุณายืนยันรับเอกสารก่อนจึงจะเปิด PDF ได้"
                    : "เอกสารถูกดึงกลับแล้ว ไม่สามารถเปิด PDF ได้"
        };
    }

    return {
        allowed: true,
        user: currentUser,
        dispatch
    };
};