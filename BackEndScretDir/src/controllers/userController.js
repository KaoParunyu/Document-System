import pool from "../config/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";


// GET /api/users
export const getUsers = async (req, res) => {

    try {

        const result = await pool.query(`
            SELECT
                u.id,
                u.username,
                u.full_name,
                u.department_id,
                d.department_name,
                u.role,
                u.is_active,
                u.created_at
            FROM users u
            LEFT JOIN departments d
                ON u.department_id = d.id
            ORDER BY u.id
        `);

        res.json(result.rows);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// GET /api/users/:id
export const getUserById = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(`
            SELECT
                u.id,
                u.username,
                u.full_name,
                u.department_id,
                d.department_name,
                u.role,
                u.is_active,
                u.created_at
            FROM users u
            LEFT JOIN departments d
                ON u.department_id = d.id
            WHERE u.id = $1
        `, [id]);

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบผู้ใช้งาน"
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


// POST /api/users
export const createUser = async (req, res) => {

    try {

        const {
            username,
            password,
            full_name,
            department_id,
            role
        } = req.body;


        if (!username || !password || !full_name) {

            return res.status(400).json({
                message: "กรุณากรอก username, password และชื่อผู้ใช้"
            });

        }


        // เข้ารหัส password
        const password_hash = await bcrypt.hash(password, 10);


        const result = await pool.query(`
            INSERT INTO users
            (
                username,
                password_hash,
                full_name,
                department_id,
                role
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING
                id,
                username,
                full_name,
                department_id,
                role,
                is_active,
                created_at
        `, [
            username,
            password_hash,
            full_name,
            department_id || null,
            role || "user"
        ]);


        res.status(201).json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


// PUT /api/users/:id
export const updateUser = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            username,
            full_name,
            department_id,
            role
        } = req.body;


        if (!username || !full_name) {

            return res.status(400).json({
                message: "กรุณาระบุ username และชื่อผู้ใช้"
            });

        }


        const result = await pool.query(`
            UPDATE users
            SET
                username = $1,
                full_name = $2,
                department_id = $3,
                role = $4
            WHERE id = $5
            RETURNING
                id,
                username,
                full_name,
                department_id,
                role,
                is_active,
                created_at
        `, [
            username,
            full_name,
            department_id || null,
            role || "user",
            id
        ]);


        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบผู้ใช้งาน"
            });

        }


        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        // username ซ้ำ
        if (err.code === "23505") {

            return res.status(409).json({
                message: "Username นี้มีผู้ใช้งานแล้ว"
            });

        }

        res.status(500).json({
            message: err.message
        });

    }

};

// DELETE /api/users/:id
export const deleteUser = async (req, res) => {

    try {

        const { id } = req.params;


        const result = await pool.query(`
            UPDATE users
            SET is_active = FALSE
            WHERE id = $1
            RETURNING
                id,
                username,
                full_name,
                department_id,
                role,
                is_active
        `, [id]);


        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบผู้ใช้งาน"
            });

        }


        res.json({
            message: "ปิดการใช้งานผู้ใช้สำเร็จ",
            user: result.rows[0]
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message: err.message
        });

    }

};


export const loginUser = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username?.trim() || !password) {
            return res.status(400).json({
                message: "กรุณากรอก Username และ Password"
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured");

            return res.status(500).json({
                message: "ระบบยังไม่ได้ตั้งค่า JWT"
            });
        }

        const result = await pool.query(
            `
            SELECT
                id,
                username,
                password_hash,
                full_name,
                department_id,
                role,
                is_active
            FROM users
            WHERE username = $1
            LIMIT 1
            `,
            [username.trim()]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Username หรือ Password ไม่ถูกต้อง"
            });
        }

        const user = result.rows[0];

        if (!user.is_active) {
            return res.status(403).json({
                message: "บัญชีนี้ถูกระงับการใช้งาน"
            });
        }

        if (!user.password_hash) {
            return res.status(401).json({
                message: "บัญชีนี้ยังไม่มีรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ"
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Username หรือ Password ไม่ถูกต้อง"
            });
        }

        // สร้าง JWT โดยใช้ ID ผู้ใช้เป็น Subject
        const token = jwt.sign(
            {
                sub: String(user.id)
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        return res.json({
            message: "เข้าสู่ระบบสำเร็จ",
            token,
            user: {
                id: user.id,
                username: user.username,
                full_name: user.full_name,
                department_id: user.department_id,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ"
        });
    }
};
