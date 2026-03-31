import { useEffect, useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { logoutUser } from "../services/api"
import Sidebar from "../components/Sidebar"
import Navbar from "../components/Navbar"
import { DASHBOARD_SECTIONS } from "../components/DashboardSections"
import "./UserDashboard.css"

function UserDashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  useEffect(() => {
    const token = localStorage.getItem("token")
    const userData = localStorage.getItem("user")

    if (!token || !userData) {
      navigate("/login")
      return
    }

    try {
      setUser(JSON.parse(userData))
    } catch (error) {
      console.error("Error parsing user data:", error)
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      navigate("/login")
      return
    }

    setLoading(false)
  }, [navigate])

  const activeSection = useMemo(() => {
    const requestedTab = searchParams.get("tab") || "overview"
    return DASHBOARD_SECTIONS[requestedTab] ? requestedTab : "overview"
  }, [searchParams])

  const ActiveSectionComponent = DASHBOARD_SECTIONS[activeSection].component

  const handleLogout = async () => {
    try {
      await logoutUser()
    } catch (err) {
      console.warn("Backend logout failed, proceeding anyway", err)
    }

    localStorage.removeItem("token")
    localStorage.removeItem("refreshToken")
    localStorage.removeItem("user")
    localStorage.removeItem("sessionCookie")
    navigate("/")
  }

  const handleSelectSection = (sectionKey) => {
    setSearchParams({ tab: sectionKey })
    setSidebarCollapsed(true)
  }

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="dashboard-error">
        <h2>Access Denied</h2>
        <p>Please log in to access your dashboard.</p>
        <button onClick={() => navigate("/login")} className="login-button">
          Go to Login
        </button>
      </div>
    )
  }

  return (
    <div className="dashboard-shell">
      <Sidebar
        user={user}
        activeSection={activeSection}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((current) => !current)}
        onSelectSection={handleSelectSection}
      />

      <div className="dashboard-main">
        <Navbar
          user={user}
          onLogout={handleLogout}
          onToggleSidebar={() => setSidebarCollapsed((current) => !current)}
          title={DASHBOARD_SECTIONS[activeSection].label}
        />

        <main className="dashboard-content">
          <ActiveSectionComponent user={user} onUserChange={setUser} />
        </main>
      </div>
    </div>
  )
}

export default UserDashboard
