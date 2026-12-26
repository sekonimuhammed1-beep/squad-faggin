
import { Routes, Route, Navigate } from 'react-router-dom';

import Login from './pages/auth/Login.jsx';
import Signup from './pages/auth/Signup.jsx';
import BusinessOnboarding from './pages/onboarding/BusinessOnboarding.jsx';
import Dashboard from './pages/dashboard/Dashboard.jsx';
import Products from './pages/products/Products.jsx';
import ProductForm from './pages/products/ProductForm.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/onboarding" element={<BusinessOnboarding />} />
      <Route path="/dashboard" element={<Dashboard />} />

      <Route path="/products" element={<Products />} />
      <Route path="/products/new" element={<ProductForm />} />
      <Route path="/products/:id/edit" element={<ProductForm />} />

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
