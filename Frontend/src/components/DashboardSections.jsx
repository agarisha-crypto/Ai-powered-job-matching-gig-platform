import { useCallback, useEffect, useMemo, useState } from "react"
import ApplyJobModal from "./ApplyJobModal"
import {
  addUserSkill,
  applyToJob,
  changeUserPassword,
  createJob,
  fetchApplicationsForJob,
  fetchCompletedDealsHistory,
  fetchCurrentUser,
  fetchJobs,
  fetchMyApplications,
  fetchMyPostedJobs,
  markJobAsCompleted,
  selectApplicantForJob,
} from "../services/api"

const FILE_BASE_URL = "http://localhost:8000"

const unwrapList = (response) =>
  Array.isArray(response?.data) ? response.data : Array.isArray(response?.data?.data) ? response.data.data : []

const getJobId = (job) => job?._id || job?.id || job?.jobId || ""

const normalizeSkills = (skills) => {
  if (Array.isArray(skills)) {
    return skills.map((skill) => (typeof skill === "string" ? skill.trim() : "")).filter(Boolean)
  }
  if (typeof skills === "string") {
    return skills.split(",").map((skill) => skill.trim()).filter(Boolean)
  }
  return []
}

const formatDate = (value) => {
  const parsedDate = value ? new Date(value) : null
  return parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toLocaleDateString() : "Date unavailable"
}

const formatStatusLabel = (status) => {
  const value = typeof status === "string" ? status.toLowerCase() : "unknown"
  if (value === "done") return "Completed"
  if (value === "unknown") return "Unknown"
  return value.charAt(0).toUpperCase() + value.slice(1)
}

const getStatusClassName = (status) => `status-${(status || "unknown").toLowerCase().replace(/[\s_]+/g, "-")}`
const toAssetUrl = (value) => (value?.startsWith("http") ? value : value ? `${FILE_BASE_URL}${value}` : "")

function OverviewSection({ user }) {
  const profileSkills = normalizeSkills(user?.skills)

  return (
    <div className="dashboard-section-stack">
      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="dashboard-section-eyebrow">Unified Workspace</p>
          <h1>Manage jobs, hiring, profile, and AI actions from one dashboard.</h1>
          <p>Post jobs, review applicants, track matched work, and close completed deals without leaving this page.</p>
        </div>
        <div className="dashboard-summary-grid">
          <article className="dashboard-summary-card">
            <span className="summary-label">Signed in as</span>
            <strong>{user?.fullName || user?.username || "User"}</strong>
            <span className="summary-value">@{user?.username || "unknown"}</span>
          </article>
          <article className="dashboard-summary-card">
            <span className="summary-label">Email</span>
            <strong>{user?.email || "Not available"}</strong>
            <span className="summary-value">{user?.phoneNumber || "No phone number"}</span>
          </article>
          <article className="dashboard-summary-card">
            <span className="summary-label">Skills in profile</span>
            <strong>{profileSkills.length}</strong>
            <span className="summary-value">{profileSkills.length > 0 ? profileSkills.join(", ") : "Add skills in Profile"}</span>
          </article>
        </div>
      </section>

      <section className="dashboard-section-card">
        <div className="dashboard-section-heading">
          <div>
            <p className="dashboard-section-eyebrow">Workspace</p>
            <h2>Manual mode overview</h2>
          </div>
        </div>
        <div className="dashboard-empty-state">
          Use this dashboard for profile, jobs, applications, and hiring actions. AI assistant features now live in AI mode.
        </div>
      </section>
    </div>
  )
}

function PostJobSection() {
  const [form, setForm] = useState({ title: "", description: "", budget: "", requiredSkills: "" })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setMessage("")
    setError("")
    try {
      await createJob({
        title: form.title.trim(),
        description: form.description.trim(),
        budget: Number(form.budget),
        requiredSkills: normalizeSkills(form.requiredSkills).join(", "),
      })
      setForm({ title: "", description: "", budget: "", requiredSkills: "" })
      setMessage("Job posted successfully.")
    } catch (submitError) {
      console.error("Failed to create job:", submitError)
      setError(submitError?.response?.data?.message || "Failed to post job.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Hiring</p>
          <h2>Post Job</h2>
        </div>
      </div>
      {message && <div className="dashboard-feedback success">{message}</div>}
      {error && <div className="dashboard-feedback error">{error}</div>}
      <form className="dashboard-form-grid" onSubmit={handleSubmit}>
        <label className="dashboard-form-field">
          <span>Job title</span>
          <input name="title" type="text" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} required />
        </label>
        <label className="dashboard-form-field">
          <span>Budget</span>
          <input name="budget" type="number" min="0" value={form.budget} onChange={(event) => setForm((current) => ({ ...current, budget: event.target.value }))} required />
        </label>
        <label className="dashboard-form-field dashboard-form-field-wide">
          <span>Description</span>
          <textarea name="description" rows={5} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} required />
        </label>
        <label className="dashboard-form-field dashboard-form-field-wide">
          <span>Required skills</span>
          <input name="requiredSkills" type="text" value={form.requiredSkills} onChange={(event) => setForm((current) => ({ ...current, requiredSkills: event.target.value }))} placeholder="plumbing, wiring, painting" required />
        </label>
        <div className="dashboard-form-actions dashboard-form-field-wide">
          <button className="dashboard-primary-button" type="submit" disabled={submitting}>{submitting ? "Posting..." : "Post Job"}</button>
        </div>
      </form>
    </section>
  )
}

function JobsMarketplaceSection() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [selectedJob, setSelectedJob] = useState(null)
  const [applyingJobId, setApplyingJobId] = useState("")

  const loadJobs = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await fetchJobs()
      setJobs(unwrapList(response).filter((job) => (job?.status || "open").toLowerCase() === "open"))
    } catch (loadError) {
      console.error("Failed to fetch jobs:", loadError)
      setError("Failed to load jobs marketplace.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  const handleApply = async (formData) => {
    const jobId = getJobId(selectedJob)
    if (!jobId) return
    setApplyingJobId(jobId)
    setMessage("")
    try {
      await applyToJob(jobId, formData)
      setMessage("Application submitted successfully.")
      setSelectedJob(null)
    } catch (applyError) {
      console.error("Failed to apply:", applyError)
      setMessage(applyError?.response?.data?.message || "Failed to submit your application.")
    } finally {
      setApplyingJobId("")
    }
  }

  if (loading) return <div className="dashboard-section-card">Loading jobs marketplace...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Open Work</p>
          <h2>Job Marketplace</h2>
        </div>
        <button className="dashboard-secondary-button" type="button" onClick={loadJobs}>Refresh</button>
      </div>
      {error && <div className="dashboard-feedback error">{error}</div>}
      {message && <div className="dashboard-feedback success">{message}</div>}
      {jobs.length === 0 ? (
        <div className="dashboard-empty-state">No open jobs are available. Matched jobs are removed from the marketplace automatically.</div>
      ) : (
        <div className="dashboard-card-grid">
          {jobs.map((job) => (
            <article className="dashboard-data-card" key={getJobId(job) || job.title}>
              <div className="dashboard-data-card-top">
                <h3>{job.title || "Untitled Job"}</h3>
                <span className="dashboard-pill">{job.budget ?? "Not specified"}</span>
              </div>
              <p>{job.description || "No description available."}</p>
              <div className="dashboard-meta-row">
                <strong>Posted by</strong>
                <span>{job?.createdBy?.fullName || job?.createdBy?.username || "Unknown hirer"}</span>
              </div>
              <div className="dashboard-tag-row">
                {normalizeSkills(job.requiredSkills).map((skill, index) => <span className="dashboard-tag" key={`${skill}-${index}`}>{skill}</span>)}
              </div>
              <button className="dashboard-primary-button" type="button" onClick={() => setSelectedJob(job)} disabled={applyingJobId === getJobId(job)}>
                {applyingJobId === getJobId(job) ? "Applying..." : "Apply"}
              </button>
            </article>
          ))}
        </div>
      )}
      <ApplyJobModal job={selectedJob} isSubmitting={applyingJobId === getJobId(selectedJob)} onClose={() => setSelectedJob(null)} onSubmit={handleApply} />
    </section>
  )
}

function MyJobsSection() {
  const [jobs, setJobs] = useState([])
  const [applicantsByJob, setApplicantsByJob] = useState({})
  const [loading, setLoading] = useState(true)
  const [expandedJobId, setExpandedJobId] = useState("")
  const [selectingApplicationId, setSelectingApplicationId] = useState("")
  const [completingJobId, setCompletingJobId] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const loadMyJobs = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const jobsResponse = await fetchMyPostedJobs()
      const myJobs = unwrapList(jobsResponse)
      setJobs(myJobs)
      const applicantPairs = await Promise.all(
        myJobs.map(async (job) => {
          const jobId = getJobId(job)
          try {
            const applicationsResponse = await fetchApplicationsForJob(jobId)
            return [jobId, unwrapList(applicationsResponse)]
          } catch (applicationsError) {
            console.error(`Failed to load applicants for ${jobId}:`, applicationsError)
            return [jobId, []]
          }
        })
      )
      setApplicantsByJob(Object.fromEntries(applicantPairs))
    } catch (loadError) {
      console.error("Failed to load posted jobs:", loadError)
      setError("Failed to load your posted jobs.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMyJobs()
  }, [loadMyJobs])

  const handleSelectApplicant = async (jobId, applicationId) => {
    setSelectingApplicationId(applicationId)
    setMessage("")
    setError("")
    try {
      await selectApplicantForJob(jobId, applicationId)
      setMessage("Applicant selected successfully.")
      await loadMyJobs()
      setExpandedJobId(jobId)
    } catch (selectionError) {
      console.error("Failed to select applicant:", selectionError)
      setError(selectionError?.response?.data?.message || "Failed to select applicant.")
    } finally {
      setSelectingApplicationId("")
    }
  }

  const handleMarkCompleted = async (jobId) => {
    setCompletingJobId(jobId)
    setMessage("")
    setError("")
    try {
      await markJobAsCompleted(jobId)
      setMessage("Job marked as completed.")
      await loadMyJobs()
    } catch (completionError) {
      console.error("Failed to mark job completed:", completionError)
      setError(completionError?.response?.data?.message || "Failed to mark job completed.")
    } finally {
      setCompletingJobId("")
    }
  }

  if (loading) return <div className="dashboard-section-card">Loading your posted jobs...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Hiring Flow</p>
          <h2>My Jobs</h2>
        </div>
        <button className="dashboard-secondary-button" type="button" onClick={loadMyJobs}>Refresh</button>
      </div>
      {message && <div className="dashboard-feedback success">{message}</div>}
      {error && <div className="dashboard-feedback error">{error}</div>}
      {jobs.length === 0 ? (
        <div className="dashboard-empty-state">You have not posted any jobs yet.</div>
      ) : (
        <div className="dashboard-list">
          {jobs.map((job) => {
            const jobId = getJobId(job)
            const applicants = applicantsByJob[jobId] || []
            const status = (job?.status || "unknown").toLowerCase()
            const isExpanded = expandedJobId === jobId
            return (
              <article className="dashboard-list-card" key={jobId || job.title}>
                <div className="dashboard-data-card-top">
                  <div>
                    <h3>{job.title || "Untitled Job"}</h3>
                    <p className="dashboard-muted-text">{job.description || "No description available."}</p>
                  </div>
                  <span className={`dashboard-status-chip ${getStatusClassName(status)}`}>{formatStatusLabel(status)}</span>
                </div>
                <div className="dashboard-meta-grid">
                  <div><strong>Budget</strong><span>{job.budget ?? "Not specified"}</span></div>
                  <div><strong>Required skills</strong><span>{normalizeSkills(job.requiredSkills).join(", ") || "Not specified"}</span></div>
                  <div><strong>Applicants</strong><span>{applicants.length}</span></div>
                </div>
                <div className="dashboard-inline-actions">
                  <button className="dashboard-secondary-button" type="button" onClick={() => setExpandedJobId(isExpanded ? "" : jobId)}>{isExpanded ? "Hide Applicants" : "View Applicants"}</button>
                  {status === "matched" && (
                    <button className="dashboard-primary-button" type="button" onClick={() => handleMarkCompleted(jobId)} disabled={completingJobId === jobId}>
                      {completingJobId === jobId ? "Updating..." : "Mark as Completed"}
                    </button>
                  )}
                </div>
                {isExpanded && (
                  <div className="dashboard-applicants-list">
                    {applicants.length === 0 ? (
                      <div className="dashboard-empty-inline">No applicants yet.</div>
                    ) : (
                      applicants.map((application) => {
                        const applicant = application?.applicantId || {}
                        const applicantSkills = normalizeSkills(applicant.skills)
                        const applicationId = application?._id || applicant?._id
                        return (
                          <div className="dashboard-applicant-card" key={applicationId}>
                            <div className="dashboard-applicant-head">
                              {applicant.profilePicture ? (
                                <img src={toAssetUrl(applicant.profilePicture)} alt={applicant.fullName || applicant.username || "Applicant"} className="dashboard-avatar-sm" />
                              ) : (
                                <div className="dashboard-avatar-sm fallback">{(applicant.fullName || applicant.username || "U").charAt(0).toUpperCase()}</div>
                              )}
                              <div>
                                <strong>{applicant.fullName || applicant.username || "Unknown applicant"}</strong>
                                <p className="dashboard-muted-text">Proposed amount: {application?.amountProposed ?? "Not provided"}</p>
                              </div>
                            </div>
                            <div className="dashboard-tag-row">
                              {applicantSkills.map((skill, index) => <span className="dashboard-tag" key={`${skill}-${index}`}>{skill}</span>)}
                            </div>
                            {status === "open" ? (
                              <button className="dashboard-primary-button" type="button" onClick={() => handleSelectApplicant(jobId, application?._id)} disabled={selectingApplicationId === application?._id}>
                                {selectingApplicationId === application?._id ? "Selecting..." : "Select Applicant"}
                              </button>
                            ) : (
                              <span className="dashboard-muted-label">Selection closed</span>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function MyApplicationsSection() {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadApplications = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await fetchMyApplications()
      setApplications(
        unwrapList(response).filter(
          (application) => (application?.jobId?.status || "").toLowerCase() === "open"
        )
      )
    } catch (loadError) {
      console.error("Failed to load applications:", loadError)
      setError("Failed to load your applications.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadApplications()
  }, [loadApplications])

  if (loading) return <div className="dashboard-section-card">Loading your applications...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Applied Work</p>
          <h2>My Applications</h2>
        </div>
        <button className="dashboard-secondary-button" type="button" onClick={loadApplications}>Refresh</button>
      </div>
      {error && <div className="dashboard-feedback error">{error}</div>}
      {applications.length === 0 ? (
        <div className="dashboard-empty-state">No open applications found.</div>
      ) : (
        <div className="dashboard-card-grid">
          {applications.map((application) => {
            const status = (application?.jobId?.status || "unknown").toLowerCase()
            return (
              <article className="dashboard-data-card" key={application?._id || getJobId(application)}>
                <div className="dashboard-data-card-top">
                  <h3>{application?.jobId?.title || "Untitled Job"}</h3>
                  <span className={`dashboard-status-chip ${getStatusClassName(status)}`}>{formatStatusLabel(status)}</span>
                </div>
                <p>{application?.jobId?.description || "No description available."}</p>
                <div className="dashboard-meta-grid compact">
                  <div><strong>Budget</strong><span>{application?.jobId?.budget ?? "Not specified"}</span></div>
                  <div><strong>Your quote</strong><span>{application?.amountProposed ?? "Not provided"}</span></div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function ActiveJobsSection() {
  const [matchedApplications, setMatchedApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadMatchedApplications = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await fetchMyApplications()
      setMatchedApplications(
        unwrapList(response).filter((application) => (application?.jobId?.status || "").toLowerCase() === "matched")
      )
    } catch (loadError) {
      console.error("Failed to load active jobs:", loadError)
      setError("Failed to load active jobs.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMatchedApplications()
  }, [loadMatchedApplications])

  if (loading) return <div className="dashboard-section-card">Loading active jobs...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Matched Work</p>
          <h2>Active Jobs</h2>
        </div>
        <button className="dashboard-secondary-button" type="button" onClick={loadMatchedApplications}>Refresh</button>
      </div>
      {error && <div className="dashboard-feedback error">{error}</div>}
      {matchedApplications.length === 0 ? (
        <div className="dashboard-empty-state">No matched jobs are active for your applications yet.</div>
      ) : (
        <div className="dashboard-card-grid">
          {matchedApplications.map((application) => (
            <article className="dashboard-data-card" key={application?._id || getJobId(application)}>
              <div className="dashboard-data-card-top">
                <h3>{application?.jobId?.title || "Untitled Job"}</h3>
                <span className="dashboard-status-chip status-matched">Matched</span>
              </div>
              <p>{application?.jobId?.description || "No description available."}</p>
              <div className="dashboard-meta-grid compact">
                <div><strong>Budget</strong><span>{application?.jobId?.budget ?? "Not specified"}</span></div>
                <div><strong>Your quote</strong><span>{application?.amountProposed ?? "Not provided"}</span></div>
                <div><strong>Matched on</strong><span>{formatDate(application?.updatedAt || application?.createdAt)}</span></div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function HistorySection({ user }) {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await fetchCompletedDealsHistory()
      setHistory(unwrapList(response))
    } catch (loadError) {
      console.error("Failed to load history:", loadError)
      setError("Failed to load completed deals history.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  if (loading) return <div className="dashboard-section-card">Loading history...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Deals</p>
          <h2>History</h2>
        </div>
        <button className="dashboard-secondary-button" type="button" onClick={loadHistory}>Refresh</button>
      </div>
      {error && <div className="dashboard-feedback error">{error}</div>}
      {history.length === 0 ? (
        <div className="dashboard-empty-state">No completed deals found yet.</div>
      ) : (
        <div className="dashboard-list">
          {history.map((deal) => {
            const isClient = deal?.clientId?._id === user?._id
            const counterpart = isClient ? deal?.freelancerId : deal?.clientId
            const counterpartRole = isClient ? "Worker" : "Client"
            return (
              <article className="dashboard-list-card" key={deal?._id || getJobId(deal?.jobId)}>
                <div className="dashboard-data-card-top">
                  <div>
                    <h3>{deal?.jobId?.title || "Completed Job"}</h3>
                    <p className="dashboard-muted-text">{deal?.jobId?.description || "No description available."}</p>
                  </div>
                  <span className="dashboard-status-chip status-done">Completed</span>
                </div>
                <div className="dashboard-meta-grid">
                  <div><strong>{counterpartRole}</strong><span>{counterpart?.fullName || counterpart?.username || "Unknown user"}</span></div>
                  <div><strong>Agreed budget</strong><span>{deal?.agreedBudget ?? "Not specified"}</span></div>
                  <div><strong>Completed on</strong><span>{formatDate(deal?.updatedAt)}</span></div>
                </div>
                <div className="dashboard-tag-row">
                  {normalizeSkills(deal?.jobId?.requiredSkills).map((skill, index) => <span className="dashboard-tag" key={`${skill}-${index}`}>{skill}</span>)}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function ProfileSection({ user, onUserChange }) {
  const [profile, setProfile] = useState(user)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [newSkill, setNewSkill] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" })

  const syncProfile = useCallback((nextUser) => {
    setProfile(nextUser)
    if (nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser))
      onUserChange?.(nextUser)
    }
  }, [onUserChange])

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true)
      setError("")
      try {
        const response = await fetchCurrentUser()
        const currentUser = response?.data?.data
        if (!currentUser) throw new Error("Current user payload missing")
        syncProfile(currentUser)
      } catch (loadError) {
        console.error("Failed to fetch current user:", loadError)
        setError("Showing saved profile data. Live refresh failed.")
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [syncProfile])

  useEffect(() => {
    setProfile(user)
  }, [user])

  const displaySkills = useMemo(() => normalizeSkills(profile?.skills), [profile?.skills])

  const handleAddSkill = async () => {
    const skill = newSkill.trim()
    if (!skill) {
      setError("Enter a skill before adding it.")
      return
    }
    setSaving(true)
    setMessage("")
    setError("")
    try {
      const response = await addUserSkill(skill)
      const nextSkills = Array.isArray(response?.data?.skills) ? response.data.skills : []
      syncProfile({ ...profile, skills: nextSkills })
      setNewSkill("")
      setMessage("Skill added successfully.")
    } catch (saveError) {
      console.error("Failed to add skill:", saveError)
      setError(saveError?.response?.data?.message || "Failed to add skill.")
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    setMessage("")
    setError("")
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setError("All password fields are required.")
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New password and confirm password do not match.")
      return
    }
    setChangingPassword(true)
    try {
      const response = await changeUserPassword(passwordForm)
      setMessage(response?.data?.message || "Password changed successfully.")
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
    } catch (changeError) {
      console.error("Failed to change password:", changeError)
      setError(changeError?.response?.data?.message || "Failed to change password.")
    } finally {
      setChangingPassword(false)
    }
  }

  if (loading && !profile) return <div className="dashboard-section-card">Loading profile...</div>

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-section-eyebrow">Account</p>
          <h2>Profile</h2>
        </div>
      </div>
      {message && <div className="dashboard-feedback success">{message}</div>}
      {error && <div className="dashboard-feedback error">{error}</div>}
      <div className="dashboard-profile-layout">
        <aside className="dashboard-profile-summary">
          {profile?.profilePicture ? <img src={toAssetUrl(profile.profilePicture)} alt={profile?.fullName || profile?.username || "Profile"} className="dashboard-profile-image" /> : <div className="dashboard-profile-image fallback">{(profile?.fullName || profile?.username || "U").charAt(0).toUpperCase()}</div>}
          <h3>{profile?.fullName || "Not set"}</h3>
          <p>@{profile?.username || "Not set"}</p>
          <div className="dashboard-tag-row">
            {displaySkills.map((skill, index) => <span className="dashboard-tag" key={`${skill}-${index}`}>{skill}</span>)}
          </div>
        </aside>
        <div className="dashboard-profile-details">
          <div className="dashboard-meta-grid">
            <div><strong>Email</strong><span>{profile?.email || "Not set"}</span></div>
            <div><strong>Phone</strong><span>{profile?.phoneNumber || "Not set"}</span></div>
            <div><strong>Username</strong><span>@{profile?.username || "Not set"}</span></div>
            <div><strong>Skills count</strong><span>{displaySkills.length}</span></div>
          </div>
          <div className="dashboard-inline-panel">
            <label className="dashboard-form-field">
              <span>Add skill</span>
              <input type="text" value={newSkill} onChange={(event) => setNewSkill(event.target.value)} placeholder="e.g. electrician" disabled={saving} />
            </label>
            <button className="dashboard-primary-button" type="button" onClick={handleAddSkill} disabled={saving}>{saving ? "Saving..." : "Add Skill"}</button>
          </div>
          <form className="dashboard-form-grid" onSubmit={handleChangePassword}>
            <label className="dashboard-form-field">
              <span>Current password</span>
              <input type="password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))} disabled={changingPassword} />
            </label>
            <label className="dashboard-form-field">
              <span>New password</span>
              <input type="password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))} disabled={changingPassword} />
            </label>
            <label className="dashboard-form-field dashboard-form-field-wide">
              <span>Confirm new password</span>
              <input type="password" value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))} disabled={changingPassword} />
            </label>
            <div className="dashboard-form-actions dashboard-form-field-wide">
              <button className="dashboard-primary-button" type="submit" disabled={changingPassword}>{changingPassword ? "Updating..." : "Change Password"}</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}

export const DASHBOARD_SECTIONS = {
  overview: { label: "Dashboard", component: OverviewSection },
  postJob: { label: "Post Job", component: PostJobSection },
  marketplace: { label: "Job Marketplace", component: JobsMarketplaceSection },
  myJobs: { label: "My Jobs", component: MyJobsSection },
  activeJobs: { label: "Active Jobs", component: ActiveJobsSection },
  applications: { label: "My Applications", component: MyApplicationsSection },
  history: { label: "History", component: HistorySection },
  profile: { label: "Profile", component: ProfileSection },
}
