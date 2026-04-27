import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import App from './App';
import AuthGuard from './components/AuthGuard';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/"      element={<Landing />} />
      <Route path="/login" element={<Auth />} />
      <Route path="/app"   element={<AuthGuard><App /></AuthGuard>} />
    </Routes>
  </BrowserRouter>
);
