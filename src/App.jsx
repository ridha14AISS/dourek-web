import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import LiveSync from './components/LiveSync';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/useAuth';
import { homePathFor } from './utils/roles';
import Home from './pages/Home';
import Track from './pages/Track';
import Login from './pages/Login';
import Register from './pages/Register';
import Placeholder from './pages/Placeholder';
import Dashboard from './pages/citizen/Dashboard';
import Book from './pages/citizen/Book';
import AgentDashboard from './pages/agent/Dashboard';
import AdminDashboard from './pages/admin/Dashboard';
import AdminActivity from './pages/admin/Activity';

function HomeRoute() {
  const { user } = useAuth();

  return user ? <Navigate to={homePathFor(user.role)} replace /> : <Home />;
}

export default function App() {
  return (
    <>
    <LiveSync />
    <Routes>
      <Route element={<Layout />}>
        {/* الصفحة الرئيسية للزائر فقط؛ المستخدم المسجَّل يُحوَّل إلى فضائه */}
        <Route path="/" element={<HomeRoute />} />
        {/* تتبع الملف للمواطن المسجَّل فقط؛ الزائر يُحوَّل إلى تسجيل الدخول */}
        <Route
          path="/track"
          element={
            <ProtectedRoute roles={['citizen']}>
              <Track />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/citizen"
          element={
            <ProtectedRoute roles={['citizen']}>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citizen/book"
          element={
            <ProtectedRoute roles={['citizen']}>
              <Book />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agent"
          element={
            <ProtectedRoute roles={['agent', 'admin']}>
              <AgentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* سجل نشاط الأعوان: للمدير فقط */}
        <Route
          path="/admin/activity"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminActivity />
            </ProtectedRoute>
          }
        />

        <Route
          path="*"
          element={<Placeholder title="الصفحة غير موجودة" message="تحقق من العنوان وأعد المحاولة." />}
        />
      </Route>
    </Routes>
    </>
  );
}