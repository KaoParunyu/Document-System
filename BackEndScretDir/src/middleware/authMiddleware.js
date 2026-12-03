import jwt from "jsonwebtoken";
import pool from "../config/db.js";

export const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "กรุณาเข้าสู่ระบบก่อนใช้งาน"
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                message: "ไม่พบ Token"
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured");

            return res.status(500).json({
                message: "ระบบยังไม่ได้ตั้งค่า JWT"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // อ่านข้อมูลผู้ใช้จริงจากฐานข้อมูล
        const result = await pool.query(
            `
            SELECT
                id,
                username,
                full_name,
                department_id,
                role,
                is_active
            FROM users
            WHERE id = $1
            LIMIT 1
            `,
            [decoded.sub]
        );

        if (result.rows.length === 0 || !result.rows[0].is_active) {
            return res.status(401).json({
                message: "ไม่พบผู้ใช้หรือบัญชีถูกระงับ กรุณาเข้าสู่ระบบใหม่"
            });
        }

        const user = result.rows[0];

        req.user = {
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            department_id: user.department_id,
            role: user.role
        };

        next();

    } catch (error) {
        if (
            error.name === "TokenExpiredError" ||
            error.name === "JsonWebTokenError"
        ) {
            return res.status(401).json({
                message: "Token ไม่ถูกต้องหรือหมดอายุ กรุณาเข้าสู่ระบบใหม่"
            });
        }

        console.error("Auth Middleware Error:", error);

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์"
        });
    }
};