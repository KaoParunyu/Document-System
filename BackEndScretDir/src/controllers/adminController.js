import pool from "../config/db.js";
import fs from "node:fs/promises";
import path from "node:path";

const CREATOR_ANSWER = "ภรัณยู น้อยฤทธิ์";

const getActorId = (req) => {
    const rawId =
        req.user?.id ??
        req.user?.userId ??
        req.user?.user_id;

    const id = Number(rawId);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
};

const getUploadDirectory = () =>
    path.resolve(process.cwd(), "uploads", "documents");

// ลบได้เฉพาะไฟล์ที่มี path อยู่ใน uploads/documents เท่านั้น
// ไม่แตะต้องไฟล์ในโฟลเดอร์อื่น และไม่ใช้ path จาก request ของผู้ใช้
const getSafeDocumentFilePath = (storedPath) => {
    if (typeof storedPath !== "string" || !storedPath.trim()) {
        return { status: "empty", absolutePath: null };
    }

    const normalized = storedPath.trim().replace(/\\/g, "/");
    const marker = "/uploads/documents/";
    const relativeMarker = "uploads/documents/";

    let fileName = null;

    const markerIndex = normalized.lastIndexOf(marker);

    if (markerIndex >= 0) {
        fileName = normalized.slice(markerIndex + marker.length);
    } else if (normalized.startsWith(relativeMarker)) {
        fileName = normalized.slice(relativeMarker.length);
    } else {
        return { status: "outside_upload_directory", absolutePath: null };
    }

    // ไม่รับ path ย่อยหรือ traversal; ชื่อไฟล์ต้องเป็นชื่อไฟล์เดียว
    if (
        !fileName ||
        fileName === "." ||
        fileName === ".." ||
        fileName.includes("/") ||
        fileName.includes("\\")
    ) {
        return { status: "invalid_path", absolutePath: null };
    }

    const uploadDirectory = getUploadDirectory();
    const absolutePath = path.resolve(uploadDirectory, fileName);

    if (path.dirname(absolutePath) !== uploadDirectory) {
        return { status: "invalid_path", absolutePath: null };
    }

    return { status: "safe", absolutePath };
};

const removeDocumentFiles = async (storedPaths) => {
    const uniquePaths = [...new Set(
        storedPaths.filter((value) => typeof value === "string" && value.trim())
    )];

    let deleted = 0;
    let missing = 0;
    let skipped = 0;
    let failed = 0;

    for (const storedPath of uniquePaths) {
        const safePath = getSafeDocumentFilePath(storedPath);

        if (safePath.status === "empty") {
            continue;
        }

        if (safePath.status !== "safe") {
            skipped += 1;
            console.error(
                "Skip unsafe or unsupported document file path during reset:",
                storedPath
            );
            continue;
        }

        try {
            await fs.unlink(safePath.absolutePath);
            deleted += 1;
        } catch (error) {
            if (error.code === "ENOENT") {
                // ไม่มีไฟล์อยู่แล้ว ถือว่าสถานะปลายทางไม่มีไฟล์ค้างอยู่
                missing += 1;
            } else {
                failed += 1;
                console.error(
                    "Delete document PDF during reset failed:",
                    safePath.absolutePath,
                    error
                );
            }
        }
    }

    return {
        referenced: uniquePaths.length,
        deleted,
        missing,
        skipped,
        failed
    };
};

// ============================================================
// POST /api/admin/reset-documents
// รีเซ็ตเฉพาะระบบเอกสาร ไม่กระทบ users, departments หรือ command_registry
// ============================================================
export const resetDocuments = async (req, res) => {
    const actorId = getActorId(req);
    const answer = String(req.body?.answer ?? "").trim();
    const reason = String(req.body?.reason ?? "").trim();

    if (!actorId) {
        return res.status(401).json({
            success: false,
            message: "กรุณาเข้าสู่ระบบก่อนรีเซ็ตระบบ"
        });
    }

    if (!reason) {
        return res.status(400).json({
            success: false,
            message: "กรุณาระบุเหตุผลในการรีเซ็ต"
        });
    }

    if (reason.length > 1000) {
        return res.status(400).json({
            success: false,
            message: "เหตุผลในการรีเซ็ตต้องไม่เกิน 1,000 ตัวอักษร"
        });
    }

    if (answer !== CREATOR_ANSWER) {
        return res.status(403).json({
            success: false,
            message: "คำตอบยืนยันตัวตนไม่ถูกต้อง ไม่ได้ดำเนินการรีเซ็ต"
        });
    }

    let client;
    let transactionStarted = false;
    let documents = [];
    let dispatchCount = 0;
    let committed = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // ตรวจสอบสถานะและสิทธิ์จากฐานข้อมูล ไม่เชื่อ role จาก Frontend
        const actorResult = await client.query(
            `
            SELECT id, full_name, role, is_active
            FROM users
            WHERE id = $1
            LIMIT 1
            FOR SHARE
            `,
            [actorId]
        );

        const actor = actorResult.rows[0];

        if (!actor || actor.is_active !== true) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(403).json({
                success: false,
                message: "ไม่พบผู้ใช้งานหรือบัญชีถูกปิดใช้งาน"
            });
        }

        if (String(actor.role ?? "").trim().toLowerCase() !== "admin") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(403).json({
                success: false,
                message: "เฉพาะ Admin เท่านั้นที่สามารถรีเซ็ตระบบได้"
            });
        }

        // ป้องกันการเพิ่ม/แก้ไขเอกสารพร้อมกับการรีเซ็ต
        await client.query(
            "LOCK TABLE documents IN SHARE ROW EXCLUSIVE MODE"
        );

        // เก็บ path ของ PDF และจำนวนเอกสารทั้งหมด รวมถึง Soft Delete
        const documentResult = await client.query(
            `
            SELECT id, file_path
            FROM documents
            ORDER BY id
            FOR UPDATE
            `
        );

        documents = documentResult.rows;

        // นับจำนวนรายการส่งก่อนลบ เพราะ FK จะลบรายการเหล่านี้แบบ CASCADE
        const dispatchResult = await client.query(
            `
            SELECT COUNT(*)::int AS total
            FROM document_departments
            WHERE document_id IN (
                SELECT id FROM documents
            )
            `
        );

        dispatchCount = Number(dispatchResult.rows[0]?.total ?? 0);

        // ลบเอกสารจริงทุกแถว รวมถึงแถวที่เคย Soft Delete
        // document_departments จะถูกลบตาม FK ON DELETE CASCADE
        const deleteResult = await client.query(
            "DELETE FROM documents RETURNING id"
        );

        const deletedDocumentCount = deleteResult.rowCount;

        // เก็บหลักฐานการรีเซ็ตไว้ใน audit_logs โดย document_id เป็น NULL
        // ประวัติเอกสารเก่าจะยังคงอยู่ และ FK ON DELETE SET NULL จะทำงานอัตโนมัติ
        await client.query(
            `
            INSERT INTO audit_logs (
                document_id,
                user_id,
                action,
                field_name,
                old_value,
                new_value,
                description,
                created_at
            )
            VALUES (
                NULL,
                $1,
                'RESET_DOCUMENTS',
                'system_reset',
                $2,
                $3,
                $4,
                CURRENT_TIMESTAMP
            )
            `,
            [
                actorId,
                JSON.stringify({
                    documents: deletedDocumentCount,
                    dispatches: dispatchCount
                }),
                JSON.stringify({
                    documents: 0,
                    dispatches: 0
                }),
                `รีเซ็ตระบบเอกสารโดย ${actor.full_name || `user_id ${actorId}`} เหตุผล: ${reason}`
            ]
        );

        await client.query("COMMIT");
        transactionStarted = false;
        committed = true;

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Reset Documents Rollback Error:", rollbackError);
            }
        }

        console.error("Reset Documents Database Error:", error);

        return res.status(500).json({
            success: false,
            database_reset: false,
            message: "รีเซ็ตฐานข้อมูลไม่สำเร็จ ไม่มีการลบไฟล์ PDF",
            error: error.message,
            code: error.code
        });

    } finally {
        if (client) {
            client.release();
        }
    }

    if (!committed) {
        return res.status(500).json({
            success: false,
            database_reset: false,
            message: "ไม่สามารถยืนยันการรีเซ็ตฐานข้อมูลได้"
        });
    }

    // ลบ PDF หลังจาก transaction สำเร็จแล้ว
    const fileResult = await removeDocumentFiles(
        documents.map((document) => document.file_path)
    );

    const filesComplete =
        fileResult.skipped === 0 &&
        fileResult.failed === 0;

    const responseBody = {
        success: filesComplete,
        database_reset: true,
        message: filesComplete
            ? "รีเซ็ตระบบเอกสารสำเร็จ"
            : "ลบข้อมูลในฐานข้อมูลแล้ว แต่ยังลบไฟล์ PDF ไม่ครบ กรุณาตรวจสอบไฟล์ที่ข้ามหรือลบไม่สำเร็จ",
        result: {
            deleted_documents: documents.length,
            deleted_dispatches: dispatchCount,
            deleted_files: fileResult.deleted,
            missing_files: fileResult.missing,
            skipped_files: fileResult.skipped,
            failed_files: fileResult.failed,
            remaining_documents: 0
        }
    };

    if (!filesComplete) {
        return res.status(500).json(responseBody);
    }

    return res.status(200).json(responseBody);
};
