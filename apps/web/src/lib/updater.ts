import { getPlatform } from '../platform'
import { tauriInvoke } from './platform'

export const GITHUB_REPO_URL = 'https://github.com/vacate0506/flowread'
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`
const GITHUB_LATEST_RELEASE_API = 'https://api.github.com/repos/vacate0506/flowread/releases/latest'

export interface UpdateCheckResult {
  status: 'latest' | 'available'
  currentVersion: string
  latestVersion: string
  releaseUrl: string
  releaseNotes?: string
}

/** Normalize version string like "v0.2.1" -> [0, 2, 1]. */
export function parseVersion(raw: string): [number, number, number] {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0] ?? ''
  const parts = cleaned.split('.').map((part) => {
    const n = Number.parseInt(part, 10)
    return Number.isFinite(n) && n >= 0 ? n : 0
  })
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0]
}

/** Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  for (let i = 0; i < 3; i += 1) {
    if (pa[i]! !== pb[i]!) return pa[i]! - pb[i]!
  }
  return 0
}

interface GithubReleasePayload {
  tag_name?: string
  html_url?: string
  body?: string
}

async function fetchLatestRelease(proxy?: string): Promise<{ status: number; body: string }> {
  const headers = {
    accept: 'application/vnd.github+json',
  }
  if (getPlatform().capabilities.usesLocalTransport) {
    const res = await tauriInvoke<{ status: number; body: string }>('fetch_text', {
      url: GITHUB_LATEST_RELEASE_API,
      headers,
      proxy: proxy ?? null,
    })
    return { status: res.status, body: res.body }
  }

  const response = await fetch(GITHUB_LATEST_RELEASE_API, { headers })
  const body = await response.text()
  return { status: response.status, body }
}

/**
 * Checks GitHub Releases for a newer version of FlowRead.
 * When no release has been published yet (HTTP 404), gracefully reports up-to-date.
 */
export async function checkForUpdates(currentVersion: string, proxy?: string): Promise<UpdateCheckResult> {
  const res = await fetchLatestRelease(proxy)
  if (res.status === 404) {
    return {
      status: 'latest',
      currentVersion,
      latestVersion: currentVersion,
      releaseUrl: GITHUB_RELEASES_URL,
    }
  }
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}`)
  }

  let data: GithubReleasePayload
  try {
    data = JSON.parse(res.body) as GithubReleasePayload
  } catch {
    throw new Error('Invalid release response')
  }

  const latestRaw = (data.tag_name ?? '').trim()
  const latestVersion = latestRaw.replace(/^v/i, '') || currentVersion
  const releaseUrl = data.html_url || GITHUB_RELEASES_URL
  const hasUpdate = compareVersions(latestVersion, currentVersion) > 0

  return {
    status: hasUpdate ? 'available' : 'latest',
    currentVersion,
    latestVersion,
    releaseUrl,
    ...(data.body ? { releaseNotes: data.body } : {}),
  }
}
