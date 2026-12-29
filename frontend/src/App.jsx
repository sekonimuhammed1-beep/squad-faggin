
import { Routes, Route, Navigate } from 'react-router-dom';

import Login from './pages/auth/Login.jsx';
import Signup from './pages/auth/Signup.jsx';
import BusinessOnboarding from './pages/onboarding/BusinessOnboarding.jsx';

import Dashboard from './pages/dashboard/Dashboard.jsx';
import Products from './pages/products/Products.jsx';
import ProductForm from './pages/products/ProductForm.jsx';

import Inventory from './pages/inventory/Inventory.jsx';
import Sales from './pages/sales/Sales.jsx';
import Purchases from './pages/purchases/Purchases.jsx';
import Assistant from './pages/assistant/Assistant.jsx';
import Settings from './pages/settings/Settings.jsx';

import AppShell, { ProtectedRoute } from './components/layout/AppShell.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/onboarding" element={<BusinessOnboarding />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductForm />} />
          <Route path="/products/:id/edit" element={<ProductForm />} />

          <Route path="/inventory" element={<Inventory />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
