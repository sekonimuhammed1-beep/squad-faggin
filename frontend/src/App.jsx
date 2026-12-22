
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/auth/Login.jsx';

function SignupPlaceholder() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-page px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="font-heading text-2xl font-bold text-navy">
          Sign up
        </h1>
        <p className="mt-2 font-body text-sm text-muted">
          Sign up will be available in Stage 2B.
        </p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignupPlaceholder />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
