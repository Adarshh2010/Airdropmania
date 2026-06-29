import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

function readClientBuildId() {
  if (process.env.NEXT_PUBLIC_CLIENT_BUILD_ID) return process.env.NEXT_PUBLIC_CLIENT_BUILD_ID
  if (process.env.VERCEL_URL) return process.env.VERCEL_URL
  if (process.env.VERCEL_DEPLOYMENT_ID) return process.env.VERCEL_DEPLOYMENT_ID
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA

  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim()
  } catch {
    return 'local-development'
  }
}

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)))
const outputPath = join(rootDir, 'public', 'client-deployment.json')
const buildId = readClientBuildId()

mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(`${outputPath}`, `${JSON.stringify({ buildId })}\n`)

console.info(`[client-deployment] wrote ${outputPath} (${buildId})`)
