import { logger } from "@coder/logger"
import type { JSONSchemaForNPMPackageJsonFiles } from "@schemastore/package"
import * as os from "os"
import * as path from "path"

export function getPackageJson(relativePath: string): JSONSchemaForNPMPackageJsonFiles {
  let pkg = {}
  try {
    pkg = require(relativePath)
  } catch (error: any) {
    logger.warn(error.message)
  }

  return pkg
}

export const rootPath = path.resolve(__dirname, "../..")
export const vsRootPath = path.join(rootPath, "lib/vscode")
const PACKAGE_JSON = "package.json"
const pkg = getPackageJson(`${rootPath}/${PACKAGE_JSON}`)
const codePkg = getPackageJson(`${vsRootPath}/${PACKAGE_JSON}`) || { version: "0.0.0" }
export const version = pkg.version || "development"
export const commit = pkg.commit || "development"
export const codeVersion = codePkg.version || "development"
export const tmpdir = path.join(os.tmpdir(), "code-server")
export const isDevMode = commit === "development"
export const httpProxyUri =
  process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy

/**
 * Token 认证相关配置
 */
// Token 有效期（秒）
export const TOKEN_EXPIRATION_TIME = 60 * 30 // 30 分钟
// Token 续期阈值（秒）- 当 token 年龄超过此值时触发续期
export const TOKEN_RENEWAL_THRESHOLD = 60 * 25 // 25 分钟（距离过期还剩 5 分钟时续期）
// WebSocket 消息中检查 token 的间隔（毫秒）
export const TOKEN_CHECK_INTERVAL = 60 * 1000 // 60 秒
// Token 映射缓存的生存时间（毫秒）
export const TOKEN_CACHE_TTL = 60 * 60 * 1000 // 1 小时

/**
 * getVersionString returns a human-readable version string suitable
 * for outputting to the console.
 */
export function getVersionString(): string {
  return [version, commit, "with Code", codeVersion].join(" ")
}

/**
 * getVersionJsonString returns a machine-readable version string
 * suitable for outputting to the console.
 */
export function getVersionJsonString(): string {
  return JSON.stringify({
    codeServer: version,
    commit,
    vscode: codeVersion,
  })
}
