import { useNavigate } from "react-router-dom"
import "./Landingpage.css"
 
function Landing() {
  const navigate = useNavigate()

  const handleModeNavigation = (mode) => {
    const token = localStorage.getItem("token")
    const userData = localStorage.getItem("user")

    if (token && userData) {
      navigate(mode === "ai" ? "/ai-mode" : "/dashboard")
    } else {
      navigate(mode === "ai" ? "/ai-mode" : "/login")
    }
  }

  return (
    <div className="landing-page">
      <div className="landing-container">
        <h1 className="landing-title">Welcome to Skill Marketplace</h1>
        <p className="landing-subtitle">Choose manual mode for the standard dashboard or AI mode for guided onboarding and assistant-driven job actions.</p>
        <div className="landing-actions">
          <button className="landing-button" onClick={() => handleModeNavigation("manual")}>Manual Mode</button>
          <button className="landing-button landing-button-secondary" onClick={() => handleModeNavigation("ai")}>AI Mode</button>
        </div>
      </div>
    </div>
  )
}

export default Landing
