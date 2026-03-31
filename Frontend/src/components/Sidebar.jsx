import "./Sidebar.css"

const FILE_BASE_URL = "http://localhost:8000"

const NAV_ITEMS = [
  { key: "overview", label: "Dashboard" },
  { key: "postJob", label: "Post Job" },
  { key: "marketplace", label: "Job Marketplace" },
  { key: "myJobs", label: "My Jobs" },
  { key: "activeJobs", label: "Active Jobs" },
  { key: "applications", label: "My Applications" },
  { key: "history", label: "History" },
  { key: "profile", label: "Profile" },
]

function Sidebar({ user, activeSection, onSelectSection, collapsed, onToggle }) {
  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-topbar">
        <button className="sidebar-collapse-btn" type="button" onClick={onToggle}>
          {collapsed ? ">" : "<"}
        </button>
      </div>

      <div className="sidebar-profile">
        {user?.profilePicture ? (
          <img
            className="sidebar-avatar"
            src={user.profilePicture.startsWith("http") ? user.profilePicture : `${FILE_BASE_URL}${user.profilePicture}`}
            alt={user?.fullName || user?.username || "avatar"}
          />
        ) : (
          <div className="sidebar-avatar default">
            {(user?.fullName || user?.username || "U").charAt(0).toUpperCase()}
          </div>
        )}
        <span className="sidebar-username">{user?.username || "user"}</span>
        <span className="sidebar-role">{user?.fullName || "Welcome back"}</span>
      </div>

      <nav className="sidebar-nav">
        <p className="sidebar-nav-title">Workspace</p>
        {NAV_ITEMS.map((item) => (
          <button
            className={`sidebar-link ${activeSection === item.key ? "active" : ""}`}
            key={item.key}
            type="button"
            onClick={() => onSelectSection(item.key)}
          >
            <span className="sidebar-link-text">{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  )
}

export default Sidebar
