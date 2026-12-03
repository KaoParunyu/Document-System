import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import DisplayScaleControl from "./components/DisplayScaleControl";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Indepartment from "./pages/Indepartment";
import Getindepartment from "./pages/Getindepartment";
import Insavesimple from "./pages/Insavesimple";
import Alldocuments from "./pages/Alldocuments";
import Topsecret from "./pages/Topsecret";
import DocumentDetail from "./pages/DocumentDetail";
import D1 from "./pages/departments/d1";
import D2 from "./pages/departments/d2";
import D3 from "./pages/departments/d3";
import D4 from "./pages/departments/d4";
import D5 from "./pages/departments/d5";
import DepartmentRouteGuard from "./components/DepartmentRouteGuard";
import DocumentEdit from "./pages/DocumentEdit";
import Normalrecive from "./pages/Normalrecive";
import Getindepartmenttopsecret from "./pages/Getindepartmenttopsecret";
import Normalrecivetopsecret from "./pages/Normalrecivetopsecret";
import Insavetopsecret from "./pages/Insavetopsecret";
import Sendindepartment from "./pages/Sendindepartment";
import Normalsend from "./pages/Normalsend";
import Insendsimple from "./pages/Insendsimple";
import Insendtopsecret from "./pages/Insendtopsecret";
import SendGeneralTopSecret from "./pages/SendGeneralTopSecret";
import SendDepartmentTopSecret from "./pages/SendDepartmentTopSecret";
import CommandRegistry from "./pages/CommandRegistry";

const App = () => {
  return (
      
    <Router><DisplayScaleControl />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Home เป็นหน้าของธุรการ และ Admin */}
        <Route
          path="/home"
          element={
            <DepartmentRouteGuard requiredPage="home">
              <Home />
            </DepartmentRouteGuard>
          }
        />

        {/* หน้าหลักเดิมของระบบธุรการ */}
        <Route path="/indepartment" element={<Indepartment />} />
        <Route path="/getindepartment" element={<Getindepartment />} />
        <Route path="/insavesimple" element={<Insavesimple />} />
        <Route path="/alldocuments" element={<Alldocuments />} />
        <Route path="/topsecret" element={<Topsecret />} />
        <Route path="/documents/:id" element={<DocumentDetail />} />
        <Route path="/documents/:id/edit" element={<DocumentEdit />} />
        <Route path="/normalrecive" element={<Normalrecive />} />
        <Route
          path="/getindepartmenttopsecret"
          element={<Getindepartmenttopsecret />}
        />
        <Route
          path="/normalrecivetopsecret"
          element={<Normalrecivetopsecret />}
        />
        <Route path="/insavetopsecret" element={<Insavetopsecret />} />
        <Route path="/sendindepartment" element={<Sendindepartment />} />
        <Route path="/normalsend" element={<Normalsend />} />
        <Route path="/insendsimple" element={<Insendsimple />} />
        <Route
          path="/senddepartmenttopsecret"
          element={<SendDepartmentTopSecret />}
        />
        <Route
          path="/sendgeneraltopsecret"
          element={<SendGeneralTopSecret />}
        />
        <Route path="/insendtopsecret" element={<Insendtopsecret />} />

        {/* D1 สำหรับ Admin เท่านั้น */}
        <Route
          path="/d1"
          element={
            <DepartmentRouteGuard requiredPage="d1">
              <D1 />
            </DepartmentRouteGuard>
          }
        />

        {/* D2-D5 เข้าได้เฉพาะผู้ใช้แผนกของตัวเอง */}
        <Route
          path="/d2"
          element={
            <DepartmentRouteGuard requiredPage="d2">
              <D2 />
            </DepartmentRouteGuard>
          }
        />
        <Route
          path="/d3"
          element={
            <DepartmentRouteGuard requiredPage="d3">
              <D3 />
            </DepartmentRouteGuard>
          }
        />
        <Route
          path="/d4"
          element={
            <DepartmentRouteGuard requiredPage="d4">
              <D4 />
            </DepartmentRouteGuard>
          }
        />
        <Route
          path="/d5"
          element={
            <DepartmentRouteGuard requiredPage="d5">
              <D5 />
            </DepartmentRouteGuard>
          }
        />

        {/* URL เก่า /departments/d2 ยังใช้ได้ แต่ต้องผ่าน Guard เหมือน /d2 */}
        <Route
          path="/departments/d2"
          element={
            <DepartmentRouteGuard requiredPage="d2">
              <D2 />
            </DepartmentRouteGuard>
          }
        />
{/* ระบบทะเบียนคำสั่ง */}
<Route
  path="/command-registry"
  element={
    <DepartmentRouteGuard requiredPage="command-registry">
      <CommandRegistry />
    </DepartmentRouteGuard>
  }
/>
      </Routes> 
    </Router>
      
  );
};

export default App;
