import { useEffect, useRef, useState } from "react"
import {
  chatWithAssistant,
  startAutomatedCall,
  startBestSkillMatchCall,
  startSkillMatchedCalls,
} from "../services/api"
import "./DashboardAiChatbox.css"

const quickPrompts = [
  'Post job "Electrician for shop wiring" skills: electrical, wiring budget 3000',
  'Find plumbers near Bengaluru with emergency repair skills under 2500',
  'How do payouts work on TamTam and where can I see my applications?',
]

const getResultData = (payload) => payload?.data?.data || payload?.data || null

function DashboardAiChatbox() {
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text:
        "You are an intelligent AI assistant integrated with the TamTam job marketplace. I understand informal requests and will extract job titles, skills, budgets, locations, or descriptions whenever you want to post a job, apply, search workers, or match workers so the backend can take the right action. Ask general TamTam questions conversationally and I will reply with helpful context instead of triggering an action.",
      data: null,
    },
  ])
  const [input, setInput] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [assistantState, setAssistantState] = useState(null)
  const [callingWorkerId, setCallingWorkerId] = useState("")
  const [callingJobId, setCallingJobId] = useState("")
  const [callingAllJobId, setCallingAllJobId] = useState("")
  const [listening, setListening] = useState(false)
  const messagesEndRef = useRef(null)
  const recognitionRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition || null

    if (!SpeechRecognition) {
      return undefined
    }

    const recognition = new SpeechRecognition()
    recognition.lang = "en-US"
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ""
      setInput((currentValue) =>
        currentValue ? `${currentValue} ${transcript}`.trim() : transcript.trim()
      )
    }

    recognitionRef.current = recognition

    return () => {
      recognition.stop()
    }
  }, [])

  const appendAssistantMessage = (text, data = null) => {
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        text,
        data,
      },
    ])
  }

  const handleSend = async (messageText) => {
    const trimmedMessage = messageText.trim()
    if (!trimmedMessage || submitting) {
      return
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `${Date.now()}-user`,
        role: "user",
        text: trimmedMessage,
        data: null,
      },
    ])
    setInput("")
    setSubmitting(true)

    try {
      const response = await chatWithAssistant({
        message: trimmedMessage,
        context: assistantState,
      })
      const result = getResultData(response)
      setAssistantState(result?.state || null)
      appendAssistantMessage(result?.reply || "I could not complete that request.", result?.data || null)
    } catch (error) {
      appendAssistantMessage(
        error?.response?.data?.message || "The assistant request failed. Please try again."
      )
    } finally {
      setSubmitting(false)
    }
  }

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      appendAssistantMessage("Voice input is not available in this browser.")
      return
    }

    if (listening) {
      recognitionRef.current.stop()
      return
    }

    recognitionRef.current.start()
  }

  const handleAutomatedCall = async (candidate, job) => {
    if (!candidate?.phoneNumber || !candidate?.voiceScript) {
      appendAssistantMessage("This worker is missing a phone number or call script.")
      return
    }

    setCallingWorkerId(candidate.id)

    try {
      const response = await startAutomatedCall({
        to: candidate.phoneNumber,
        workerName: candidate.name,
        jobTitle: job?.title || "",
        script: candidate.voiceScript,
      })
      const callData = getResultData(response)
      appendAssistantMessage(
        `Twilio call started for ${candidate.name}. Status: ${callData?.status || "queued"}.`
      )
    } catch (error) {
      appendAssistantMessage(
        error?.response?.data?.message || "Failed to start the Twilio automated call."
      )
    } finally {
      setCallingWorkerId("")
    }
  }

  const openDialer = (phoneNumber) => {
    if (!phoneNumber) {
      appendAssistantMessage("This worker does not have a phone number available.")
      return
    }

    window.open(`tel:${phoneNumber}`, "_self")
  }

  const handleBestSkillMatchCall = async (job) => {
    const jobId = job?.id
    if (!jobId) {
      appendAssistantMessage("No job was available for skill-based calling.")
      return
    }

    setCallingJobId(jobId)

    try {
      const response = await startBestSkillMatchCall({ jobId })
      const callData = getResultData(response)
      appendAssistantMessage(
        `Twilio call started for the best skill match on ${job.title}. Status: ${callData?.status || "queued"}.`
      )
    } catch (error) {
      appendAssistantMessage(
        error?.response?.data?.message || "Failed to start the best skill-match call."
      )
    } finally {
      setCallingJobId("")
    }
  }

  const handleAllSkillMatchedCalls = async (job) => {
    const jobId = job?.id
    if (!jobId) {
      appendAssistantMessage("No job was available for calling skill-matched workers.")
      return
    }

    setCallingAllJobId(jobId)

    try {
      const response = await startSkillMatchedCalls({ jobId })
      const callData = getResultData(response)
      appendAssistantMessage(
        `Started ${callData?.calls?.length || 0} automated calls for workers whose profile skills match ${job.title}.`
      )
    } catch (error) {
      appendAssistantMessage(
        error?.response?.data?.message || "Failed to start automated calls for skill-matched workers."
      )
    } finally {
      setCallingAllJobId("")
    }
  }

  return (
    <section className="dashboard-ai-chatbox">
      <div className="dashboard-ai-header">
        <div>
          <p className="dashboard-ai-kicker">AI Operations Desk</p>
          <h2>TAMTAM Assistant</h2>
        </div>
        <span className="dashboard-ai-badge">Free tools</span>
      </div>

      <div className="dashboard-ai-prompts">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="dashboard-ai-prompt"
            onClick={() => handleSend(prompt)}
            disabled={submitting}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="dashboard-ai-messages">
        {messages.map((message) => {
          const profile = message.data?.profile
          return (
            <div
              key={message.id}
              className={`dashboard-ai-message dashboard-ai-message-${message.role}`}
            >
              <p>{message.text}</p>

              {profile && (
                <article className="dashboard-ai-profile-card">
                  <div className="dashboard-ai-profile-avatar">
                    {profile.profilePicture ? (
                      <img
                        src={profile.profilePicture}
                        alt={profile.name || "Matched worker"}
                      />
                    ) : (
                      <span>
                        {(profile.name || profile.username || "W").charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="dashboard-ai-profile-details">
                    <div className="dashboard-ai-profile-header">
                      <div>
                        <h3>{profile.name || "Matched worker"}</h3>
                        <p>{profile.username ? `@${profile.username}` : "Worker profile"}</p>
                      </div>
                      <span className="dashboard-ai-profile-score">
                        {Math.round((profile.score || 0) * 100)}% match
                      </span>
                    </div>
                    {profile.skills?.length ? (
                      <p className="dashboard-ai-profile-skills">
                        Skills: {profile.skills.join(", ")}
                      </p>
                    ) : (
                      <p className="dashboard-ai-profile-skills">Skills: Not listed</p>
                    )}
                    {profile.matchedSkills?.length > 0 && (
                      <p className="dashboard-ai-profile-skills">
                        Matched: {profile.matchedSkills.join(", ")}
                      </p>
                    )}
                    {profile.phoneNumber && (
                      <p className="dashboard-ai-profile-contact">
                        Phone: {profile.phoneNumber}
                      </p>
                    )}
                  </div>
                </article>
              )}

              {Array.isArray(message.data?.candidates) && message.data.candidates.length > 0 && (
                <div className="dashboard-ai-candidates">
                  {message.data?.job && (
                    <div className="dashboard-ai-skill-call-actions">
                      <button
                        type="button"
                        className="dashboard-ai-skill-call-button"
                        onClick={() => handleBestSkillMatchCall(message.data.job)}
                        disabled={callingJobId === message.data.job.id}
                      >
                        {callingJobId === message.data.job.id
                          ? "Calling best skill match..."
                          : "Call best skill match"}
                      </button>
                      <button
                        type="button"
                        className="dashboard-ai-skill-call-button secondary"
                        onClick={() => handleAllSkillMatchedCalls(message.data.job)}
                        disabled={callingAllJobId === message.data.job.id}
                      >
                        {callingAllJobId === message.data.job.id
                          ? "Calling skill matches..."
                          : "Auto-call all skill matches"}
                      </button>
                    </div>
                  )}
                  {message.data.candidates.map((candidate) => (
                    <article className="dashboard-ai-candidate" key={candidate.id}>
                      <div>
                        <h3>{candidate.name}</h3>
                        <p>{candidate.username ? `@${candidate.username}` : "Matched worker"}</p>
                      </div>
                      <span className="dashboard-ai-score">
                        {Math.round((candidate.score || 0) * 100)}% match
                      </span>
                      <p className="dashboard-ai-skills">
                        Skills: {candidate.skills?.length ? candidate.skills.join(", ") : "Not listed"}
                      </p>
                      {candidate.matchedSkills?.length > 0 && (
                        <p className="dashboard-ai-skills">
                          Matched profile skills: {candidate.matchedSkills.join(", ")}
                        </p>
                      )}
                      <div className="dashboard-ai-candidate-actions">
                        <button
                          type="button"
                          onClick={() => handleAutomatedCall(candidate, message.data?.job)}
                          disabled={callingWorkerId === candidate.id}
                        >
                          {callingWorkerId === candidate.id ? "Calling..." : "Start automated call"}
                        </button>
                        <button type="button" onClick={() => openDialer(candidate.phoneNumber)}>
                          Call {candidate.phoneNumber || "worker"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {Array.isArray(message.data) && message.data.length > 0 && (
                <div className="dashboard-ai-job-list">
                  {message.data.slice(0, 5).map((job) => (
                    <article className="dashboard-ai-job-item" key={job.id}>
                      <div>
                        <h3>{job.title}</h3>
                        <p>{job.requiredSkills?.join(", ") || "No skills listed"}</p>
                      </div>
                      <span>{job.status}</span>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )
        })}
        {submitting && (
          <div className="dashboard-ai-message dashboard-ai-message-assistant">
            <p>Working on that request...</p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        className="dashboard-ai-input-row"
        onSubmit={(event) => {
          event.preventDefault()
          handleSend(input)
        }}
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Try: Need someone to fix shop wiring this weekend for around 3000"
          rows={3}
        />
        <div className="dashboard-ai-controls">
          <button type="button" onClick={toggleVoiceInput} className="dashboard-ai-ghost-button">
            {listening ? "Stop mic" : "Voice input"}
          </button>
          <button type="submit" disabled={submitting || !input.trim()}>
            {submitting ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </section>
  )
}

export default DashboardAiChatbox
