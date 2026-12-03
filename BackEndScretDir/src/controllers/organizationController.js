import { randomBytes } from "node:crypto";
import pool from "../config/db.js";

// ============================================================
// HELPERS
// ============================================================

/**
 * ตรวจสอบ ID จาก URL ให้เป็นเลขจำนวนเต็มบวก
 */
const getValidId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/**
 * สร้างรหัสหน่วยงานอัตโนมัติ กรณีผู้ใช้ไม่ได้ส่ง organization_code มา
 * รูปแบบตัวอย่าง: ORG-A1B2C3D4E5F6
 */
const generateOrganizationCode = () =>
  `ORG-${randomBytes(6).toString("hex").toUpperCase()}`;

/**
 * จัดการ Unique violation จาก PostgreSQL
 */
const isUniqueViolation = (error) => error?.code === "23505";

/**
 * ตรวจสอบว่ามีชื่อหน่วยงานที่เปิดใช้งานอยู่แล้วหรือไม่
 * เปรียบเทียบโดยไม่สนใจตัวพิมพ์เล็ก/ใหญ่ และช่องว่างหัวท้าย
 */
const findActiveOrganizationByName = async (
  organizationName,
  excludeId = null
) => {
  const values = [organizationName];
  let excludeCondition = "";

  if (excludeId !== null) {
    values.push(excludeId);
    excludeCondition = "AND id <> $2";
  }

  const result = await pool.query(
    `
      SELECT id, organization_code, organization_name
      FROM organizations
      WHERE is_active = TRUE
        AND LOWER(BTRIM(organization_name)) = LOWER($1)
        ${excludeCondition}
      LIMIT 1
    `,
    values
  );

  return result.rows[0] ?? null;
};

// ============================================================
// GET /api/organizations
// ดึงเฉพาะหน่วยงานที่ยังเปิดใช้งาน
// ============================================================
export const getOrganizations = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM organizations
      WHERE is_active = TRUE
      ORDER BY id ASC
    `);

    // ส่งเป็น Array ตรง ๆ เพื่อให้เข้ากับ Frontend เดิม
    return res.json(result.rows);
  } catch (error) {
    console.error("getOrganizations error:", error);

    return res.status(500).json({
      message: "ไม่สามารถดึงข้อมูลหน่วยงานได้",
    });
  }
};

// ============================================================
// GET /api/organizations/:id
// ============================================================
export const getOrganizationById = async (req, res) => {
  try {
    const id = getValidId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "รหัสหน่วยงานไม่ถูกต้อง",
      });
    }

    const result = await pool.query(
      `
        SELECT *
        FROM organizations
        WHERE id = $1
        LIMIT 1
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบหน่วยงาน",
      });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error("getOrganizationById error:", error);

    return res.status(500).json({
      message: "ไม่สามารถดึงข้อมูลหน่วยงานได้",
    });
  }
};

// ============================================================
// POST /api/organizations
// เพิ่มหน่วยงานใหม่
//
// รองรับทั้ง 2 รูปแบบ:
// 1) { organization_name: "กอง..." }
//    ระบบจะสร้าง organization_code ให้อัตโนมัติ
//
// 2) {
//      organization_code: "กห 0511.1",
//      organization_name: "กอง..."
//    }
// ============================================================
export const createOrganization = async (req, res) => {
  try {
    const body = req.body ?? {};

    const organizationName =
      typeof body.organization_name === "string"
        ? body.organization_name.trim()
        : "";

    const suppliedCode =
      typeof body.organization_code === "string"
        ? body.organization_code.trim()
        : "";

    if (!organizationName) {
      return res.status(400).json({
        message: "กรุณากรอกชื่อหน่วยงาน",
      });
    }

    if (organizationName.length > 200) {
      return res.status(400).json({
        message: "ชื่อหน่วยงานต้องมีความยาวไม่เกิน 200 ตัวอักษร",
      });
    }

    if (suppliedCode.length > 50) {
      return res.status(400).json({
        message: "รหัสหน่วยงานต้องมีความยาวไม่เกิน 50 ตัวอักษร",
      });
    }

    // ป้องกันการเพิ่มชื่อหน่วยงานซ้ำในรายการที่เปิดใช้งาน
    const duplicatedName = await findActiveOrganizationByName(
      organizationName
    );

    if (duplicatedName) {
      return res.status(409).json({
        message: "มีชื่อหน่วยงานนี้อยู่ในระบบแล้ว",
        organization: duplicatedName,
      });
    }

    // ถ้า Frontend ไม่ส่งรหัสมา จะสร้างรหัสให้อัตโนมัติ
    const organizationCode =
      suppliedCode || generateOrganizationCode();

    const result = await pool.query(
      `
        INSERT INTO organizations (
          organization_code,
          organization_name,
          is_active
        )
        VALUES ($1, $2, TRUE)
        RETURNING *
      `,
      [organizationCode, organizationName]
    );

    // ส่ง Object หน่วยงานกลับโดยตรง เพื่อให้ Frontend อ่าน result.id ได้
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("createOrganization error:", error);

    if (isUniqueViolation(error)) {
      return res.status(409).json({
        message: "รหัสหน่วยงานนี้มีอยู่ในระบบแล้ว กรุณาตรวจสอบอีกครั้ง",
      });
    }

    return res.status(500).json({
      message: "เพิ่มหน่วยงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
    });
  }
};

// ============================================================
// PUT /api/organizations/:id
// แก้ไขรหัสและชื่อหน่วยงาน
// ============================================================
export const updateOrganization = async (req, res) => {
  try {
    const id = getValidId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "รหัสหน่วยงานไม่ถูกต้อง",
      });
    }

    const body = req.body ?? {};

    const organizationCode =
      typeof body.organization_code === "string"
        ? body.organization_code.trim()
        : "";

    const organizationName =
      typeof body.organization_name === "string"
        ? body.organization_name.trim()
        : "";

    if (!organizationCode || !organizationName) {
      return res.status(400).json({
        message: "กรุณากรอกรหัสหน่วยงานและชื่อหน่วยงานให้ครบถ้วน",
      });
    }

    if (organizationCode.length > 50 || organizationName.length > 200) {
      return res.status(400).json({
        message: "รหัสหน่วยงานไม่เกิน 50 ตัวอักษร และชื่อหน่วยงานไม่เกิน 200 ตัวอักษร",
      });
    }

    const duplicatedName = await findActiveOrganizationByName(
      organizationName,
      id
    );

    if (duplicatedName) {
      return res.status(409).json({
        message: "มีชื่อหน่วยงานนี้อยู่ในระบบแล้ว",
        organization: duplicatedName,
      });
    }

    const result = await pool.query(
      `
        UPDATE organizations
        SET
          organization_code = $1,
          organization_name = $2
        WHERE id = $3
        RETURNING *
      `,
      [organizationCode, organizationName, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบหน่วยงาน",
      });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error("updateOrganization error:", error);

    if (isUniqueViolation(error)) {
      return res.status(409).json({
        message: "รหัสหน่วยงานนี้มีอยู่ในระบบแล้ว กรุณาตรวจสอบอีกครั้ง",
      });
    }

    return res.status(500).json({
      message: "แก้ไขข้อมูลหน่วยงานไม่สำเร็จ",
    });
  }
};

// ============================================================
// DELETE /api/organizations/:id
// Soft Delete: เปลี่ยน is_active เป็น FALSE
// ============================================================
export const deleteOrganization = async (req, res) => {
  try {
    const id = getValidId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "รหัสหน่วยงานไม่ถูกต้อง",
      });
    }

    const result = await pool.query(
      `
        UPDATE organizations
        SET is_active = FALSE
        WHERE id = $1
        RETURNING *
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบหน่วยงาน",
      });
    }

    return res.json({
      message: "ปิดการใช้งานหน่วยงานสำเร็จ",
      organization: result.rows[0],
    });
  } catch (error) {
    console.error("deleteOrganization error:", error);

    return res.status(500).json({
      message: "ปิดการใช้งานหน่วยงานไม่สำเร็จ",
    });
  }
};

// ============================================================
// PATCH /api/organizations/:id/restore
// เปิดใช้งานหน่วยงานที่ถูกปิดไว้
// ============================================================
export const restoreOrganization = async (req, res) => {
  try {
    const id = getValidId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "รหัสหน่วยงานไม่ถูกต้อง",
      });
    }

    // ตรวจสอบว่ามีหน่วยงานชื่อเดียวกันที่เปิดใช้งานอยู่แล้วหรือไม่
    const currentResult = await pool.query(
      `
        SELECT id, organization_name
        FROM organizations
        WHERE id = $1
        LIMIT 1
      `,
      [id]
    );

    if (currentResult.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบหน่วยงาน",
      });
    }

    const duplicatedName = await findActiveOrganizationByName(
      currentResult.rows[0].organization_name,
      id
    );

    if (duplicatedName) {
      return res.status(409).json({
        message: "ไม่สามารถเปิดใช้งานได้ เนื่องจากมีหน่วยงานชื่อเดียวกันที่เปิดใช้งานอยู่แล้ว",
        organization: duplicatedName,
      });
    }

    const result = await pool.query(
      `
        UPDATE organizations
        SET is_active = TRUE
        WHERE id = $1
        RETURNING *
      `,
      [id]
    );

    return res.json({
      message: "เปิดใช้งานหน่วยงานสำเร็จ",
      organization: result.rows[0],
    });
  } catch (error) {
    console.error("restoreOrganization error:", error);

    return res.status(500).json({
      message: "เปิดใช้งานหน่วยงานไม่สำเร็จ",
    });
  }
};
