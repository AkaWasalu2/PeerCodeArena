import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { UserProvider, useUser } from './store/userStore'
import Navbar from './components/layout/Navbar'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import CreateSession from './pages/CreateSession'
import JoinSession from './pages/JoinSession'
import SessionLobby from './pages/SessionLobby'
import Arena from './pages/Arena'
import SessionResults from './pages/SessionResults'
import Statistics from './pages/Statistics'

function ProtectedRoute({ children }) {
  const { user } = useUser()
  if (!user) return <Navigate to="/" replace />
  return children
}

function AppRoutes() {
  const { user } = useUser()
  
  return (
    <div className="min-h-screen bg-arena-bg">
      {/* Hide navbar on landing and arena */}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/session/:sessionId/arena" element={
          <ProtectedRoute><Arena /></ProtectedRoute>
        } />
        <Route path="*" element={
          <>
            <Navbar />
            <Routes>
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/create" element={<ProtectedRoute><CreateSession /></ProtectedRoute>} />
              <Route path="/join" element={<ProtectedRoute><JoinSession /></ProtectedRoute>} />
              <Route path="/session/:sessionId/lobby" element={<ProtectedRoute><SessionLobby /></ProtectedRoute>} />
              <Route path="/session/:sessionId/results" element={<ProtectedRoute><SessionResults /></ProtectedRoute>} />
              <Route path="/stats" element={<ProtectedRoute><Statistics /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </>
        } />
      </Routes>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <UserProvider>
        <AppRoutes />
      </UserProvider>
    </BrowserRouter>
  )
}
