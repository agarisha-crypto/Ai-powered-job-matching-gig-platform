import { ApiError } from "../utils/ApiError.js";

let twilioModulePromise;

const loadTwilioModule = async () => {
  if (!twilioModulePromise) {
    twilioModulePromise = import("twilio");
  }

  return twilioModulePromise;
};

export const normalizePhoneNumber = (phoneNumber = "") => {
  const digits = `${phoneNumber}`.replace(/[^\d+]/g, "");
  if (!digits) {
    return "";
  }

  if (digits.startsWith("+")) {
    const numericPart = digits.slice(1).replace(/\D/g, "");
    return numericPart.length >= 10 ? `+${numericPart}` : "";
  }

  const defaultCountryCode = process.env.TWILIO_DEFAULT_COUNTRY_CODE || "+91";
  if (digits.length === 10) {
    return `${defaultCountryCode}${digits}`;
  }

  return digits.length > 10 ? `+${digits}` : "";
};

const getTwilioClient = async () => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    throw new ApiError(500, "Twilio credentials are not configured");
  }

  const formattedFrom = normalizePhoneNumber(fromNumber);
  if (!formattedFrom) {
    throw new ApiError(400, "Invalid Twilio from number format");
  }

  const { default: twilio } = await loadTwilioModule();

  return {
    twilio,
    client: twilio(accountSid, authToken),
    fromNumber: formattedFrom,
  };
};

export const placeAutomatedCall = async ({ to, workerName, jobTitle, script }) => {
  if (!to || !script) {
    throw new ApiError(400, "Phone number and call script are required");
  }

  const formattedTo = normalizePhoneNumber(to);
  if (!formattedTo) {
    throw new ApiError(400, "Invalid phone number format");
  }

  const { twilio, client, fromNumber } = await getTwilioClient();
  const voiceResponse = new twilio.twiml.VoiceResponse();

  voiceResponse.say({ voice: "alice" }, script);
  voiceResponse.pause({ length: 1 });
  voiceResponse.say({ voice: "alice" }, "Thank you. TAMTAM will follow up shortly.");

  let call;
  try {
    call = await client.calls.create({
      to: formattedTo,
      from: fromNumber,
      twiml: voiceResponse.toString(),
    });
  } catch (error) {
    const statusCode = Number(error?.status) || 400;
    const message =
      error?.message ||
      error?.moreInfo ||
      "Twilio rejected the automated call request";
    throw new ApiError(statusCode, message);
  }

  return {
    sid: call.sid,
    status: call.status,
    to: formattedTo,
    workerName: workerName || "",
    jobTitle: jobTitle || "",
  };
};
