const SKILL_ALIASES = {
  plumbing: ["plumbing", "plumber", "pipe fitting", "pipefitting", "pipe repair"],
  electrical: ["electrician", "electrical", "wiring", "wireman", "wiring repair"],
  carpentry: ["carpentry", "carpenter", "woodwork"],
  painting: ["painting", "painter"],
  cleaning: ["cleaning", "cleaner", "housekeeping"],
  delivery: ["delivery", "delivery boy", "delivery executive"],
  driving: ["driving", "driver"],
  gardening: ["gardening", "gardener"],
  masonry: ["masonry", "mason"],
  welding: ["welder", "welding"],
  tailoring: ["tailor", "tailoring"],
  cooking: ["cook", "cooking", "chef"],
  helper: ["helper", "general helper"],
  construction: ["construction", "construction worker"],
  mechanic: ["mechanic", "mechanical repair"],
  "ac repair": ["ac repair", "air conditioning", "air conditioner repair", "hvac"],
  "appliance repair": ["appliance repair", "appliance technician"],
  "data entry": ["data entry", "computer operator"],
  security: ["security", "security guard"],
  caregiving: ["caregiver", "babysitting", "baby sitter", "nanny"],
  roofing: ["roofing", "roofer"],
  flooring: ["flooring", "floor installer"],
  tiling: ["tiling", "tile work", "tile installer"],
  moving: ["moving", "loading", "unloading", "packer", "mover"],
  "machine operator": ["machine operator", "operator"],
  repair: ["repair", "technician"],
}

const aliasEntries = Object.entries(SKILL_ALIASES)
const aliasLookup = new Map(
  aliasEntries.flatMap(([canonicalSkill, aliases]) =>
    aliases.map((alias) => [alias.toLowerCase(), canonicalSkill])
  )
)

const escapeRegex = (value = "") => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const cleanSkillToken = (value = "") =>
  `${value}`
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

export const normalizeSkill = (value = "") => {
  const cleanedValue = cleanSkillToken(value)
  if (!cleanedValue) {
    return ""
  }

  return aliasLookup.get(cleanedValue) || cleanedValue
}

export const normalizeSkills = (value) => {
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/,|\band\b|\&|\n|\/+/i)
      : []

  return [...new Set(rawItems.map((item) => normalizeSkill(item)).filter(Boolean))]
}

export const extractNormalizedSkillsFromText = (value = "") => {
  const normalizedText = cleanSkillToken(value)
  if (!normalizedText) {
    return []
  }

  const matches = new Set()
  for (const [canonicalSkill, aliases] of aliasEntries) {
    if (
      aliases.some((alias) =>
        new RegExp(`(^|\\b)${escapeRegex(alias.toLowerCase())}(\\b|$)`, "i").test(normalizedText)
      )
    ) {
      matches.add(canonicalSkill)
    }
  }

  return [...matches]
}

export const mergeSkills = (...values) => [...new Set(values.flatMap((value) => normalizeSkills(value)))]
