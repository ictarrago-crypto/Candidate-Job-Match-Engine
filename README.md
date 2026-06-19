# Candidate Job Match Engine

This is a Node.js version of the Candidate Job Match Engine that can run locally and be deployed online.

## What It Does

- Runs as a web app instead of a `file://` page.
- Lets a candidate upload a PDF, DOCX, or TXT resume.
- Extracts candidate name, years of experience, target roles, and skills.
- Uses OpenAI or Google Gemini when configured.
- Falls back to a local keyword extractor when no AI key is configured.
- Calculates a match score against a job posting.
- Shows sample available jobs with live job-search links.

## Folder Structure

```text
job-match-ui-node/
|-- package.json
|-- server.js
|-- README.md
`-- public/
    `-- index.html
```

## Step 1: Install Node.js

Install Node.js LTS from:

```text
https://nodejs.org/
```

After installation, open a terminal and check:

```bash
node -v
npm -v
```

## Step 2: Open the Project Folder

In PowerShell or Terminal:

```bash
cd job-match-ui-node
```

## Step 3: Install Dependencies

```bash
npm install
```

## Step 4: Run Locally

```bash
npm start
```

Open:

```text
http://localhost:3000
```

## Step 5: Optional AI Setup

The resume upload works without AI, but AI extraction is better.

### Use OpenAI

PowerShell:

```powershell
$env:AI_PROVIDER="openai"
$env:OPENAI_API_KEY="your_openai_api_key_here"
npm start
```

Optional model override:

```powershell
$env:OPENAI_MODEL="gpt-4o-mini"
```

### Use Google Gemini

PowerShell:

```powershell
$env:AI_PROVIDER="gemini"
$env:GEMINI_API_KEY="your_gemini_api_key_here"
npm start
```

Optional model override:

```powershell
$env:GEMINI_MODEL="gemini-1.5-flash"
```

Only set API keys on the server. Do not put API keys inside `public/index.html`.

## Step 6: Deploy Online

You can deploy this app to Render, Railway, Fly.io, Azure App Service, or another Node.js host.

Recommended simple path:

1. Create a GitHub repository.
2. Upload this `job-match-ui-node` folder.
3. Create a new Web Service on Render or Railway.
4. Set the build command:

```bash
npm install
```

5. Set the start command:

```bash
npm start
```

6. Add environment variables if using AI:

```text
AI_PROVIDER=openai
OPENAI_API_KEY=your_key
```

or:

```text
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key
```

7. Deploy and open the public URL from the hosting service.

## Production Notes

The included job results are demo roles with live search links. For true online job listings, connect a job API such as Adzuna, Jooble, SerpAPI, RapidAPI Jobs, or your own database. Keep those API keys in environment variables on the server.
