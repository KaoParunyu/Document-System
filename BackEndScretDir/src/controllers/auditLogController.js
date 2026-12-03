
import pool from "../config/db.js";

// ============================================================
// GET /api/audit-logs
// ดึงประวัติทั้งหมดสำหรับหน้า D1 (Admin)
// รองรับแบ่งหน้า ?page=1&limit=25
// ============================================================
export const getAllAuditLogs = async (req, res) => {
    try {
        const rawPage = Number.parseInt(String(req.query.page ?? "1"), 10);
        const rawLimit = Number.parseInt(String(req.query.limit ?? "25"), 10);

        const page =
            Number.isSafeInteger(rawPage) && rawPage > 0
                ? rawPage
                : 1;

        const limit =
            Number.isSafeInteger(rawLimit) && rawLimit > 0
                ? Math.min(rawLimit, 100)
                : 25;

        const offset = (page - 1) * limit;

        if (!Number.isSafeInteger(offset)) {
            return res.status(400).json({
                message: "หมายเลขหน้าไม่ถูกต้อง"
            });
        }

        const countResult = await pool.query(`
            SELECT COUNT(*) AS total
            FROM audit_logs
        `);

        const result = await pool.query(
            `
            SELECT
                al.id,
                al.document_id,
                al.user_id,
                u.full_name AS full_name,
                u.username AS username,
                al.action,
                al.field_name,
                al.old_value,
                al.new_value,
                al.description,
                al.created_at
            FROM audit_logs al
            LEFT JOIN users u ON u.id = al.user_id
            ORDER BY al.created_at DESC, al.id DESC
            LIMIT $1 OFFSET $2
            `,
            [limit, offset]
        );

        const total = Number(countResult.rows[0]?.total ?? 0);
        const totalPages = Math.ceil(total / limit);

        return res.json({
            data: result.rows,
            pagination: {
                page,
                limit,
                total,
                totalPages
            }
        });
    } catch (err) {
        console.error("Get All Audit Logs Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถดึงประวัติการใช้งานทั้งหมดได้"
        });
    }
};


// ============================================================
// DELETE /api/audit-logs
// ล้างประวัติ Audit Logs ทั้งหมด (Admin เท่านั้น)
// รวมถึงประวัติการล้างครั้งก่อน
// ไม่สร้าง Audit Log ใหม่
// ============================================================
export const deleteAllAuditLogs = async (req, res) => {
    try {
        const result = await pool.query(`
            DELETE FROM audit_logs
        `);

        return res.json({
            message: "ล้างประวัติ Audit Logs ทั้งหมดสำเร็จ",
            deletedCount: result.rowCount
        });
    } catch (err) {
        console.error("Delete All Audit Logs Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถล้างประวัติ Audit Logs ได้"
        });
    }
};


// ============================================================
// GET /api/audit-logs/document/:documentId
// ดูประวัติของเอกสารรายฉบับ (API เดิม)
// ============================================================
export const getAuditLogsByDocument = async (req, res) => {
    try {
        const { documentId } = req.params;

        if (!/^\d+$/.test(documentId) || BigInt(documentId) < 1n) {
            return res.status(400).json({
                message: "รหัสเอกสารไม่ถูกต้อง"
            });
        }

        const result = await pool.query(
            `
            SELECT
                al.id,
                al.document_id,
                al.user_id,
                u.full_name AS user_name,
                al.action,
                al.field_name,
                al.old_value,
                al.new_value,
                al.description,
                al.created_at
            FROM audit_logs al
            LEFT JOIN users u ON u.id = al.user_id
            WHERE al.document_id = $1
            ORDER BY al.created_at DESC, al.id DESC
            `,
            [documentId]
        );

        return res.json({
            data: result.rows
        });
    } catch (err) {
        console.error("Get Audit Logs Error:", err);

        return res.status(500).json({
            message: "ไม่สามารถดึงประวัติเอกสารได้"
        });
    }
};
