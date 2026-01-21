import { Router } from "express"
import { authenticated } from "../http"
import { wss, Router as WsRouter } from "../wsRouter"

export const router = Router()

router.get("/", (req, res) => {
  res.json({
    status: req.heart.alive() ? "alive" : "expired",
    lastHeartbeat: req.heart.lastHeartbeat,
  })
})

// Token 续期端点
// 客户端可以定期调用此端点以保持 token 活跃
router.get("/refresh-token", async (req, res) => {
  // authenticated 函数会自动检查并续期即将过期的 token
  const isAuthenticated = await authenticated(req, res)
  res.json({
    authenticated: isAuthenticated,
    timestamp: Date.now(),
  })
})

export const wsRouter = WsRouter()

wsRouter.ws("/", async (req) => {
  wss.handleUpgrade(req, req.ws, req.head, (ws) => {
    ws.addEventListener("message", () => {
      ws.send(
        JSON.stringify({
          event: "health",
          status: req.heart.alive() ? "alive" : "expired",
          lastHeartbeat: req.heart.lastHeartbeat,
        }),
      )
    })
    req.ws.resume()
  })
})
