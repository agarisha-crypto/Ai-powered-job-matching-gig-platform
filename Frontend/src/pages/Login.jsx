import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { loginUser, logoutUser, setTokens } from "../services/api"
import "./Login.css"

function Login() {
  const navigate = useNavigate()
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [form, setForm] = useState({
    email: "",
    passwordHash: "",
  })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem("token")
    const user = localStorage.getItem("user")
    if (token && user) {
      setIsLoggedIn(true)
    }
  }, [])

  const persistLogin = (res) => {
    const accessToken =
      res.data.token ||
      res.data.accessToken ||
      res.data.data?.token ||
      res.data.data?.accessToken
    const refreshToken = res.data.refreshToken || res.data.data?.refreshToken

    setTokens({ accessToken, refreshToken })

    const setCookie = res.headers?.["set-cookie"] || res.headers?.["Set-Cookie"]
    if (setCookie) {
      localStorage.setItem("sessionCookie", Array.isArray(setCookie) ? setCookie.join("; ") : setCookie)
    }

    if (res.data.data) {
      const userPayload = res.data.data.user || res.data.data
      localStorage.setItem("user", JSON.stringify(userPayload))
    }

    setIsLoggedIn(true)
    navigate("/dashboard")
  }

  const handleManualLogin = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError("")

    try {
      const response = await loginUser(form)
      persistLogin(response)
    } catch (err) {
      setError(err.response?.data?.message || "Please register first.")
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logoutUser()
    } catch {}

    localStorage.removeItem("token")
    localStorage.removeItem("refreshToken")
    localStorage.removeItem("user")
    localStorage.removeItem("sessionCookie")
    setIsLoggedIn(false)
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <h2 className="login-title">Manual Login</h2>
        <p className="login-subtitle">Use email and password here. AI-guided access is available from AI mode.</p>

        {isLoggedIn ? (
          <div className="login-logged-in">
            <p>You are already logged in.</p>
            <button className="login-button" onClick={() => navigate("/dashboard")}>Go to Dashboard</button>
            <button className="logout-button" onClick={handleLogout}>Logout</button>
          </div>
        ) : (
          <>
            {error && <div className="login-error">{error}</div>}

            <form className="login-form" onSubmit={handleManualLogin}>
              <input
                className="login-input"
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                required
              />
              <input
                className="login-input"
                type="password"
                placeholder="Password"
                value={form.passwordHash}
                onChange={(event) => setForm((current) => ({ ...current, passwordHash: event.target.value }))}
                required
              />
              <button className="login-button" type="submit" disabled={loading}>
                {loading ? "Logging in..." : "Login"}
              </button>
            </form>
          </>
        )}

        <div className="login-link">
          Don&apos;t have an account? <Link to="/register">Register here</Link>
        </div>
      </div>
    </div>
  )
}

export default Login
