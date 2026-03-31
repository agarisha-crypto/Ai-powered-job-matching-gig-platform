import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import Landing from "./pages/Landingpage"
import Login from "./pages/Login"
import Register from "./pages/Register"
import AiMode from "./pages/AiMode"
import UserDashboard from "./pages/UserDashboard"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/ai-mode" element={<AiMode />} />
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/my-profile" element={<Navigate to="/dashboard?tab=profile" replace />} />
        <Route path="/jobs-marketplace" element={<Navigate to="/dashboard?tab=marketplace" replace />} />
        <Route path="/my-applications" element={<Navigate to="/dashboard?tab=applications" replace />} />
        <Route path="/my-jobs" element={<Navigate to="/dashboard?tab=myJobs" replace />} />
        <Route path="/post-jobs" element={<Navigate to="/dashboard?tab=postJob" replace />} />
        <Route path="/active-jobs" element={<Navigate to="/dashboard?tab=activeJobs" replace />} />
        <Route path="/ai-assistant" element={<Navigate to="/ai-mode" replace />} />
        <Route path="/wallet" element={<Navigate to="/dashboard" replace />} />
        <Route path="/settings" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
