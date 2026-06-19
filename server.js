const express = require("express");
const path = require("path");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const app = express();
const PORT = process.env.PORT || 3000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

const scoringWeights = {
  title: 25,
  skills: 35,
  experience: 20,
  industry: 10,
  seniority: 10
};

const knownSkills = [
  "Excel",
  "Google Sheets",
  "SQL",
  "Power BI",
  "Tableau",
  "Python",
  "JavaScript",
  "Node.js",
  "React",
  "Data Analysis",
  "Data Validation",
  "Reporting",
  "Workforce Analytics",
  "Process Improvement",
  "Project Management",
  "Customer Service",
  "CRM",
  "Salesforce",
  "HubSpot",
  "Accounting",
  "Bookkeeping",
  "Marketing",
  "SEO",
  "Operations",
  "Business Analysis"
];

const demoJobs = [
  {
    title: "Business Operations Analyst",
    company: "Northstar Operations",
    location: "Remote",
    requiredExperience: 5,
    industry: "Operations",
    seniority: "Mid-Level",
    requiredSkills: ["Excel", "Reporting", "SQL", "Process Improvement", "Data Analysis"],
    url: "https://www.linkedin.com/jobs/search/?keywords=Business%20Operations%20Analyst"
  },
  {
    title: "Data Analyst",
    company: "InsightWorks",
    location: "Remote",
    requiredExperience: 3,
    industry: "Analytics",
    seniority: "Mid-Level",
    requiredSkills: ["SQL", "Excel", "Data Analysis", "Reporting", "Tableau"],
    url: "https://www.indeed.com/jobs?q=Data+Analyst&l=Remote"
  },
  {
    title: "Revenue Operations Analyst",
    company: "Pipeline Metrics",
    location: "Hybrid",
    requiredExperience: 4,
    industry: "Revenue Operations",
    seniority: "Mid-Level",
    requiredSkills: ["Salesforce", "Reporting", "Excel", "Process Improvement", "Data Analysis"],
    url: "https://www.google.com/search?q=Revenue+Operations+Analyst+jobs"
  },
  {
    title: "Operations Coordinator",
    company: "BrightPath Services",
    location: "On-site",
    requiredExperience: 1,
    industry: "Operations",
    seniority: "Entry-Level",
    requiredSkills: ["Excel", "Customer Service", "Reporting", "Process Improvement"],
    url: "https://www.indeed.com/jobs?q=Operations+Coordinator"
  }
];

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function calculateMatchScore(job, candidate) {
  const targetRoles = asArray(candidate.targetRoles);
  const candidateSkills = asArray(candidate.skills);
  const requiredSkills = asArray(job.requiredSkills);
  let titleScore = 0;

  for (const role of targetRoles) {
    if (normalize(job.title).includes(normalize(role)) || normalize(role).includes(normalize(job.title))) {
      titleScore = scoringWeights.title;
      break;
    }
  }

  const requiredSkillLookup = new Set(requiredSkills.map(skill => normalize(skill)));
  const matchedSkills = candidateSkills.filter(skill => requiredSkillLookup.has(normalize(skill)));
  const skillsScore = requiredSkills.length
    ? Math.round((matchedSkills.length / requiredSkills.length) * scoringWeights.skills)
    : 0;

  let experienceScore = 0;
  const candidateYears = Number(candidate.yearsExperience || 0);
  const requiredYears = Number(job.requiredExperience || 0);

  if (requiredYears <= 0 || candidateYears >= requiredYears) {
    experienceScore = scoringWeights.experience;
  } else {
    experienceScore = Math.round((candidateYears / requiredYears) * scoringWeights.experience);
  }

  const industryScore = scoringWeights.industry;
  let seniorityScore = Math.round(scoringWeights.seniority / 2);

  if (job.seniority === "Entry-Level" && candidateYears < 3) {
    seniorityScore = scoringWeights.seniority;
  } else if (job.seniority === "Mid-Level" && candidateYears >= 3) {
    seniorityScore = scoringWeights.seniority;
  } else if (job.seniority === "Senior" && candidateYears >= 6) {
    seniorityScore = scoringWeights.seniority;
  }

  const missingSkills = requiredSkills.filter(requiredSkill => {
    return !matchedSkills.some(matchedSkill => normalize(matchedSkill) === normalize(requiredSkill));
  });

  return {
    candidate: candidate.name || "Candidate",
    jobTitle: job.title,
    company: job.company,
    location: job.location,
    url: job.url,
    score: titleScore + skillsScore + experienceScore + industryScore + seniorityScore,
    title: titleScore,
    skills: skillsScore,
    experience: experienceScore,
    industry: industryScore,
    seniority: seniorityScore,
    matchedSkills,
    missingSkills,
    scoringWeights
  };
}

function inferYearsExperience(text) {
  const matches = [...text.matchAll(/(\d{1,2})\+?\s*(?:years|yrs)\s+(?:of\s+)?experience/gi)];
  if (!matches.length) return 0;
  return Math.max(...matches.map(match => Number(match[1])));
}

function inferName(text) {
  const firstUsefulLine = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .find(line => line && line.length <= 80 && !line.includes("@") && !/\d/.test(line));

  return firstUsefulLine || "Candidate";
}

function inferSkills(text) {
  const lowerText = normalize(text);
  return knownSkills.filter(skill => lowerText.includes(normalize(skill)));
}

function inferTargetRoles(text, skills) {
  const lowerText = normalize(text);
  const roleHints = [
    "Business Operations Analyst",
    "Data Analyst",
    "Operations Analyst",
    "Business Analyst",
    "Revenue Operations Analyst",
    "Project Manager",
    "Operations Coordinator"
  ];
  const roles = roleHints.filter(role => lowerText.includes(normalize(role)));

  if (!roles.length && skills.some(skill => ["SQL", "Power BI", "Tableau", "Data Analysis"].includes(skill))) {
    roles.push("Data Analyst");
  }

  if (!roles.length && skills.some(skill => ["Operations", "Process Improvement", "Reporting"].includes(skill))) {
    roles.push("Operations Analyst");
  }

  return roles.length ? roles : ["Business Analyst"];
}

function extractCandidateLocally(text) {
  const skills = inferSkills(text);
  return {
    name: inferName(text),
    yearsExperience: inferYearsExperience(text),
    targetRoles: inferTargetRoles(text, skills),
    skills
  };
}

async function extractTextFromUpload(file) {
  if (!file) {
    throw new Error("Resume file is required.");
  }

  if (file.mimetype === "application/pdf") {
    const parsed = await pdfParse(file.buffer);
    return parsed.text;
  }

  if (
    file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    file.originalname.toLowerCase().endsWith(".docx")
  ) {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    return parsed.value;
  }

  return file.buffer.toString("utf8");
}

async function callOpenAIForCandidate(text) {
  if (!process.env.OPENAI_API_KEY) return null;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Extract a candidate profile from the resume. Return JSON with name, yearsExperience, targetRoles array, and skills array."
        },
        { role: "user", content: text.slice(0, 12000) }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed with status ${response.status}.`);
  }

  const data = await response.json();
  return JSON.parse(data.choices[0].message.content);
}

async function callGeminiForCandidate(text) {
  if (!process.env.GEMINI_API_KEY) return null;

  const model = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "Extract a candidate profile from this resume. Return only JSON with name, yearsExperience, targetRoles array, and skills array.\n\n" +
                  text.slice(0, 12000)
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini request failed with status ${response.status}.`);
  }

  const data = await response.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return content ? JSON.parse(content) : null;
}

async function extractCandidateWithAi(text) {
  const provider = normalize(process.env.AI_PROVIDER || "local");

  if (provider === "openai") {
    return callOpenAIForCandidate(text);
  }

  if (provider === "gemini") {
    return callGeminiForCandidate(text);
  }

  return null;
}

app.post("/api/match", (req, res) => {
  const { candidate, job } = req.body;

  if (!candidate || !job) {
    return res.status(400).json({ error: "Candidate and job data are required." });
  }

  res.json(calculateMatchScore(job, candidate));
});

app.post("/api/resume", upload.single("resume"), async (req, res) => {
  try {
    const text = await extractTextFromUpload(req.file);
    const aiCandidate = await extractCandidateWithAi(text);
    const candidate = aiCandidate || extractCandidateLocally(text);

    res.json({
      candidate: {
        name: candidate.name || "Candidate",
        yearsExperience: Number(candidate.yearsExperience || 0),
        targetRoles: asArray(candidate.targetRoles),
        skills: asArray(candidate.skills)
      },
      source: aiCandidate ? process.env.AI_PROVIDER : "local",
      resumeTextPreview: text.slice(0, 1000)
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/jobs", (req, res) => {
  const { candidate } = req.body;

  if (!candidate) {
    return res.status(400).json({ error: "Candidate data is required." });
  }

  const results = demoJobs
    .map(job => calculateMatchScore(job, candidate))
    .sort((a, b) => b.score - a.score);

  res.json({
    jobs: results,
    note:
      "These are demo job records with live search links. Connect a job-board API or AI search service for production job listings."
  });
});

app.listen(PORT, () => {
  console.log(`Job Match UI running at http://localhost:${PORT}`);
});
