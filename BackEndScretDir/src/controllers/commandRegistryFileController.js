
import pool from "../config/db.js";

import fs from "node:fs/promises";
import path from "node:path";

import {
    commandRegistryUploadDir
} from "../middleware/uploadPdf.js";

// ========================================
// ตรวจสอบ ID
// ========================================

const isValidId = (id) => {
    try {
        return (
            /^[1-9]\d*$/.test(String(id)) &&
            BigInt(id) <= 9223372036854775807n
        );
    } catch {
        return false;
    }
};

// ========================================
// ตรวจสอบตำแหน่งไฟล์
// ========================================

const getSafeFilePath = (filename) => {
    if (
        typeof filename !== "string" ||
        path.basename(filename) !== filename
    ) {
        return null;
    }

    const absolutePath = path.resolve(
        commandRegistryUploadDir,
        filename
    );

    const allowedPrefix =
        commandRegistryUploadDir + path.sep;

    if (!absolutePath.startsWith(allowedPrefix)) {
        return null;
    }

    return absolutePath;
};

// ========================================
// ตรวจสอบเนื้อหา PDF
// ========================================

const isPdfFile = async (filePath) => {
    const handle = await fs.open(filePath, "r");

    try {
        const buffer = Buffer.alloc(5);

        const { bytesRead } = await handle.read(
            buffer,
            0,
            5,
            0
        );

        return (
            bytesRead === 5 &&
            buffer.toString("ascii") === "%PDF-"
        );
    } finally {
        await handle.close();
    }
};

// ========================================
// ลบไฟล์จริง
// ========================================

const removePhysicalFile = async (filePath) => {
    if (!filePath) return;

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Remove Physical File Error:", error);
        }
    }
};

// ========================================
// GET: ดูรายการไฟล์แนบ
// GET /api/command-registry/:id/files
// ========================================

export const getCommandFiles = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสทะเบียนคำสั่งไม่ถูกต้อง"
            });
        }

        const result = await pool.query(
            `
            SELECT
                id,
                entry_id,
                file_name
            FROM command_registry.files
            WHERE entry_id = $1
            ORDER BY id DESC
            `,
            [id]
        );

        // ตรวจสอบว่ามีรายการคำสั่งหรือไม่
        const entryResult = await pool.query(
            `
            SELECT id
            FROM command_registry.entries
            WHERE id = $1
            `,
            [id]
        );

        if (entryResult.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบทะเบียนคำสั่ง"
            });
        }

        res.status(200).json({
            message: "ดึงรายการไฟล์แนบสำเร็จ",
            data: result.rows
        });

    } catch (error) {
        console.error("Get Command Files Error:", error);

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการดึงรายการไฟล์แนบ"
        });
    }
};

// ========================================
// POST: อัปโหลด PDF หนึ่งไฟล์
// POST /api/command-registry/:id/files
// ========================================

export const uploadCommandEntryFiles = async (req, res) => {
    const file = req.file;

    let client;
    let transactionStarted = false;
    let committed = false;

    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสทะเบียนคำสั่งไม่ถูกต้อง"
            });
        }

        if (!file) {
            return res.status(400).json({
                message: "กรุณาเลือกไฟล์ PDF"
            });
        }

        // ตรวจสอบชื่อไฟล์ต้นฉบับ
        const originalName = path
            .basename(file.originalname.replace(/\\/g, "/"))
            .trim();

        if (
            !originalName ||
            [...originalName].length > 255
        ) {
            return res.status(400).json({
                message: "ชื่อไฟล์ไม่ถูกต้องหรือยาวเกินไป"
            });
        }

        // ตรวจสอบ PDF จริง
        const validPdf = await isPdfFile(file.path);

        if (!validPdf) {
            return res.status(400).json({
                message: "เนื้อหาไฟล์ไม่ใช่ PDF ที่ถูกต้อง"
            });
        }

        // เชื่อมต่อฐานข้อมูล
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // ตรวจสอบรายการคำสั่ง
        const entryResult = await client.query(
            `
            SELECT id
            FROM command_registry.entries
            WHERE id = $1
            FOR UPDATE
            `,
            [id]
        );

        if (entryResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "ไม่พบทะเบียนคำสั่งที่ต้องการแนบไฟล์"
            });
        }

        // บันทึกข้อมูลไฟล์ลงฐานข้อมูล
        const result = await client.query(
            `
            INSERT INTO command_registry.files (
                entry_id,
                file_name,
                file_path
            )
            VALUES ($1, $2, $3)
            RETURNING
                id,
                entry_id,
                file_name
            `,
            [
                id,
                originalName,
                file.filename
            ]
        );

        await client.query("COMMIT");

        transactionStarted = false;
        committed = true;

        res.status(201).json({
            message: "อัปโหลดไฟล์แนบสำเร็จ",
            data: result.rows[0]
        });

    } catch (error) {
        if (transactionStarted && client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Upload Command File Error:", error);

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการอัปโหลดไฟล์"
        });

    } finally {
        client?.release();

        // หากบันทึกฐานข้อมูลไม่สำเร็จ ให้ลบไฟล์ที่อัปโหลดไว้
        if (!committed && file) {
            await removePhysicalFile(file.path);
        }
    }
};

// ========================================
// GET: ดาวน์โหลดไฟล์
// GET /api/command-registry/files/:fileId/download
// ========================================

export const downloadCommandFile = async (req, res) => {
    try {
        const { fileId } = req.params;

        if (!isValidId(fileId)) {
            return res.status(400).json({
                message: "รหัสไฟล์ไม่ถูกต้อง"
            });
        }

        const result = await pool.query(
            `
            SELECT
                id,
                file_name,
                file_path
            FROM command_registry.files
            WHERE id = $1
            `,
            [fileId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบไฟล์แนบ"
            });
        }

        const file = result.rows[0];

        const absolutePath = getSafeFilePath(file.file_path);

        if (!absolutePath) {
            return res.status(400).json({
                message: "ตำแหน่งไฟล์ไม่ถูกต้อง"
            });
        }

        try {
            await fs.access(absolutePath);
        } catch {
            return res.status(404).json({
                message: "ไม่พบไฟล์จริงในเซิร์ฟเวอร์"
            });
        }

        res.download(
            absolutePath,
            file.file_name,
            (error) => {
                if (error) {
                    console.error("Download File Error:", error);

                    if (!res.headersSent) {
                        res.status(500).json({
                            message: "ไม่สามารถดาวน์โหลดไฟล์ได้"
                        });
                    }
                }
            }
        );

    } catch (error) {
        console.error("Download Command File Error:", error);

        if (!res.headersSent) {
            res.status(500).json({
                message: "เกิดข้อผิดพลาดในการดาวน์โหลดไฟล์"
            });
        }
    }
};

// ========================================
// DELETE: ลบไฟล์แนบ
// DELETE /api/command-registry/files/:fileId
// ========================================

export const deleteCommandFile = async (req, res) => {
    try {
        const { fileId } = req.params;

        if (!isValidId(fileId)) {
            return res.status(400).json({
                message: "รหัสไฟล์ไม่ถูกต้อง"
            });
        }

        const result = await pool.query(
            `
            DELETE FROM command_registry.files
            WHERE id = $1
            RETURNING
                id,
                file_name,
                file_path
            `,
            [fileId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบไฟล์ที่ต้องการลบ"
            });
        }

        const file = result.rows[0];

        const absolutePath = getSafeFilePath(file.file_path);

        let warning = null;

        if (absolutePath) {
            try {
                await fs.unlink(absolutePath);
            } catch (error) {
                if (error.code !== "ENOENT") {
                    console.error("Delete Physical File Error:", error);
                    warning = "ลบข้อมูลในฐานข้อมูลแล้ว แต่ลบไฟล์จริงไม่สำเร็จ";
                }
            }
        } else {
            warning = "ลบข้อมูลในฐานข้อมูลแล้ว แต่ตำแหน่งไฟล์ไม่ถูกต้อง";
        }

        res.status(200).json({
            message: "ลบไฟล์แนบสำเร็จ",
            deleted_id: file.id,
            ...(warning ? { warning } : {})
        });

    } catch (error) {
        console.error("Delete Command File Error:", error);

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการลบไฟล์แนบ"
        });
    }
};
