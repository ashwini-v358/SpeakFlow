import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import RecordingPage from './pages/RecordingPage.jsx'
import TranscriptionDetailPage from './pages/TranscriptionDetailPage.jsx'
import './App.css'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="record" element={<RecordingPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="transcriptions/:id" element={<TranscriptionDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
