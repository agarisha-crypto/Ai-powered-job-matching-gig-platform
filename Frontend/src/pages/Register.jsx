import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { registerUser } from "../services/api"
import "./Register.css"

const buildUsername = (fullName, phoneNumber) => {
  const namePart = `${fullName}`.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12)
  const phoneTail = `${phoneNumber}`.replace(/\D/g, "").slice(-4)
  return `${namePart || "user"}${phoneTail || "001"}`
}

const initialForm = {
  fullName: "",
  username: "",
  email: "",
  passwordHash: "",
  phoneNumber: "+91",
  skills: "",
}

function Register() {
  const navigate = useNavigate()
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(initialForm)
  const [profilePicture, setProfilePicture] = useState(null)

  useEffect(() => {
    setForm((currentForm) => ({
      ...currentForm,
      username: buildUsername(currentForm.fullName, currentForm.phoneNumber),
    }))
  }, [form.fullName, form.phoneNumber])

  const handleChange = (key, value) => {
    const nextValue =
      key === "phoneNumber"
        ? value.startsWith("+")
          ? value
          : `+91${value.replace(/[^\d]/g, "").replace(/^91/, "")}`
        : value

    setForm((currentForm) => ({
      ...currentForm,
      [key]: nextValue,
    }))
  }

  const handleRegister = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    setMessage("")

    try {
      const formData = new FormData()
      formData.append("fullName", form.fullName)
      formData.append("username", form.username)
      formData.append("email", form.email)
      formData.append("passwordHash", form.passwordHash)
      formData.append("phoneNumber", form.phoneNumber)
      formData.append("skills", form.skills)

      if (profilePicture) {
        formData.append("profilePicture", profilePicture)
      }

      const response = await registerUser(formData)
      setMessage(`Registered successfully. Username: ${response.data?.data?.username || form.username}`)
      navigate("/login")
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="register-page">
      <div className="register-container">
        <h2 className="register-title">Manual Register</h2>
        <p className="register-subtitle">Create your account here. AI-guided registration lives in AI mode.</p>

        {error && <div className="error-message">{error}</div>}
        {message && <div className="register-success">{message}</div>}

        <form className="register-form" onSubmit={handleRegister}>
          <input className="register-input" type="text" placeholder="Full Name" required value={form.fullName} onChange={(event) => handleChange("fullName", event.target.value)} />
          <input className="register-input register-input-readonly" type="text" placeholder="Username auto-generated" value={form.username} readOnly />
          <input className="register-input" type="email" placeholder="Email" required value={form.email} onChange={(event) => handleChange("email", event.target.value)} />
          <input className="register-input" type="password" placeholder="Password" required value={form.passwordHash} onChange={(event) => handleChange("passwordHash", event.target.value)} />
          <input className="register-input" type="text" placeholder="+91XXXXXXXXXX" required value={form.phoneNumber} onChange={(event) => handleChange("phoneNumber", event.target.value)} />
          <input className="register-input" type="text" placeholder="Skills separated by commas" required value={form.skills} onChange={(event) => handleChange("skills", event.target.value)} />
          <input className="register-file-input" type="file" accept="image/*" onChange={(event) => setProfilePicture(event.target.files?.[0] || null)} />
          <button className="register-button" type="submit" disabled={loading}>
            {loading ? "Registering..." : "Register"}
          </button>
        </form>

        <div className="register-link">
          Already have an account? <Link to="/login">Login here</Link>
        </div>
      </div>
    </div>
  )
}

export default Register
