import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import DashboardAiChatbox from "../components/DashboardAiChatbox"
import { loginUser, logoutUser, registerUser, setTokens } from "../services/api"
import "./AiMode.css"

const buildUsername = (fullName, phoneNumber) => {
  const namePart = `${fullName}`.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12)
  const phoneTail = `${phoneNumber}`.replace(/\D/g, "").slice(-4)
  return `${namePart || "user"}${phoneTail || "001"}`
}

const AUTH_FIELDS = {
  login: [
    { key: "email", label: "Email", prompt: "What is your email address?" },
    { key: "passwordHash", label: "Password", prompt: "What password should I use to log you in?" },
  ],
  register: [
    { key: "fullName", label: "Full name", prompt: "What is your full name?" },
    { key: "phoneNumber", label: "Phone number", prompt: "What is your phone number?" },
    { key: "skills", label: "Skills", prompt: "List your skills separated by commas." },
    { key: "email", label: "Email", prompt: "What email address should I register?" },
    { key: "passwordHash", label: "Password", prompt: "Create a password for the new account." },
  ],
}

const INITIAL_DRAFT = {
  fullName: "",
  username: "",
  email: "",
  passwordHash: "",
  phoneNumber: "+91",
  skills: "",
}

function AiMode() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [authMode, setAuthMode] = useState("")
  const [draft, setDraft] = useState(INITIAL_DRAFT)
  const [stepIndex, setStepIndex] = useState(0)
  const [input, setInput] = useState("")
  const [authLoading, setAuthLoading] = useState(false)
  const [error, setError] = useState("")
  const [statusMessage, setStatusMessage] = useState("")

  useEffect(() => {
    const token = localStorage.getItem("token")
    const userData = localStorage.getItem("user")

    if (!token || !userData) {
      return
    }

    try {
      setUser(JSON.parse(userData))
    } catch {
      localStorage.removeItem("token")
      localStorage.removeItem("refreshToken")
      localStorage.removeItem("user")
      localStorage.removeItem("sessionCookie")
    }
  }, [])

  const activeQuestions = useMemo(() => AUTH_FIELDS[authMode] || [], [authMode])
  const currentQuestion = activeQuestions[stepIndex]
  const collectedAnswers = useMemo(
    () => activeQuestions.filter((field) => draft[field.key]).map((field) => ({ ...field, value: draft[field.key] })),
    [activeQuestions, draft]
  )

  const startMode = (mode) => {
    setAuthMode(mode)
    setDraft(INITIAL_DRAFT)
    setStepIndex(0)
    setInput(mode === "register" ? "+91" : "")
    setError("")
    setStatusMessage("")
  }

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

    const userPayload = res.data.data?.user || res.data.data
    if (userPayload) {
      localStorage.setItem("user", JSON.stringify(userPayload))
      setUser(userPayload)
    }
  }

  const submitLogin = async (payload) => {
    const response = await loginUser({
      email: payload.email,
      passwordHash: payload.passwordHash,
    })
    persistLogin(response)
    setStatusMessage("AI mode is ready.")
  }

  const submitRegistration = async (payload) => {
    const formData = new FormData()
    formData.append("fullName", payload.fullName)
    formData.append("username", buildUsername(payload.fullName, payload.phoneNumber))
    formData.append("email", payload.email)
    formData.append("passwordHash", payload.passwordHash)
    formData.append("phoneNumber", payload.phoneNumber)
    formData.append("skills", payload.skills)

    await registerUser(formData)
    await submitLogin(payload)
  }

  const handleAnswerSubmit = async (event) => {
    event.preventDefault()
    if (!authMode || !currentQuestion || !input.trim() || authLoading) {
      return
    }

    const answer =
      currentQuestion.key === "phoneNumber"
        ? (input.trim().startsWith("+")
            ? input.trim()
            : `+91${input.replace(/[^\d]/g, "").replace(/^91/, "")}`)
        : input.trim()
    const nextDraft = {
      ...draft,
      [currentQuestion.key]: answer,
    }

    if (authMode === "register") {
      nextDraft.username = buildUsername(nextDraft.fullName, nextDraft.phoneNumber)
    }

    setDraft(nextDraft)
    setInput("")
    setError("")

    const isLastQuestion = stepIndex === activeQuestions.length - 1
    if (!isLastQuestion) {
      setStepIndex((current) => current + 1)
      return
    }

    setAuthLoading(true)
    setStatusMessage(authMode === "login" ? "Logging you in..." : "Registering your account...")

    try {
      if (authMode === "login") {
        await submitLogin(nextDraft)
      } else {
        await submitRegistration(nextDraft)
      }
    } catch (err) {
      setError(err.response?.data?.message || "AI mode authentication failed.")
      setStatusMessage("")
    } finally {
      setAuthLoading(false)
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
    setUser(null)
    setAuthMode("")
    setDraft(INITIAL_DRAFT)
    setStepIndex(0)
    setInput("")
    setError("")
    setStatusMessage("")
  }

  if (user) {
    return (
      <div className="ai-mode-page">
        <div className="ai-mode-layout ai-mode-layout-authenticated">
          <section className="ai-mode-panel ai-mode-summary-panel">
            <p className="ai-mode-kicker">AI Mode</p>
            <h1>{user.fullName || user.username || "Workspace"}</h1>
            <p className="ai-mode-copy">You are signed in. The assistant is now available outside the manual dashboard.</p>
            <div className="ai-mode-user-card">
              <span>Signed in as</span>
              <strong>{user.email || "No email found"}</strong>
              <p>@{user.username || "unknown"}</p>
            </div>
            {statusMessage && <div className="ai-mode-status success">{statusMessage}</div>}
            <div className="ai-mode-actions">
              <button type="button" className="ai-mode-primary" onClick={() => navigate("/dashboard")}>Open Manual Dashboard</button>
              <button type="button" className="ai-mode-secondary" onClick={handleLogout}>Logout</button>
            </div>
          </section>

          <section className="ai-mode-chat-shell">
            <DashboardAiChatbox />
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="ai-mode-page">
      <div className="ai-mode-layout">
        <section className="ai-mode-panel ai-mode-summary-panel">
          <p className="ai-mode-kicker">Landing Split</p>
          <h1>AI Mode</h1>
          <p className="ai-mode-copy">
            Choose login or register first. The assistant will collect the required fields one by one, then open the AI workspace.
          </p>

          <div className="ai-mode-choice-row">
            <button type="button" className={`ai-mode-choice ${authMode === "login" ? "active" : ""}`} onClick={() => startMode("login")}>
              Login
            </button>
            <button type="button" className={`ai-mode-choice ${authMode === "register" ? "active" : ""}`} onClick={() => startMode("register")}>
              Register
            </button>
          </div>

          <div className="ai-mode-answer-list">
            {authMode ? (
              collectedAnswers.length > 0 ? (
                collectedAnswers.map((field) => (
                  <div className="ai-mode-answer-row" key={field.key}>
                    <span>{field.label}</span>
                    <strong>{field.value}</strong>
                  </div>
                ))
              ) : (
                <p className="ai-mode-muted">Your answers will appear here as you respond.</p>
              )
            ) : (
              <p className="ai-mode-muted">Manual mode is still available from <Link to="/login">standard login</Link>.</p>
            )}
            {authMode === "register" && draft.username && (
              <div className="ai-mode-answer-row">
                <span>Auto username</span>
                <strong>{draft.username}</strong>
              </div>
            )}
          </div>

          <div className="ai-mode-links">
            <Link to="/">Back to landing</Link>
            <Link to="/login">Manual mode</Link>
          </div>
        </section>

        <section className="ai-mode-panel ai-mode-conversation-panel">
          <div className="ai-mode-conversation">
            <div className="ai-mode-message assistant">
              <p>
                {authMode
                  ? currentQuestion?.prompt || "All required answers are captured. Finishing authentication now."
                  : "Select login or register to start the automated AI-mode onboarding."}
              </p>
            </div>

            {collectedAnswers.map((field) => (
              <div className="ai-mode-message user" key={field.key}>
                <p>{field.value}</p>
              </div>
            ))}
          </div>

          {error && <div className="ai-mode-status error">{error}</div>}
          {statusMessage && <div className="ai-mode-status success">{statusMessage}</div>}

          <form className="ai-mode-form" onSubmit={handleAnswerSubmit}>
            <input
              className="ai-mode-input"
              type={currentQuestion?.key === "email" ? "email" : currentQuestion?.key === "passwordHash" ? "password" : "text"}
              placeholder={authMode ? "Type your answer" : "Choose login or register first"}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={!authMode || authLoading || !currentQuestion}
              required={Boolean(authMode && currentQuestion)}
            />
            <button type="submit" className="ai-mode-primary" disabled={!authMode || authLoading || !input.trim() || !currentQuestion}>
              {authLoading ? "Working..." : currentQuestion ? "Send answer" : "Waiting"}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}

export default AiMode
