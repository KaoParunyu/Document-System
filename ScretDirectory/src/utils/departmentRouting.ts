export type DepartmentPage = "home" | "d2" | "d3" | "d4" | "d5";
export type ProtectedPage = "home" | "d1" | "d2" | "d3" | "d4" | "d5";

export interface DepartmentRecord {
  id: number | string;
  department_name: string;
}

export interface AuthUser {
  id: number | string;
  username: string;
  full_name: string;
  department_id: number | string | null;
  department_name?: string | null;
  role: string;
  [key: string]: unknown;
}

/**
 * Mapping ที่ยืนยันจากข้อมูลผู้ใช้:
 * department_id = 5 คือ กองแผนและโครงการ (D2)
 *
 * แผนกอื่นยังจับคู่จาก department_name จนกว่าจะยืนยัน ID จริงของแต่ละแผนก
 */
const DEPARTMENT_PAGE_BY_ID: Record<string, DepartmentPage> = {
  "5": "d2",
};

function normalizeDepartmentName(value: string | null | undefined): string {
  return String(value || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\-_()./\\]/g, "");
}

export function getDepartmentPage(
  departmentName: string | null | undefined
): DepartmentPage | null {
  const name = normalizeDepartmentName(departmentName);

  if (name.includes("ธุรการ")) return "home";

  if (name.includes("กองแผนและโครงการ") || name.includes("แผนและโครงการ")) {
    return "d2";
  }

  if (name.includes("กองตรวจทั่วไป") || name.includes("ตรวจทั่วไป")) {
    return "d3";
  }

  if (name.includes("กองตรวจทางเทคนิค") || name.includes("ตรวจทางเทคนิค")) {
    return "d4";
  }

  if (name.includes("สำนักงานเจ้ากรม") || name.includes("เจ้ากรม")) {
    return "d5";
  }

  return null;
}

/** Resolve page by confirmed department ID first, then by department name. */
export function getUserDepartmentPage(
  user: Pick<AuthUser, "department_id" | "department_name">
): DepartmentPage | null {
  if (user.department_id !== null && user.department_id !== undefined) {
    const pageById = DEPARTMENT_PAGE_BY_ID[String(user.department_id)];
    if (pageById) return pageById;
  }

  return getDepartmentPage(user.department_name);
}

export function getPagePath(page: ProtectedPage): string {
  return page === "home" ? "/home" : `/${page}`;
}

/** Accept common response shapes from GET /departments. */
export function extractDepartments(payload: unknown): DepartmentRecord[] {
  if (Array.isArray(payload)) return payload as DepartmentRecord[];
  if (!payload || typeof payload !== "object") return [];

  const value = payload as {
    data?: unknown;
    departments?: unknown;
  };

  if (Array.isArray(value.departments)) {
    return value.departments as DepartmentRecord[];
  }

  if (Array.isArray(value.data)) {
    return value.data as DepartmentRecord[];
  }

  if (value.data && typeof value.data === "object") {
    const nested = value.data as {
      departments?: unknown;
      data?: unknown;
    };

    if (Array.isArray(nested.departments)) {
      return nested.departments as DepartmentRecord[];
    }

    if (Array.isArray(nested.data)) {
      return nested.data as DepartmentRecord[];
    }
  }

  return [];
}

export function isAdminUser(user: AuthUser | null | undefined): boolean {
  return String(user?.role || "").trim().toLowerCase() === "admin";
}

export function readStoredUser(): AuthUser | null {
  try {
    const rawUser = localStorage.getItem("user");
    if (!rawUser) return null;

    const user = JSON.parse(rawUser) as AuthUser;
    return user && user.id ? user : null;
  } catch {
    return null;
  }
}
