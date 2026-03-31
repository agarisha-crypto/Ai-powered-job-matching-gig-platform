import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import tamtamLogo from "../assets/tamtam-logo.jpeg"
import "./Navbar.css"

function Navbar({ user, onLogout, onToggleSidebar, title = "Dashboard" }) {
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button className="navbar-icon-btn" type="button" onClick={onToggleSidebar} title="Toggle sidebar">
          {"\u2630"}
        </button>
        <div className="navbar-brand">
          <img src={tamtamLogo} alt="TAMTAM logo" className="navbar-brand-logo" />
          <span className="navbar-brand-text">TAMTAM</span>
        </div>
        <div className="navbar-section-title">{title}</div>
        <label className="navbar-search-wrap">
          <span className="navbar-search-icon">{"\u2315"}</span>
          <input
            type="text"
            className="navbar-search"
            placeholder="Search jobs, applications, and more..."
          />
        </label>
      </div>
      <div className="navbar-right">
        <button className="navbar-icon-btn" title="Notifications">
          {"\u{1F514}"}
        </button>
        <div className="navbar-profile" ref={dropdownRef}>
          <button
            className="navbar-profile-btn"
            onClick={() => setShowDropdown((v) => !v)}
            title="Profile Menu"
          >
            <span className="profile-avatar">{"\u{1F464}"}</span>
            <span className="profile-name">{user?.username || "User"}</span>
            <span className="dropdown-arrow">{"\u2304"}</span>
          </button>
          {showDropdown && (
            <div className="navbar-dropdown">
              <div className="dropdown-header">
                <div className="dropdown-user-info">
                  <strong>{user?.fullName || user?.username || "User"}</strong>
                  <small>{user?.email || "user@example.com"}</small>
                </div>
              </div>
              <div className="dropdown-divider"></div>
              <Link to="/dashboard?tab=profile" className="dropdown-item">
                My Profile
              </Link>
              <Link to="/dashboard?tab=history" className="dropdown-item">
                History
              </Link>
              <div className="dropdown-divider"></div>
              <button className="dropdown-item logout-item" onClick={onLogout}>
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Navbar
