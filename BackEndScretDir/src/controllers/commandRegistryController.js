
import pool from "../config/db.js";

import fs from "node:fs/promises";
import path from "node:path";

import {
    commandRegistryUploadDir
} from "../middleware/uploadPdf.js";


// ========================================
// HELPER: ตรวจสอบ ID
// ========================================

const isValidId = (id) => {
    try {
        if (
            typeof id !== "string" &&
            typeof id !== "number"
        ) {
            return false;
        }

        const value = String(id);

        if (!/^[1-9]\d*$/.test(value)) {
            return false;
        }

        return BigInt(value) <= 9223372036854775807n;

    } catch {
        return false;
    }
};


// ========================================
// HELPER: ตรวจสอบวันที่ YYYY-MM-DD
// ========================================

const isValidDate = (date) => {
    if (typeof date !== "string") {
        return false;
    }

    const match = date.match(
        /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (
        year < 1 ||
        month < 1 ||
        month > 12
    ) {
        return false;
    }

    const isLeapYear =
        year % 400 === 0 ||
        (year % 4 === 0 && year % 100 !== 0);

    const daysInMonth = [
        31,
        isLeapYear ? 29 : 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31
    ];

    return (
        day >= 1 &&
        day <= daysInMonth[month - 1]
    );
};


// ========================================
// HELPER: ตรวจสอบข้อมูลทะเบียนคำสั่ง
// ========================================

const validateEntryFields = ({
    signed_date,
    order_number,
    details,
    remark
} = {}) => {

    // ตรวจสอบประเภทข้อมูล
    if (
        typeof signed_date !== "string" ||
        typeof order_number !== "string" ||
        typeof details !== "string" ||
        typeof remark !== "string"
    ) {
        return {
            valid: false,
            message: "กรุณากรอกข้อมูลให้ครบทุกช่อง"
        };
    }

    // ตัดช่องว่างหัวท้าย
    const cleanOrderNumber = order_number.trim();
    const cleanDetails = details.trim();
    const cleanRemark = remark.trim();

    // ตรวจสอบช่องว่าง
    if (
        !cleanOrderNumber ||
        !cleanDetails ||
        !cleanRemark
    ) {
        return {
            valid: false,
            message: "ห้ามเว้นว่างเลขคำสั่ง รายละเอียด และหมายเหตุ"
        };
    }

    // ตรวจสอบความยาวเลขคำสั่ง
    if ([...cleanOrderNumber].length > 100) {
        return {
            valid: false,
            message: "เลขคำสั่งต้องมีความยาวไม่เกิน 100 ตัวอักษร"
        };
    }

    // ตรวจสอบวันที่
    if (!isValidDate(signed_date)) {
        return {
            valid: false,
            message: "วันที่ลงนามไม่ถูกต้อง กรุณาใช้รูปแบบ YYYY-MM-DD"
        };
    }

    return {
        valid: true,

        data: {
            signed_date,
            order_number: cleanOrderNumber,
            details: cleanDetails,
            remark: cleanRemark
        }
    };
};


// ========================================
// HELPER: ตรวจสอบตำแหน่งไฟล์
// ป้องกัน Path Traversal
// ========================================

const getSafeFilePath = (filename) => {
    if (
        typeof filename !== "string" ||
        !filename ||
        filename.includes("/") ||
        filename.includes("\\") ||
        path.basename(filename) !== filename
    ) {
        return null;
    }

    const uploadDirectory = path.resolve(
        commandRegistryUploadDir
    );

    const absolutePath = path.resolve(
        uploadDirectory,
        filename
    );

    if (
        path.dirname(absolutePath) !== uploadDirectory
    ) {
        return null;
    }

    return absolutePath;
};


// ========================================
// GET: ดึงรายการทะเบียนคำสั่ง
// GET /api/command-registry
// ========================================

export const getCommandEntries = async (req, res) => {
    try {

        // ========================================
        // SEARCH
        // ========================================

        const search =
            typeof req.query.search === "string"
                ? req.query.search.trim()
                : "";

        // ========================================
        // PAGINATION
        // ========================================

        const requestedPage = Number.parseInt(
            req.query.page,
            10
        );

        const requestedLimit = Number.parseInt(
            req.query.limit,
            10
        );

        const page =
            Number.isSafeInteger(requestedPage) &&
            requestedPage > 0
                ? requestedPage
                : 1;

        const limit =
            Number.isSafeInteger(requestedLimit) &&
            requestedLimit > 0
                ? Math.min(requestedLimit, 100)
                : 20;

        const offset = (page - 1) * limit;

        // ========================================
        // เงื่อนไขค้นหา
        // ========================================

        let whereSQL = "";
        const queryParams = [];

        if (search !== "") {
            whereSQL = `
                WHERE
                    order_number ILIKE $1
                    OR details ILIKE $1
                    OR remark ILIKE $1
            `;

            queryParams.push(`%${search}%`);
        }

        // ========================================
        // COUNT TOTAL
        // ========================================

        const countResult = await pool.query(
            `
            SELECT COUNT(*)::int AS total
            FROM command_registry.entries
            ${whereSQL}
            `,
            queryParams
        );

        const total = countResult.rows[0].total;

        // ========================================
        // GET DATA
        // ========================================

        const dataParams = [...queryParams];

        const limitPosition = dataParams.length + 1;
        const offsetPosition = dataParams.length + 2;

        dataParams.push(limit, offset);

        const result = await pool.query(
            `
            SELECT
                id,
                record_date::text AS record_date,
                signed_date::text AS signed_date,
                order_number,
                details,
                remark  
            FROM command_registry.entries
            ${whereSQL}
            ORDER BY id DESC
            LIMIT $${limitPosition}
            OFFSET $${offsetPosition}
            `,
            dataParams
        );

        // ========================================
        // RESPONSE
        // ========================================

        res.status(200).json({
            message: "ดึงรายการทะเบียนคำสั่งสำเร็จ",

            data: result.rows,

            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        console.error(
            "Get Command Entries Error:",
            error
        );

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการดึงรายการทะเบียนคำสั่ง"
        });
    }
};


// ========================================
// GET: ดึงรายละเอียดทะเบียนคำสั่งตาม ID
// GET /api/command-registry/:id
// ========================================

export const getCommandEntryById = async (req, res) => {
    try {

        const { id } = req.params;

        // ตรวจสอบ ID
        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสทะเบียนคำสั่งไม่ถูกต้อง"
            });
        }

        // ========================================
        // GET DETAIL
        // ========================================

        const result = await pool.query(
            `
            SELECT
                id,
                record_date::text AS record_date,
                signed_date::text AS signed_date,
                order_number,
                details,
                remark
            FROM command_registry.entries
            WHERE id = $1
            LIMIT 1
            `,
            [id]
        );

        // ไม่พบข้อมูล
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบทะเบียนคำสั่ง"
            });
        }

        res.status(200).json({
            message: "ดึงรายละเอียดทะเบียนคำสั่งสำเร็จ",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(
            "Get Command Entry By ID Error:",
            error
        );

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการดึงรายละเอียดทะเบียนคำสั่ง"
        });
    }
};


// ========================================
// POST: เพิ่มทะเบียนคำสั่ง
// POST /api/command-registry
// ========================================

export const createCommandEntry = async (req, res) => {
    try {

        // ========================================
        // VALIDATE
        // ========================================

        const validation = validateEntryFields(
            req.body || {}
        );

        if (!validation.valid) {
            return res.status(400).json({
                message: validation.message
            });
        }

        const {
            signed_date,
            order_number,
            details,
            remark
        } = validation.data;

        // ========================================
        // INSERT
        //
        // id สร้างอัตโนมัติ
        // record_date ใช้ DEFAULT CURRENT_DATE
        // order_number ผู้ใช้กรอกเอง
        // ========================================

        const result = await pool.query(
            `
            INSERT INTO command_registry.entries (
                signed_date,
                order_number,
                details,
                remark
            )
            VALUES ($1::date, $2, $3, $4)
            RETURNING
                id,
                record_date::text AS record_date,
                signed_date::text AS signed_date,
                order_number,
                details,
                remark
            `,
            [
                signed_date,
                order_number,
                details,
                remark
            ]
        );

        // ========================================
        // RESPONSE
        // ========================================

        res.status(201).json({
            message: "เพิ่มทะเบียนคำสั่งสำเร็จ",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(
            "Create Command Entry Error:",
            error
        );

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการเพิ่มทะเบียนคำสั่ง"
        });
    }
};


// ========================================
// PUT: แก้ไขทะเบียนคำสั่ง
// PUT /api/command-registry/:id
// ========================================

export const updateCommandEntry = async (req, res) => {
    try {

        const { id } = req.params;

        // ========================================
        // VALIDATE ID
        // ========================================

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "รหัสทะเบียนคำสั่งไม่ถูกต้อง"
            });
        }

        // ========================================
        // VALIDATE DATA
        // ========================================

        const validation = validateEntryFields(
            req.body || {}
        );

        if (!validation.valid) {
            return res.status(400).json({
                message: validation.message
            });
        }

        const {
            signed_date,
            order_number,
            details,
            remark
        } = validation.data;

        // ========================================
        // UPDATE
        //
        // id ไม่เปลี่ยน
        // record_date ไม่เปลี่ยน
        // ========================================

        const result = await pool.query(
            `
            UPDATE command_registry.entries
            SET
                signed_date = $1::date,
                order_number = $2,
                details = $3,
                remark = $4
            WHERE id = $5
            RETURNING
                id,
                record_date::text AS record_date,
                signed_date::text AS signed_date,
                order_number,
                details,
                remark
            `,
            [
                signed_date,
                order_number,
                details,
                remark,
                id
            ]
        );

        // ========================================
        // CHECK NOT FOUND
        // ========================================

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "ไม่พบทะเบียนคำสั่งที่ต้องการแก้ไข"
            });
        }

        res.status(200).json({
            message: "แก้ไขทะเบียนคำสั่งสำเร็จ",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(
            "Update Command Entry Error:",
            error
        );

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการแก้ไขทะเบียนคำสั่ง"
        });
    }
};


// ========================================
// DELETE: ลบทะเบียนคำสั่งและไฟล์แนบจริง
// DELETE /api/command-registry/:id
// ========================================

export const deleteCommandEntry = async (req, res) => {

    const { id } = req.params;

    // ========================================
    // VALIDATE ID
    // ========================================

    if (!isValidId(id)) {
        return res.status(400).json({
            message: "รหัสทะเบียนคำสั่งไม่ถูกต้อง"
        });
    }

    let client;
    let transactionStarted = false;

    try {

        client = await pool.connect();

        // ========================================
        // BEGIN TRANSACTION
        // ========================================

        await client.query("BEGIN");
        transactionStarted = true;

        // ========================================
        // LOCK ENTRY
        // ========================================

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
                message: "ไม่พบทะเบียนคำสั่งที่ต้องการลบ"
            });
        }

        // ========================================
        // GET ATTACHED FILES
        // ========================================

        const filesResult = await client.query(
            `
            SELECT file_path
            FROM command_registry.files
            WHERE entry_id = $1
            `,
            [id]
        );

        const filenames = filesResult.rows.map(
            (row) => row.file_path
        );

        // ========================================
        // DELETE ENTRY
        //
        // ตาราง files จะถูกลบตาม ON DELETE CASCADE
        // ========================================

        await client.query(
            `
            DELETE FROM command_registry.entries
            WHERE id = $1
            `,
            [id]
        );

        // ========================================
        // COMMIT
        // ========================================

        await client.query("COMMIT");
        transactionStarted = false;

        // ========================================
        // DELETE PHYSICAL FILES
        // ลบไฟล์จริงหลังฐานข้อมูล Commit สำเร็จ
        // ========================================

        const cleanupWarnings = [];

        for (const filename of filenames) {

            const absolutePath = getSafeFilePath(filename);

            if (!absolutePath) {
                cleanupWarnings.push(filename);
                continue;
            }

            try {
                await fs.unlink(absolutePath);

            } catch (error) {
                if (error.code !== "ENOENT") {
                    console.error(
                        "Delete Physical File Error:",
                        error
                    );

                    cleanupWarnings.push(filename);
                }
            }
        }

        // ========================================
        // RESPONSE
        // ========================================

        res.status(200).json({
            message: "ลบทะเบียนคำสั่งสำเร็จ",

            deleted_id: id,

            ...(cleanupWarnings.length > 0
                ? {
                    warning:
                        "ลบข้อมูลในฐานข้อมูลแล้ว แต่มีไฟล์บางรายการที่ลบจากโฟลเดอร์ไม่สำเร็จ"
                }
                : {})
        });

    } catch (error) {

        // ========================================
        // ROLLBACK
        // ========================================

        if (transactionStarted && client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "Delete Command Entry Error:",
            error
        );

        res.status(500).json({
            message: "เกิดข้อผิดพลาดในการลบทะเบียนคำสั่ง"
        });

    } finally {

        client?.release();

    }
};
