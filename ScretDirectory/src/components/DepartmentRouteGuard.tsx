
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import api from "../api/axios.js";

import {
  extractDepartments,
  getPagePath,
  getUserDepartmentPage,
  isAdminUser,
  readStoredUser,
  type AuthUser,
  type DepartmentPage,
  type DepartmentRecord,
  type ProtectedPage,
} from "../utils/departmentRouting";

type DepartmentRouteGuardProps = {
  requiredPage: ProtectedPage | "command-registry";
  children: ReactNode;
};

type AccessDecision =
  | { status: "checking" }
  | { status: "allowed" }
  | { status: "redirect"; path: string };

const LOGIN_PATH = "/";

export default function DepartmentRouteGuard({
  requiredPage,
  children,
}: DepartmentRouteGuardProps) {
  const [decision, setDecision] = useState<AccessDecision>({
    status: "checking",
  });

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      const user = readStoredUser();

      // ========================================
      // ตรวจสอบ Login
      // ========================================

      if (!user) {
        if (active) {
          setDecision({
            status: "redirect",
            path: LOGIN_PATH,
          });
        }

        return;
      }

      // ========================================
      // ระบบทะเบียนคำสั่ง
      //
      // ผู้ใช้ที่ Login แล้วทุกคนเข้าได้
      // ไม่จำกัดแผนก และไม่แยก Admin/User
      // ========================================

      if (requiredPage === "command-registry") {
        if (active) {
          setDecision({
            status: "allowed",
          });
        }

        return;
      }

      // ========================================
      // ระบบเอกสารเดิม
      // Admin เข้า Home และ D1 ได้เท่านั้น
      // ========================================

      if (isAdminUser(user)) {
        const allowed =
          requiredPage === "home" ||
          requiredPage === "d1";

        if (active) {
          setDecision(
            allowed
              ? { status: "allowed" }
              : {
                  status: "redirect",
                  path: "/home",
                }
          );
        }

        return;
      }

      // ========================================
      // ตรวจสอบแผนกของผู้ใช้
      // ========================================

      const ownPage = await resolveOwnDepartmentPage(user);

      if (!active) return;

      // D1 สงวนไว้สำหรับ Admin
      if (requiredPage === "d1") {
        setDecision({
          status: "redirect",
          path: ownPage
            ? getPagePath(ownPage)
            : LOGIN_PATH,
        });

        return;
      }

      // ========================================
      // ตรวจสอบสิทธิ์หน้าแผนก
      // ========================================

      if (ownPage === requiredPage) {
        setDecision({
          status: "allowed",
        });
      } else {
        setDecision({
          status: "redirect",
          path: ownPage
            ? getPagePath(ownPage)
            : LOGIN_PATH,
        });
      }
    };

    void checkAccess();

    return () => {
      active = false;
    };
  }, [requiredPage]);

  // ========================================
  // CHECKING
  // ========================================

  if (decision.status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7fb]">
        <p className="text-sm font-medium text-slate-500">
          กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
        </p>
      </div>
    );
  }

  // ========================================
  // REDIRECT
  // ========================================

  if (decision.status === "redirect") {
    return <Navigate to={decision.path} replace />;
  }

  // ========================================
  // ALLOWED
  // ========================================

  return <>{children}</>;
}


// ========================================
// ตรวจสอบแผนกของผู้ใช้
// ========================================

async function resolveOwnDepartmentPage(
  user: AuthUser
): Promise<DepartmentPage | null> {

  // ตรวจสอบจาก Department ID ก่อน
  const pageByKnownId = getUserDepartmentPage(user);

  if (pageByKnownId) {
    return pageByKnownId;
  }

  // ถ้าไม่มี department_id
  if (
    user.department_id === null ||
    user.department_id === undefined
  ) {
    return null;
  }

  try {
    const response = await api.get("/departments");

    const departments: DepartmentRecord[] =
      extractDepartments(response.data);

    const ownDepartment = departments.find(
      (department) =>
        String(department.id) ===
        String(user.department_id)
    );

    if (!ownDepartment?.department_name) {
      return null;
    }

    const updatedUser: AuthUser = {
      ...user,
      department_name: ownDepartment.department_name,
    };

    localStorage.setItem(
      "user",
      JSON.stringify(updatedUser)
    );

    return getUserDepartmentPage(updatedUser);

  } catch (error) {
    console.error(
      "ตรวจสอบแผนกของผู้ใช้ไม่สำเร็จ:",
      error
    );

    return null;
  }
}
