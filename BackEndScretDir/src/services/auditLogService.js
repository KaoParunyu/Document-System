
import pool from "../config/db.js";

export const createAuditLog = async ({
    db = pool,
    documentId,
    userId = null,
    action,
    fieldName = null,
    oldValue = null,
    newValue = null,
    description = null
}) => {
    await db.query(
        `
        INSERT INTO audit_logs (
            document_id,
            user_id,
            action,
            field_name,
            old_value,
            new_value,
            description
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
            documentId,
            userId,
            action,
            fieldName,
            oldValue,
            newValue,
            description
        ]
    );
};
