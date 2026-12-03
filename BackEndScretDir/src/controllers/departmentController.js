import pool from "../config/db.js";

export const getDepartments = async (req, res) => {
  try {
    const result = await pool.query(
      `
    SELECT *
    FROM departments
    WHERE is_active = true
    ORDER BY id
    `,
    );

    res.json(result.rows);
  } catch (err) {
    console.log(err);

    res.status(500).json(err);
  }
};

export const createDepartment = async (req, res) => {
  console.log("BODY =", req.body);

  try {
    const { department_code, department_name } = req.body;

    const result = await pool.query(
      `
            INSERT INTO departments
            (department_code, department_name)
            VALUES ($1, $2)
            RETURNING *;
            `,
      [department_code, department_name],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
};

export const updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    const { department_code, department_name } = req.body;

    const result = await pool.query(
      `
            UPDATE departments
            SET
                department_code = $1,
                department_name = $2
            WHERE id = $3
            RETURNING *;
            `,
      [department_code, department_name, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบแผนกนี้",
      });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
};

export const deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
            UPDATE departments
            SET is_active = false
            WHERE id = $1
            RETURNING *;
            `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "ไม่พบแผนกนี้",
      });
    }

    res.json({
      message: "ปิดใช้งานแผนกสำเร็จ",
      department: result.rows[0],
    });
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
};

export const restoreDepartment = async (req, res) => {

    try {

        const { id } = req.params;

        const result = await pool.query(
            `
            UPDATE departments
            SET is_active = true
            WHERE id = $1
            RETURNING *;
            `,
            [id]
        );

        if (result.rows.length === 0) {

            return res.status(404).json({
                message: "ไม่พบแผนกนี้"
            });

        }

        res.json({
            message: "เปิดใช้งานแผนกสำเร็จ",
            department: result.rows[0]
        });

    } catch (err) {

        console.log(err);

        res.status(500).json({
            message: err.message
        });

    }

};