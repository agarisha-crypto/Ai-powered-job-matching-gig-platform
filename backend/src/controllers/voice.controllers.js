import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Job } from "../models/job.models.js";
import {
  findBestSkillMatchForJob,
  findSkillMatchedCandidatesForJob,
} from "../services/assistant.service.js";
import { placeAutomatedCall } from "../services/voice.service.js";
import { normalizeSkills } from "../utils/skills.js";

const createAutomatedCall = asyncHandler(async (req, res) => {
  const { to, workerName, jobTitle, script } = req.body;

  const call = await placeAutomatedCall({ to, workerName, jobTitle, script });

  res.status(201).json(
    new ApiResponse(
      201,
      call,
      "Automated call started"
    )
  );
});

const createBestSkillMatchCall = asyncHandler(async (req, res) => {
  const { jobId, skills } = req.body;

  if (!jobId) {
    throw new ApiError(400, "Job id is required");
  }

  const job = await Job.findOne({
    _id: jobId,
    createdBy: req.user._id,
  });

  if (!job) {
    throw new ApiError(404, "Job not found");
  }

  const bestCandidate = await findBestSkillMatchForJob({
    job,
    userId: req.user._id,
    preferredSkills: normalizeSkills(skills),
  });

  if (!bestCandidate) {
    throw new ApiError(404, "No worker with matching profile skills was found");
  }

  if (bestCandidate.matchedSkills.length === 0) {
    throw new ApiError(400, "The best worker does not have matching profile skills for this job");
  }

  req.body = {
    to: bestCandidate.phoneNumber,
    workerName: bestCandidate.name,
    jobTitle: job.title,
    script: `Hello ${bestCandidate.name}, this is the TAMTAM assistant calling about ${job.title}. We selected you because your profile skills match ${bestCandidate.requestedSkillMatches.join(", ") || bestCandidate.matchedSkills.join(", ") || bestCandidate.skills.join(", ") || "the job requirements"}. The job budget is ${job.budget}. Please confirm if you are available.`,
  };

  await createAutomatedCall(req, res);
});

const createCallsForSkillMatches = asyncHandler(async (req, res) => {
  const { jobId, skills } = req.body;

  if (!jobId) {
    throw new ApiError(400, "Job id is required");
  }

  const job = await Job.findOne({
    _id: jobId,
    createdBy: req.user._id,
  });

  if (!job) {
    throw new ApiError(404, "Job not found");
  }

  const matchedCandidates = await findSkillMatchedCandidatesForJob({
    job,
    userId: req.user._id,
    preferredSkills: normalizeSkills(skills),
  });

  if (!matchedCandidates.length) {
    throw new ApiError(404, "No workers have profile skills matching this job");
  }

  const topCandidates = matchedCandidates.slice(0, 3);
  const calls = await Promise.all(
    topCandidates.map((candidate) =>
      placeAutomatedCall({
        to: candidate.phoneNumber,
        workerName: candidate.name,
        jobTitle: job.title,
        script: `Hello ${candidate.name}, this is the TAMTAM assistant calling about ${job.title}. We matched you because your profile skills include ${candidate.requestedSkillMatches.join(", ") || candidate.matchedSkills.join(", ") || candidate.skills.join(", ")}. The job budget is ${job.budget}. Please confirm if you are available.`,
      })
    )
  );

  res.status(201).json(
    new ApiResponse(
      201,
      {
        jobId,
        calls,
      },
      "Automated calls started for skill-matched workers"
    )
  );
});

export { createAutomatedCall, createBestSkillMatchCall, createCallsForSkillMatches };
