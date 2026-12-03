import pool from "../config/db.js";


// GET /api/document-types
export const getDocumentTypes = async (req, res) => {

    try {

        const result = await pool.query(`
            SELECT *
            FROM document_types
            WHERE is_active = TRUE
            ORDER BY id
        `);

        res.json(result.rows);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// GET /api/document-types/:id
export const getDocumentTypeById = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            SELECT *
            FROM document_types
            WHERE id = $1
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบประเภทเอกสาร"
            });

        }

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// POST /api/document-types
export const createDocumentType = async (req, res) => {

    try {

        const { type_name } = req.body;

        if (!type_name) {

            return res.status(400).json({
                message: "กรุณาระบุชื่อประเภทเอกสาร"
            });

        }

        const result = await pool.query(`
            INSERT INTO document_types
            (type_name)
            VALUES ($1)
            RETURNING *
        `, [type_name]);

        res.status(201).json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// PUT /api/document-types/:id
export const updateDocumentType = async (req, res) => {

    try {

        const { id } = req.params;
        const { type_name } = req.body;

        const result = await pool.query(`
            UPDATE document_types
            SET type_name = $1
            WHERE id = $2
            RETURNING *
        `, [
            type_name,
            id
        ]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบประเภทเอกสาร"
            });

        }

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// DELETE /api/document-types/:id
export const deleteDocumentType = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            UPDATE document_types
            SET is_active = FALSE
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบประเภทเอกสาร"
            });

        }

        res.json({
            message: "ปิดการใช้งานประเภทเอกสารสำเร็จ",
            documentType: result.rows[0]
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// PATCH /api/document-types/:id/restore
export const restoreDocumentType = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            UPDATE document_types
            SET is_active = TRUE
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบประเภทเอกสาร"
            });

        }

        res.json({
            message: "เปิดใช้งานประเภทเอกสารสำเร็จ",
            documentType: result.rows[0]
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};