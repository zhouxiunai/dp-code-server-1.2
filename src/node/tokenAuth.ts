import { Request, Response, NextFunction } from "express"
import { logger } from "@coder/logger"
import { HttpCode, HttpError } from "../common/http"
import { DefaultedArgs } from "./cli"
const tokenStore = new Map<string, { token: string; expiry: number }>()
/**
 * Token认证中间件
 */
export const tokenAuthMiddleware = (args: DefaultedArgs) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      console.log("请求路径:", req.path)
      // 跳过健康检查、静态资源和WebSocket
      if (
        req.path === "/healthz" ||
        req.path.startsWith("/_static/") ||
        req.path.startsWith("/static/") ||
        req.headers.upgrade === "websocket" ||
        req.path.startsWith("/.well-known/")
      ) {
        return next()
      }
      // 从查询参数或Authorization头获取token
      const tokenFromQuery = req.query.token as string | undefined
      const authHeader = req.headers.authorization
      const tokenFromHeader = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null
      const token = tokenFromHeader || tokenFromQuery

      console.log(`----------Token认证检查: path=${req.path}, token=${token ? "存在" : "不存在"}:${token}`)

      // 生成session ID
      const sessionId = req.ip || req.headers["user-agent"] || "default"

      if (token) {
        // 存储到内存中
        tokenStore.set(sessionId, {
          token,
          expiry: Date.now() + 24 * 60 * 60 * 1000, // 24小时
        })
      }

      // 从内存中获取token进行验证
      const sessionToken = tokenStore.get(sessionId)
      const finalToken = token || (sessionToken ? sessionToken.token : null)

      // 验证token有效性
      const isValid = await validateToken(finalToken, args, req)
      if (!isValid) {
        logger.warn("无效的认证token")
        throw new HttpError("无效的认证,请重新获取调试地址", HttpCode.Unauthorized)
      }

      logger.debug("Token认证成功")
      next()
    } catch (error) {
      console.log("^^^^^^^^", error)
      if (error instanceof HttpError) {
      }

      // 其他错误
      next(error)
    }
  }
}

/**
 * 验证token有效性
 */
async function validateToken(token: any, args: DefaultedArgs, req: Request): Promise<boolean> {
  try {
    // let tokenLocal: any = req.cookies.token
    if (!token) return false
    console.log("------------------", token)
    const str = "auth-legacy-token"
    if (token) {
      // const decoded = jwt.decode(tokenLocal)
      // process.env.SIGN ||
      const jwt = require("jsonwebtoken")
      const decoded = jwt.verify(token, str)
      console.log("验证签名成功:", decoded)
      const currentTime = Math.floor(Date.now() / 1000)
      // console.log("---------decoded---------", decoded)
      if (decoded.exp > currentTime) {
        return true
      }
      return false
    }

    return false
  } catch (error) {
    return false
  }
}
