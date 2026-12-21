// Private Vercel function, run only by the schedules in vercel.json. If the
// bulletin on meteo.ad is not the one skimoandorra.com shows, it starts the
// GitHub Actions workflow that fetches it and deploys the site.
import { handleSchedule } from "@vercel/schedules";
import { needsUpdate, officialElaboration } from "../src/utils/dispatch.js";

const REPO = "jordiordonez/andorra-skimo-bulletin";
const WORKFLOW = "update-and-deploy.yml";
const SITE = "https://skimoandorra.com/data/latest.json";
const METEO = "https://www.meteo.ad/estatneu";

async function liveElaboration() {
  try {
    const response = await fetch(`${SITE}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return "";
    const data = await response.json();
    return data?.bulletin?.metadata?.data_elaboracio || "";
  } catch {
    return "";
  }
}

async function meteoElaboration() {
  try {
    const response = await fetch(METEO, { cache: "no-store" });
    return response.ok ? officialElaboration(await response.text()) : "";
  } catch {
    return "";
  }
}

async function github(path, init = {}) {
  const token = globalThis.process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) throw new Error("GITHUB_DISPATCH_TOKEN is not set");
  return fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "skimoandorra-schedule",
    },
  });
}

async function runAlreadyActive() {
  for (const status of ["queued", "in_progress"]) {
    const response = await github(
      `/actions/workflows/${WORKFLOW}/runs?status=${status}&per_page=1`,
    );
    if (response.ok && (await response.json()).total_count > 0) return true;
  }
  return false;
}

export const POST = handleSchedule(async (metadata) => {
  const [official, live] = await Promise.all([meteoElaboration(), liveElaboration()]);
  const seen = `meteo.ad "${official}", site "${live}"`;
  // "bulletin-selftest" always dispatches: it proves the token still works
  // (run it with `vercel schedules invoke bulletin-selftest`).
  const selftest = metadata.name === "bulletin-selftest";
  if (!selftest && !needsUpdate(official, live)) {
    console.log(`${metadata.executionId}: ${seen}; nothing to do`);
    return;
  }
  if (await runAlreadyActive()) {
    console.log(`${metadata.executionId}: ${seen}; a run is already active`);
    return;
  }
  const response = await github(`/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: "main" }),
  });
  if (response.status !== 204) {
    // Status only: the body could echo request details.
    throw new Error(`GitHub dispatch failed with status ${response.status}`);
  }
  console.log(`${metadata.executionId}: ${seen}; update started${selftest ? " (selftest)" : ""}`);
});
