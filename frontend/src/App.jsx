import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Apply from './pages/Apply';
import DecisionPack from './pages/DecisionPack';
import VerifyDoc from './pages/VerifyDoc';
import AdminApp from './admin/AdminApp';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/apply" element={<Apply />} />
        <Route path="/pack/:slug" element={<DecisionPack />} />
        <Route path="/verify/:token" element={<VerifyDoc />} />
        <Route path="/admin/*" element={<AdminApp />} />
      </Routes>
    </Router>
  );
}