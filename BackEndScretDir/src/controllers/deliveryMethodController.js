import pool from "../config/db.js";


// GET /api/delivery-methods
export const getDeliveryMethods = async (req, res) => {

    try {

        const result = await pool.query(`
            SELECT *
            FROM document_methods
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


// GET /api/delivery-methods/:id
export const getDeliveryMethodById = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            SELECT *
            FROM document_methods
            WHERE id = $1
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบวิธีการนำส่ง"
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


// POST /api/delivery-methods
export const createDeliveryMethod = async (req, res) => {

    try {

        const { method_name } = req.body;

        if (!method_name) {

            return res.status(400).json({
                message: "กรุณาระบุวิธีการนำส่ง"
            });

        }

        const result = await pool.query(`
            INSERT INTO document_methods
            (method_name)
            VALUES ($1)
            RETURNING *
        `, [method_name]);

        res.status(201).json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// PUT /api/delivery-methods/:id
export const updateDeliveryMethod = async (req, res) => {

    try {

        const { id } = req.params;

        const { method_name } = req.body;

        if (!method_name) {

            return res.status(400).json({
                message: "กรุณาระบุวิธีการนำส่ง"
            });

        }

        const result = await pool.query(`
            UPDATE document_methods
            SET method_name = $1
            WHERE id = $2
            RETURNING *
        `, [
            method_name,
            id
        ]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบวิธีการนำส่ง"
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


// DELETE /api/delivery-methods/:id
// Soft Delete
export const deleteDeliveryMethod = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            UPDATE document_methods
            SET is_active = FALSE
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบวิธีการนำส่ง"
            });

        }

        res.json({
            message: "ปิดการใช้งานวิธีการนำส่งสำเร็จ",
            deliveryMethod: result.rows[0]
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// PATCH /api/delivery-methods/:id/restore
export const restoreDeliveryMethod = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            UPDATE document_methods
            SET is_active = TRUE
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบวิธีการนำส่ง"
            });

        }

        res.json({
            message: "เปิดใช้งานวิธีการนำส่งสำเร็จ",
            deliveryMethod: result.rows[0]
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};