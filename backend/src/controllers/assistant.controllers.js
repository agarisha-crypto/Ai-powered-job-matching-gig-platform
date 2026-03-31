import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { handleAssistantMessage } from "../services/assistant.service.js";
import { placeAutomatedCall } from "../services/voice.service.js";

const chatWithAssistant = asyncHandler(async (req, res) => {
  const { message, context } = req.body;

  if (!message || !`${message}`.trim()) {
    throw new ApiError(400, "Message is required");
  }

  const result = await handleAssistantMessage({
    message: `${message}`.trim(),
    user: req.user,
    context,
  });

  if (result?.action === "match_workers" && result?.data?.autoCallRequested) {
    const candidates = Array.isArray(result.data?.candidates) ? result.data.candidates : [];
    const calls = [];
    const callErrors = [];

    for (const candidate of candidates.slice(0, 3)) {
      if (
        !candidate?.phoneNumber ||
        !candidate?.voiceScript ||
        (!candidate?.matchedSkills?.length && !candidate?.requestedSkillMatches?.length)
      ) {
        continue;
      }

      try {
        const call = await placeAutomatedCall({
          to: candidate.phoneNumber,
          workerName: candidate.name,
          jobTitle: result.data?.job?.title || "",
          script: candidate.voiceScript,
        });
        calls.push(call);
      } catch (error) {
        callErrors.push({
          workerName: candidate.name,
          message: error?.message || "Automated call failed",
        });
      }
    }

    result.data.calls = calls;
    result.data.callErrors = callErrors;
    result.reply = calls.length
      ? `${result.reply} Started ${calls.length} automated call${calls.length > 1 ? "s" : ""} for skill-matched workers.`
      : `${result.reply} No automated call was started because no worker had both matching skills and a callable phone number.`;

    if (!calls.length && callErrors.length > 0) {
      result.reply = `${result.reply} Call errors: ${callErrors
        .map((item) => `${item.workerName}: ${item.message}`)
        .join("; ")}.`;
    }
  }

  res.status(200).json(new ApiResponse(200, result, "Assistant response generated"));
});

export { chatWithAssistant };
