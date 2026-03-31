import { Application } from "../models/applications.models.js";
import { Job } from "../models/job.models.js";
import { User } from "../models/user.models.js";
import {
  extractNormalizedSkillsFromText,
  mergeSkills,
  normalizeSkills,
} from "../utils/skills.js";

const escapeRegex = (value = "") => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const JOB_ROLE_KEYWORDS = [
  "plumber",
  "electrician",
  "carpenter",
  "painter",
  "cleaner",
  "driver",
  "delivery boy",
  "delivery executive",
  "helper",
  "mechanic",
  "cook",
  "gardener",
  "welder",
  "mason",
  "security guard",
  "housekeeper",
  "tailor",
  "technician",
];

const POST_INTENT_HINTS = [
  "need",
  "need someone",
  "need a",
  "need an",
  "hire",
  "hiring",
  "looking for",
  "searching for",
  "want someone",
  "want a",
  "want an",
  "require",
  "required",
  "post job",
  "create job",
];

const APPLY_INTENT_HINTS = [
  "apply",
  "applying",
  "i can do",
  "i can work",
  "i am available",
  "available for",
  "bid",
  "quote",
  "offer",
  "proposal",
  "take this job",
  "interested in this job",
];

const MATCH_INTENT_HINTS = [
  "match worker",
  "match workers",
  "find worker",
  "find workers",
  "find person",
  "find someone",
  "find people",
  "shortlist",
  "automated call",
  "call worker",
  "call workers",
  "start call",
  "start calling",
];

const SHOW_JOBS_INTENT_HINTS = [
  "show my jobs",
  "my jobs",
  "list my jobs",
  "jobs i posted",
  "posted jobs",
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "for",
  "to",
  "with",
  "my",
  "our",
  "someone",
  "person",
  "worker",
  "job",
  "work",
  "this",
  "that",
  "need",
  "want",
  "hire",
  "looking",
  "searching",
  "please",
  "urgent",
]);

const titleCase = (value = "") =>
  value
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const parseNumericAmount = (rawValue = "", suffix = "") => {
  if (!rawValue) {
    return null;
  }

  let amount = Number.parseFloat(`${rawValue}`.replace(/,/g, ""));
  if (Number.isNaN(amount)) {
    return null;
  }

  const normalizedSuffix = `${suffix}`.toLowerCase();
  if (normalizedSuffix === "k") {
    amount *= 1000;
  }
  if (normalizedSuffix === "l" || normalizedSuffix === "lac" || normalizedSuffix === "lakh") {
    amount *= 100000;
  }

  return amount;
};

const extractBudget = (message) => {
  const budgetMatch = message.match(
    /(?:rs\.?|inr|\$)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s*(k|l|lac|lakh))?/i
  );
  if (!budgetMatch) {
    return null;
  }

  return parseNumericAmount(budgetMatch[1], budgetMatch[2]);
};

const extractQuotedValue = (message) => {
  const quotedMatch = message.match(/"([^"]+)"|'([^']+)'/);
  return quotedMatch?.[1] || quotedMatch?.[2] || "";
};

const extractSkills = (message) => {
  const explicitSkills = message.match(/skills?\s*[:\-]\s*([a-z0-9,\s]+)/i);
  if (explicitSkills?.[1]) {
    return mergeSkills(explicitSkills[1], extractNormalizedSkillsFromText(explicitSkills[1]));
  }

  const withSkills = message.match(/(?:with|for|need|match|call)\s+skills?\s+([a-z0-9,\s]+)/i);
  if (withSkills?.[1]) {
    return mergeSkills(withSkills[1], extractNormalizedSkillsFromText(withSkills[1]));
  }

  return extractNormalizedSkillsFromText(message);
};

const extractAmountNearKeywords = (message, keywords = []) => {
  for (const keyword of keywords) {
    const pattern = new RegExp(
      `${keyword}\\s*(?:is|of|for|around|about|under|near|up to)?\\s*(?:rs\\.?|inr|\\$)?\\s*(\\d+(?:,\\d{3})*(?:\\.\\d+)?)(?:\\s*(k|l|lac|lakh))?`,
      "i"
    );
    const match = message.match(pattern);
    if (match?.[1]) {
      return parseNumericAmount(match[1], match[2]);
    }
  }

  return null;
};

const extractAnyAmount = (message) => {
  const match = message.match(
    /(?:rs\.?|inr|\$)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s*(k|l|lac|lakh))?/i
  );
  if (!match?.[1]) {
    return null;
  }

  return parseNumericAmount(match[1], match[2]);
};

const cleanTitleFragment = (value = "") =>
  value
    .replace(/\b(?:please|urgent|today|tomorrow|quickly|asap|weekend|next week|this week)\b/gi, "")
    .replace(/\b(?:budget|payment|pay|salary|amount|skills?)\b.*$/i, "")
    .replace(/[,:-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

const inferTitleFromRole = (message) => {
  const lowerMessage = message.toLowerCase();
  const role = JOB_ROLE_KEYWORDS.find((item) => lowerMessage.includes(item));
  if (!role) {
    return "";
  }

  const contextMatch = message.match(
    new RegExp(`${role}(?:\\s+(?:for|to|with|who can)\\s+([^,.]+))?`, "i")
  );
  const context = cleanTitleFragment(contextMatch?.[1] || "");

  if (!context) {
    return titleCase(role);
  }

  return titleCase(`${role} for ${context}`);
};

const inferTitleFromMessage = (message, intent) => {
  const quotedValue = extractQuotedValue(message);
  if (quotedValue) {
    return quotedValue.trim();
  }

  const normalizedMessage = message.replace(/\s+/g, " ").trim();
  const jobPattern = normalizedMessage.match(
    /(?:need|hire|want|looking for|searching for|post|create|apply(?:ing)?(?: to)?|bid(?:ding)? on|match workers for)\s+(?:an?\s+)?([^,.]+?)(?:\s+(?:with|for|at|around|budget|payment|pay|skills?)\b|$)/i
  );

  if (jobPattern?.[1]) {
    return cleanTitleFragment(jobPattern[1]);
  }

  if (intent === "post_job") {
    return inferTitleFromRole(message);
  }

  return "";
};

const inferTitleFromSkills = (skills = []) => {
  if (!skills.length) {
    return "";
  }

  return `i want ${skills.join(", ")}`;
};

const inferTitleFromTokens = (message) => {
  const sanitized = message
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !STOP_WORDS.has(token));

  if (!sanitized.length) {
    return "";
  }

  return titleCase(sanitized.slice(0, 5).join(" "));
};

const hasAnyPhrase = (value, phrases) => phrases.some((phrase) => value.includes(phrase));

const inferIntentHeuristically = (message) => {
  const lowerMessage = message.toLowerCase();
  const detectedSkills = extractSkills(message);
  const anyAmount = extractAnyAmount(message);

  if (hasAnyPhrase(lowerMessage, MATCH_INTENT_HINTS)) {
    return "match_workers";
  }

  if (hasAnyPhrase(lowerMessage, SHOW_JOBS_INTENT_HINTS)) {
    return "show_my_jobs";
  }

  if (hasAnyPhrase(lowerMessage, APPLY_INTENT_HINTS)) {
    return "apply_job";
  }

  if (hasAnyPhrase(lowerMessage, POST_INTENT_HINTS)) {
    return "post_job";
  }

  if (detectedSkills.length > 0 && anyAmount && /(need|want|looking|searching|hire|required)/i.test(lowerMessage)) {
    return "post_job";
  }

  if (detectedSkills.length > 0 && anyAmount && /(available|can do|can work|interested|apply|bid|quote|offer)/i.test(lowerMessage)) {
    return "apply_job";
  }

  if (/(workers?|candidates?|people?|persons?|person|someone)/i.test(lowerMessage) && /(for|against|match|find)/i.test(lowerMessage)) {
    return "match_workers";
  }

  return "help";
};

const tryParseJson = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const extractJsonObject = (value = "") => {
  const trimmedValue = value.trim();
  const directJson = tryParseJson(trimmedValue);
  if (directJson) {
    return directJson;
  }

  const startIndex = trimmedValue.indexOf("{");
  const endIndex = trimmedValue.lastIndexOf("}");
  if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
    return null;
  }

  return tryParseJson(trimmedValue.slice(startIndex, endIndex + 1));
};

const buildIntentPrompt = (message) => `You are an intent parser for a job marketplace dashboard.
Return only valid JSON.
Schema:
{
  "intent": "post_job" | "apply_job" | "show_my_jobs" | "match_workers" | "help",
  "title": string,
  "description": string,
  "budget": number | null,
  "requiredSkills": string[],
  "targetJobTitle": string,
  "amountProposed": number | null
}
Rules:
- Never add markdown fences.
- Use empty string for missing text fields.
- Use null for missing numeric fields.
- Use [] for missing requiredSkills.
- Infer targetJobTitle from the user message when applying or matching workers.
- Normalize synonymous skills to a stable list where possible, for example plumber/plumbing -> plumbing and electrician/wiring -> electrical.
- The user may write casually or incompletely. Auto-detect job title, skills, payment, and application amount from messy natural language.
User message: ${message}`;

const GENERAL_HELP_TOPICS = [
  {
    matcher: /\bpayout|payment|settlement|disburse|invoice\b/i,
    reply:
      "TamTam releases payouts once jobs are completed and approved. Visit the Payments tab on your dashboard to confirm your payout method, review settlement history, and request a manual release if needed.",
  },
  {
    matcher: /\b(application|applied|apply|status|proposal|bid)\b/i,
    reply:
      "You can view the jobs you posted and applied to inside the My Jobs section. Each listing shows its status, applicant count, and shortcuts to call or message workers, or check application updates.",
  },
  {
    matcher: /\b(post|create|publish|list)\b.*\bjob\b/i,
    reply:
      "Whenever you want to post a job, just tell me the title, required skills, budget, and any location/details you care about. I'll ask for missing pieces, confirm the draft, and post it for you.",
  },
  {
    matcher: /\b(worker|candidate|match|find|search)\b/i,
    reply:
      "Tell me what skills, budget, and job type you are looking for and I'll return the best workers, their match score, and even trigger automated calls if you want.",
  },
];

const GENERAL_HELP_FALLBACK =
  "TamTam is a job marketplace where you can post jobs, search and apply, match workers, and view posted or applied jobs. Ask me any TamTam question and I'll reply conversationally or take the right action for you.";

const getGeneralHelpReply = (message) => {
  if (!message) {
    return GENERAL_HELP_FALLBACK
  }

  for (const topic of GENERAL_HELP_TOPICS) {
    if (topic.matcher.test(message)) {
      return topic.reply
    }
  }

  return GENERAL_HELP_FALLBACK
}

const inferIntentWithOllama = async (message) => {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "llama3.2:3b";

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        stream: false,
        options: {
          temperature: 0.1,
        },
        messages: [
          {
            role: "system",
            content: buildIntentPrompt(message),
          },
        ],
      }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const content = data?.message?.content || "";
    return extractJsonObject(content);
  } catch {
    return null;
  }
};

const inferIntent = async (message) => {
  const modelResult = await inferIntentWithOllama(message);

  if (modelResult?.intent) {
    return {
      intent: modelResult.intent,
      title: modelResult.title || "",
      description: modelResult.description || "",
      budget: Number(modelResult.budget) || null,
      requiredSkills: mergeSkills(modelResult.requiredSkills, extractNormalizedSkillsFromText(message)),
      targetJobTitle: modelResult.targetJobTitle || modelResult.title || "",
      amountProposed: Number(modelResult.amountProposed) || null,
      source: "llm",
    };
  }

  const quotedValue = extractQuotedValue(message);
  const extractedAmount =
    extractAmountNearKeywords(message, ["budget", "payment", "pay", "salary", "price", "amount", "cost"]) ||
    extractAnyAmount(message);
  const requiredSkills = extractSkills(message);
  const intent = inferIntentHeuristically(message);
  const normalizedMessage = message.replace(/\s+/g, " ").trim();

  let title =
    inferTitleFromMessage(message, intent) ||
    inferTitleFromRole(message) ||
    inferTitleFromSkills(requiredSkills) ||
    inferTitleFromTokens(message) ||
    quotedValue;
  let description = normalizedMessage;
  let targetJobTitle =
    inferTitleFromMessage(message, intent) ||
    inferTitleFromRole(message) ||
    inferTitleFromSkills(requiredSkills) ||
    quotedValue;
  let budget = intent === "apply_job" ? null : extractedAmount;
  let amountProposed =
    extractAmountNearKeywords(message, ["apply", "bid", "quote", "offer", "propose", "proposal", "charge", "take"]) ||
    (intent === "apply_job" ? extractedAmount : null);

  if (intent === "show_my_jobs") {
    title = "";
    targetJobTitle = "";
    budget = null;
    amountProposed = null;
  }

  if (intent === "match_workers") {
    budget = extractedAmount;
    amountProposed = null;
  }

  return {
    intent,
    title,
    description,
    budget,
    requiredSkills,
    targetJobTitle,
    amountProposed,
    source: "heuristic",
  };
};

const serializeJob = (job, extra = {}) => ({
  id: job?._id ? `${job._id}` : job?.id || "",
  title: job?.title || "",
  description: job?.description || "",
  budget: job?.budget ?? null,
  requiredSkills: normalizeSkills(job?.requiredSkills),
  status: job?.status || "open",
  ...extra,
});

const scoreCandidate = ({ jobSkills, preferredSkills, userSkills, amountProposed, jobBudget }) => {
  const requiredSkillMatches = jobSkills.filter((skill) => userSkills.includes(skill));
  const preferredSkillMatches = preferredSkills.filter((skill) => userSkills.includes(skill));
  const effectiveSkills = preferredSkills.length > 0 ? preferredSkills : jobSkills;
  const effectiveMatches = preferredSkills.length > 0 ? preferredSkillMatches : requiredSkillMatches;
  const skillScore = jobSkills.length > 0 ? requiredSkillMatches.length / jobSkills.length : 0;
  const preferredScore =
    preferredSkills.length > 0
      ? effectiveSkills.length > 0
        ? effectiveMatches.length / effectiveSkills.length
        : 0
      : skillScore;
  const budgetScore =
    typeof amountProposed === "number" && jobBudget > 0
      ? Math.max(0, 1 - Math.abs(amountProposed - jobBudget) / jobBudget)
      : 0.5;

  return Number((preferredScore * 0.75 + budgetScore * 0.25).toFixed(2));
};

const buildCandidateRecord = ({ worker, jobSkills, preferredSkills, amountProposed, jobBudget, source }) => {
  const userSkills = normalizeSkills(worker.skills);
  const matchedSkills = jobSkills.filter((skill) => userSkills.includes(skill));
  const requestedSkillMatches = preferredSkills.filter((skill) => userSkills.includes(skill));
  const score = scoreCandidate({
    jobSkills,
    preferredSkills,
    userSkills,
    amountProposed,
    jobBudget,
  });

  return {
    id: `${worker._id}`,
    name: worker.fullName || worker.username || "Unknown worker",
    username: worker.username || "",
    phoneNumber: worker.phoneNumber || "",
    profilePicture: worker.profilePicture || "",
    skills: userSkills,
    matchedSkills,
    requestedSkillMatches,
    source,
    amountProposed: amountProposed ?? null,
    score,
  };
};

const formatList = (items = []) =>
  (Array.isArray(items) ? items.filter(Boolean) : [])
    .join(", ")
    .trim()
    || "not specified";

const buildVoiceScript = ({ candidate, job }) => {
  const matchedSkills =
    candidate.requestedSkillMatches?.length > 0
      ? candidate.requestedSkillMatches
      : candidate.matchedSkills?.length > 0
      ? candidate.matchedSkills
      : candidate.skills?.length > 0
      ? candidate.skills
      : [];

  const jobTitle = job.title || "a new opportunity";
  const jobDescription = job.description || "We do not have additional description for this role.";
  const jobSkills = formatList(job.requiredSkills);
  const candidateSkills = formatList(matchedSkills);
  const jobBudget =
    typeof job.budget === "number"
      ? `₹${job.budget.toLocaleString("en-IN")}`
      : "to be discussed";

  return `Hello ${candidate.name || "there"}, this is the TAMTAM assistant calling with complete details of the job we found for you. Job title: ${jobTitle}. Description: ${jobDescription}. Skills required: ${jobSkills}. Budget: ${jobBudget}. We matched you because your profile includes ${candidateSkills}. Do you want to accept this job? Press 1 to accept and press 2 to reject. Thank you for your time.`;
};

const buildProfileSummary = (candidate) => {
  if (!candidate) {
    return null;
  }

  return {
    id: candidate.id,
    name: candidate.name,
    username: candidate.username,
    profilePicture: candidate.profilePicture,
    phoneNumber: candidate.phoneNumber,
    skills: candidate.skills,
    matchedSkills: candidate.matchedSkills,
    score: candidate.score,
  };
};

const getRankedCandidatesForJob = async ({ job, userId, preferredSkills = [] }) => {
  const jobSkills = normalizeSkills(job?.requiredSkills || preferredSkills);
  const normalizedPreferredSkills = normalizeSkills(preferredSkills);
  const applications = job?._id
    ? await Application.find({ jobId: job._id })
        .populate("applicantId", "fullName username phoneNumber skills profilePicture")
        .lean()
    : [];

  let candidates = applications
    .filter((application) => application.applicantId)
    .map((application) =>
      buildCandidateRecord({
        worker: application.applicantId,
        jobSkills,
        preferredSkills: normalizedPreferredSkills,
        amountProposed: application.amountProposed,
        jobBudget: job.budget,
        source: "application",
      })
    )
    .filter(
      (candidate) =>
        candidate.matchedSkills.length > 0 &&
        (normalizedPreferredSkills.length === 0 || candidate.requestedSkillMatches.length > 0)
    );

  if (candidates.length === 0) {
    const searchableSkills = normalizedPreferredSkills.length > 0 ? normalizedPreferredSkills : jobSkills;
    const matchedUsers = await User.find({
      _id: { $ne: userId },
      skills: { $in: searchableSkills },
    })
      .select("fullName username phoneNumber skills profilePicture")
      .limit(5)
      .lean();

    candidates = matchedUsers.map((worker) =>
      buildCandidateRecord({
        worker,
        jobSkills,
        preferredSkills: normalizedPreferredSkills,
        amountProposed: null,
        jobBudget: job.budget,
        source: "skill_match",
      })
    )
    .filter(
      (candidate) =>
        candidate.matchedSkills.length > 0 &&
        (normalizedPreferredSkills.length === 0 || candidate.requestedSkillMatches.length > 0)
    );
  }

  return candidates.sort((left, right) => right.score - left.score);
};

const buildSyntheticJobFromSkills = ({ skills = [], budget = null }) => {
  const normalizedSkills = normalizeSkills(skills);
  return {
    id: "skill-search",
    title: normalizedSkills.length ? `${titleCase(normalizedSkills.join(" "))} workers` : "Skill matched workers",
    description: normalizedSkills.length
      ? `Skill-based worker search for ${normalizedSkills.join(", ")}`
      : "Skill-based worker search",
    requiredSkills: normalizedSkills.join(", "),
    budget,
    status: "open",
  };
};

const findOpenJob = async (targetJobTitle) => {
  if (targetJobTitle) {
    return Job.findOne({
      status: "open",
      title: { $regex: escapeRegex(targetJobTitle), $options: "i" },
    }).sort({ createdAt: -1 });
  }

  return Job.findOne({ status: "open" }).sort({ createdAt: -1 });
};

const getMissingPostJobFields = ({ title, description, budget, requiredSkills }) => {
  const missingFields = [];
  if (!title) missingFields.push("title");
  if (!description) missingFields.push("description");
  if (!budget) missingFields.push("budget");
  if (!requiredSkills?.length) missingFields.push("requiredSkills");
  return missingFields;
};

const getPostJobFollowUpQuestion = (field) => {
  if (field === "title") return "What should I use as the job headline?";
  if (field === "description") return "Please describe the work in one sentence.";
  if (field === "budget") return "What is your budget for this job?";
  if (field === "requiredSkills") return "What skills are required for this job?";
  return "Please share the missing job details.";
};

const buildFollowUpState = ({ pendingAction, draft, missingFields }) => ({
  pendingAction,
  draft,
  missingFields,
});

const fillPendingPostJobDraft = ({ draft, message }) => {
  const inferred = {
    title:
      draft.title ||
      inferTitleFromMessage(message, "post_job") ||
      inferTitleFromRole(message) ||
      inferTitleFromSkills(draft.requiredSkills || extractSkills(message)),
    description: draft.description || message.replace(/\s+/g, " ").trim(),
    budget:
      draft.budget ||
      extractAmountNearKeywords(message, ["budget", "payment", "pay", "salary", "price", "amount", "cost"]) ||
      extractAnyAmount(message),
    requiredSkills:
      draft.requiredSkills?.length ? draft.requiredSkills : extractSkills(message),
  };

  return inferred;
};

const handlePostJob = async ({ intentData, user, message, context }) => {
  const initialDraft =
    context?.pendingAction === "post_job"
      ? fillPendingPostJobDraft({
          draft: context.draft || {},
          message,
        })
      : {
          title:
            intentData.title ||
            extractQuotedValue(message) ||
            inferTitleFromSkills(intentData.requiredSkills),
          description: intentData.description || message,
          budget: intentData.budget,
          requiredSkills: intentData.requiredSkills,
        };

  const title = initialDraft.title;
  const budget = initialDraft.budget;
  const requiredSkills = initialDraft.requiredSkills;
  const description = initialDraft.description;
  const missingFields = getMissingPostJobFields(initialDraft);

  if (missingFields.length > 0) {
    return {
      action: "post_job",
      success: false,
      reply: getPostJobFollowUpQuestion(missingFields[0]),
      data: null,
      state: buildFollowUpState({
        pendingAction: "post_job",
        draft: initialDraft,
        missingFields,
      }),
    };
  }

  const job = await Job.create({
    createdBy: user._id,
    title: titleCase(title.trim()),
    description: description.trim(),
    requiredSkills: requiredSkills.join(", "),
    budget,
    status: "open",
  });

  return {
    action: "post_job",
    success: true,
    reply: `Job "${job.title}" was posted with a budget of ${job.budget}.`,
    data: serializeJob(job),
    state: null,
  };
};

const handleApplyJob = async ({ intentData, user }) => {
  const job = await findOpenJob(intentData.targetJobTitle);
  if (!job) {
    return {
      action: "apply_job",
      success: false,
      reply: "I could not find an open job matching that request.",
      data: null,
      state: null,
    };
  }

  if (`${job.createdBy}` === `${user._id}`) {
    return {
      action: "apply_job",
      success: false,
      reply: "You cannot apply to your own job.",
      data: serializeJob(job),
      state: null,
    };
  }

  const existingApplication = await Application.findOne({
    jobId: job._id,
    applicantId: user._id,
  });

  if (existingApplication) {
    return {
      action: "apply_job",
      success: false,
      reply: `You already applied to "${job.title}".`,
      data: {
        job: serializeJob(job),
        applicationId: `${existingApplication._id}`,
      },
      state: null,
    };
  }

  const amountProposed = intentData.amountProposed || job.budget;
  const application = await Application.create({
    jobId: job._id,
    applicantId: user._id,
    amountProposed,
  });

  return {
    action: "apply_job",
    success: true,
    reply: `Your application for "${job.title}" was submitted at ${amountProposed}.`,
    data: {
      job: serializeJob(job),
      applicationId: `${application._id}`,
      amountProposed,
    },
    state: null,
  };
};

const handleShowMyJobs = async ({ user }) => {
  const jobs = await Job.find({ createdBy: user._id }).sort({ createdAt: -1 }).lean();
  const jobsWithCounts = await Promise.all(
    jobs.map(async (job) => {
      const applicants = await Application.countDocuments({ jobId: job._id });
      return serializeJob(job, { applicants });
    })
  );

  const summary = jobsWithCounts.length
    ? jobsWithCounts
        .slice(0, 5)
        .map((job) => `${job.title} (${job.status}, ${job.applicants} applicants)`)
        .join("; ")
    : "You have not posted any jobs yet.";

  return {
    action: "show_my_jobs",
    success: true,
    reply: summary,
    data: jobsWithCounts,
    state: null,
  };
};

const handleMatchWorkers = async ({ intentData, user }) => {
  const targetJob =
    intentData.targetJobTitle
      ? await Job.findOne({
          createdBy: user._id,
          title: { $regex: escapeRegex(intentData.targetJobTitle), $options: "i" },
        }).sort({ createdAt: -1 })
      : await Job.findOne({ createdBy: user._id }).sort({ createdAt: -1 });

  if (!targetJob) {
    const requestedSkills = normalizeSkills(intentData.requiredSkills);
    if (requestedSkills.length === 0) {
      return {
        action: "match_workers",
        success: false,
        reply: "I could not find one of your jobs to match workers against. Add a job title or specify skills like plumbing or electrical.",
        data: null,
      };
    }

    const syntheticJob = buildSyntheticJobFromSkills({
      skills: requestedSkills,
      budget: intentData.budget,
    });
    const candidates = await getRankedCandidatesForJob({
      job: syntheticJob,
      userId: user._id,
      preferredSkills: requestedSkills,
    });
    const shortlisted = candidates.slice(0, 3).map((candidate) => ({
      ...candidate,
      voiceScript: buildVoiceScript({
        candidate,
        job: serializeJob(syntheticJob),
      }),
    }));

    if (shortlisted.length === 0) {
      return {
        action: "match_workers",
        success: false,
        reply: `I could not find workers with ${requestedSkills.join(", ")} skills yet.`,
        data: {
          job: serializeJob(syntheticJob),
          requestedSkills,
          candidates: [],
        },
        state: null,
      };
    }

    const profileSummary = buildProfileSummary(shortlisted[0]);

    return {
      action: "match_workers",
      success: true,
      reply: `Top workers for ${requestedSkills.join(", ")}: ${shortlisted
        .map((candidate) => `${candidate.name} (${Math.round(candidate.score * 100)}% match)`)
        .join(", ")}.`,
      data: {
        job: serializeJob(syntheticJob),
        requestedSkills,
        candidates: shortlisted,
        profile: profileSummary,
        voiceScript: shortlisted[0].voiceScript,
      },
      state: null,
    };
  }

  const candidates = await getRankedCandidatesForJob({
    job: targetJob,
    userId: user._id,
    preferredSkills: intentData.requiredSkills,
  });
  const shortlisted = candidates.slice(0, 3).map((candidate) => ({
    ...candidate,
    voiceScript: buildVoiceScript({
      candidate,
      job: serializeJob(targetJob),
    }),
  }));

  const profileSummary = buildProfileSummary(shortlisted[0]);

  if (shortlisted.length === 0) {
    return {
      action: "match_workers",
      success: false,
      reply: `I could not find workers for "${targetJob.title}" yet.`,
      data: {
        job: serializeJob(targetJob),
        requestedSkills: normalizeSkills(intentData.requiredSkills),
        candidates: [],
      },
      state: null,
    };
  }

  return {
    action: "match_workers",
    success: true,
    reply: `Top workers for "${targetJob.title}": ${shortlisted
      .map((candidate) => `${candidate.name} (${Math.round(candidate.score * 100)}% match)`)
      .join(", ")}.`,
    data: {
      job: serializeJob(targetJob),
      requestedSkills: normalizeSkills(intentData.requiredSkills),
      candidates: shortlisted,
      profile: profileSummary,
      voiceScript: shortlisted[0].voiceScript,
    },
    state: null,
  };
};

export const findBestSkillMatchForJob = async ({ job, userId, preferredSkills = [] }) => {
  const candidates = await getRankedCandidatesForJob({ job, userId, preferredSkills });
  return candidates[0] || null;
};

export const findSkillMatchedCandidatesForJob = async ({
  job,
  userId,
  preferredSkills = [],
  minScore = 0.2,
}) => {
  const candidates = await getRankedCandidatesForJob({ job, userId, preferredSkills });
  return candidates.filter(
    (candidate) =>
      candidate.matchedSkills.length > 0 &&
      candidate.score >= minScore &&
      (normalizeSkills(preferredSkills).length === 0 || candidate.requestedSkillMatches.length > 0)
  );
};

export const handleAssistantMessage = async ({ message, user, context }) => {
  const intentData = await inferIntent(message);
  const autoCallRequested =
    /(automated call|auto call|call them|call workers|start calling|start an automated call)/i.test(message);

  if (context?.pendingAction === "post_job" || intentData.intent === "post_job") {
    return handlePostJob({ intentData, user, message, context });
  }

  const generalHelpReply = getGeneralHelpReply(message);

  if (intentData.intent === "help") {
    return {
      action: "help",
      success: true,
      reply: generalHelpReply,
      data: {
        provider: intentData.source,
      },
      state: null,
    };
  }

  if (intentData.intent === "apply_job") {
    return handleApplyJob({ intentData, user });
  }

  if (intentData.intent === "show_my_jobs") {
    return handleShowMyJobs({ user });
  }

  if (intentData.intent === "match_workers") {
    const result = await handleMatchWorkers({ intentData, user });
    return {
      ...result,
      data: {
        ...result.data,
        autoCallRequested,
      },
    };
  }

  return {
    action: "help",
    success: true,
    reply:
      'Ask me to post a job, apply for a job, show your jobs, or match workers. Example: Post job "Electrician for shop wiring" budget 3000 skills: wiring, electrician.',
    data: {
      provider: intentData.source,
    },
    state: null,
  };
};
