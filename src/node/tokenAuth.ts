import { Request, Response, NextFunction } from "express"
import { logger } from "@coder/logger"
import { HttpCode, HttpError } from "../common/http"
import { DefaultedArgs } from "./cli"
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
      console.log("=== Token中间件调试 ===")
      console.log("请求路径:", req.path)
      console.log("原始URL:", req.originalUrl)
      console.log("完整URL:", `${req.protocol}://${req.get("host")}${req.originalUrl}`)
      console.log(`----------Token认证检查: path=${req.path}, token=${token ? "存在" : "不存在"}:${token}`)

      // 如果没有token，返回401错误
      if (token) {
        // 先清除旧 Cookie
        res.clearCookie("token")
        // 再设置新 Cookie
        res.cookie("token", token)
      } else {
        logger.warn("请求未提供认证token")
        // throw new HttpError("请提供认证token", HttpCode.Unauthorized)
      }

      // 验证token有效性
      const isValid = await validateToken(token, args, req)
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
    const jwt = require("jsonwebtoken")

    const tokenLocal = req.cookies.token
    console.log("------------------", tokenLocal)
    if (tokenLocal) {
      // const decoded = jwt.decode(tokenLocal)
      const sign = process.env.SIGN || "auth-legacy-token"
      const decoded = jwt.verify(tokenLocal, sign)
      console.log("验证签名成功:", decoded)

      const currentTime = Math.floor(Date.now() / 1000)
      console.log("---------decoded---------", decoded, decoded.exp > currentTime)
      if (decoded.exp > currentTime) {
        return true
      }
      return false
    }

    return false
  } catch (error) {
    console.log(11111111111, error)
    return false
  }
}
