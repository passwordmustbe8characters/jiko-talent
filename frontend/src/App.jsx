import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Apply from './pages/Apply';
import DecisionPack from './pages/DecisionPack';
import Footer from './components/Footer';
import VerifyDoc from './pages/VerifyDoc';
import AdminApp from './admin/AdminApp';

function AppLayout() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/apply" element={<Apply />} />
          <Route path="/pack/:slug" element={<DecisionPack />} />
          <Route path="/verify/:token" element={<VerifyDoc />} />
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </div>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppLayout />
    </Router>
  );
}