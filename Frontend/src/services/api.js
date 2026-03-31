import axios from "axios"

const API_HOST = "http://172.20.213.237:8000"

const getStoredValue = (key) => {
  const value = localStorage.getItem(key)
  if (!value || value === "undefined" || value === "null") {
    return ""
  }
  return value
}

const setTokens = ({ accessToken, refreshToken }) => {
  if (accessToken) {
    localStorage.setItem("token", accessToken)
  }
  if (refreshToken) {
    localStorage.setItem("refreshToken", refreshToken)
  }
}

const clearAuthStorage = () => {
  localStorage.removeItem("token")
  localStorage.removeItem("refreshToken")
  localStorage.removeItem("user")
  localStorage.removeItem("sessionCookie")
}

const API = axios.create({
  baseURL: API_HOST,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
})

let refreshPromise = null

API.interceptors.request.use(
  (config) => {
    const shouldAttachAuth = !config.skipAuth
    const token = getStoredValue("token")

    if (shouldAttachAuth && token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {}
    const status = error.response?.status

    if (status !== 401 || originalRequest.skipAuth || originalRequest._retry) {
      return Promise.reject(error)
    }

    const refreshToken = getStoredValue("refreshToken")
    if (!refreshToken) {
      clearAuthStorage()
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      if (!refreshPromise) {
        refreshPromise = API.post(
          "/api/v1/users/refresh-token",
          { refreshToken },
          { skipAuth: true }
        ).finally(() => {
          refreshPromise = null
        })
      }

      const refreshResponse = await refreshPromise
      const nextAccessToken =
        refreshResponse?.data?.data?.accessToken || refreshResponse?.data?.accessToken
      const nextRefreshToken =
        refreshResponse?.data?.data?.refreshToken || refreshResponse?.data?.refreshToken

      setTokens({
        accessToken: nextAccessToken,
        refreshToken: nextRefreshToken,
      })

      originalRequest.headers = originalRequest.headers || {}
      originalRequest.headers.Authorization = `Bearer ${getStoredValue("token")}`
      return API.request(originalRequest)
    } catch (refreshError) {
      clearAuthStorage()
      return Promise.reject(refreshError)
    }
  }
)

export const loginUser = (data) => API.post("/api/v1/users/login", data)
export const registerUser = (data) =>
  API.post("/api/v1/users/register", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  })

export const fetchJobs = () => API.get("/api/v1/job/active-jobs")
export const fetchMyPostedJobs = () => API.get("/api/v1/job/my-posted-jobs")
export const applyToJob = (jobId, data) => API.post(`/api/v1/applications/job/${jobId}/apply`, data)
export const createJob = (data) => API.post("/api/v1/job/post-job", data)
export const fetchMyApplications = () => API.get("/api/v1/applications/job/my-application")
export const fetchActiveJobs = () => API.get("/api/v1/job/active-jobs")
export const fetchCompletedDealsHistory = () => API.get("/api/v1/job/deals/history")
export const markJobAsCompleted = (jobId) => API.patch(`/api/v1/job/${jobId}/complete`)
export const fetchCurrentUser = () => API.get("/api/v1/users/current-user")
export const addUserSkill = (skill) => API.post("/api/v1/users/add-skill", { skill })
export const changeUserPassword = (data) => API.post("/api/v1/users/change-password", data)
export const fetchApplicationsForJob = (jobId) => API.get(`/api/v1/applications/job/${jobId}/applications`)
export const selectApplicantForJob = (jobId, applicationId) =>
  API.post(`/api/v1/job/${jobId}/applications/${applicationId}/select`)
export const chatWithAssistant = (data) => API.post("/api/v1/assistant/chat", data)
export const startAutomatedCall = (data) => API.post("/api/v1/voice/automated-call", data)
export const startBestSkillMatchCall = (data) =>
  API.post("/api/v1/voice/automated-call/best-skill-match", data)
export const startSkillMatchedCalls = (data) =>
  API.post("/api/v1/voice/automated-call/skill-matches", data)

export const logoutUser = async () => {
  const attempts = [
    { method: "post", url: "/api/v1/users/logout", skipAuth: false },
    { method: "post", url: "/api/v1/users/logout", skipAuth: true },
  ]

  let lastError

  for (const attempt of attempts) {
    try {
      const response = await API.request(attempt)
      clearAuthStorage()
      return response
    } catch (error) {
      lastError = error
    }
  }

  clearAuthStorage()
  throw lastError
}

export { clearAuthStorage, getStoredValue, setTokens }
