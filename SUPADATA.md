# Supadata link analysis

Public social video links submitted with stage=observe use Supadata POST /v1/extract and signed asynchronous polling through /api/analysis-status. Local files continue through Gemini. Gemini handles the subsequent user intent and response.

Required server secrets: SUPADATA_API_KEY and GEMINI_API_KEY. Never include .env.local in commits or deployment assets.

The browser retains pending jobs and completed observations in sessionStorage for up to one hour. Retrying the same exact URL in that tab resumes polling instead of creating another job. Notes influence the later intent request, not the factual observation. Provider failures never generate placeholder descriptions. Analysis is not a guarantee of identifying a dance genre.

Verified 2026-12-07: the supplied Instagram Reel completed through Supadata, returning Japanese observations and three purpose choices. 27 automated tests passed. Production secret configuration remains blocked pending safe transfer/approval; do not claim the live version uses Supadata until configured and deployed.
