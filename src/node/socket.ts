import { logger } from "@coder/logger"
import { promises as fs } from "fs"
import * as net from "net"
import * as path from "path"
import * as stream from "stream"
import * as tls from "tls"
import * as express from "express"
import * as jwt from "jsonwebtoken"
import { Emitter } from "../common/emitter"
import { generateUuid } from "../common/util"
import { CookieKeys } from "../common/http"
import { AuthType } from "./cli"
import {
  TOKEN_CHECK_INTERVAL,
  TOKEN_CACHE_TTL,
  TOKEN_EXPIRATION_TIME,
  TOKEN_RENEWAL_THRESHOLD,
} from "./constants"
import { sanitizeString } from "./util"
import { canConnect, paths } from "./util"

/**
 * Provides a way to proxy a TLS socket. Can be used when you need to pass a
 * socket to a child process since you can't pass the TLS socket.
 */
export class SocketProxyProvider {
  private lastTokenCheckTime = new Map<stream.Duplex, number>()
  private readonly tokenCheckInterval = TOKEN_CHECK_INTERVAL
  // 存储续期后的新 token，key 是旧 token，value 是新 token
  private static renewedTokens = new Map<string, { newToken: string; timestamp: number }>()
  private static readonly TOKEN_CACHE_TTL = TOKEN_CACHE_TTL

  /**
   * 获取续期后的 token（如果存在）
   */
  public static getRenewedToken(oldToken: string): string | undefined {
    const cached = SocketProxyProvider.renewedTokens.get(oldToken)
    if (cached) {
      // 检查是否过期
      if (Date.now() - cached.timestamp < SocketProxyProvider.TOKEN_CACHE_TTL) {
        return cached.newToken
      }
      // 过期则删除
      SocketProxyProvider.renewedTokens.delete(oldToken)
    }
    return undefined
  }

  /**
   * 清理过期的 token 缓存
   */
  private static cleanupExpiredTokens(): void {
    const now = Date.now()
    for (const [oldToken, cached] of SocketProxyProvider.renewedTokens.entries()) {
      if (now - cached.timestamp >= SocketProxyProvider.TOKEN_CACHE_TTL) {
        SocketProxyProvider.renewedTokens.delete(oldToken)
      }
    }
  }
  private readonly onProxyConnect = new Emitter<net.Socket>()
  private proxyPipe = path.join(paths.runtime, "tls-proxy")
  private _proxyServer?: Promise<net.Server>
  private readonly proxyTimeout = 5000

  /**
   * Stop the proxy server.
   */
  public stop(): void {
    if (this._proxyServer) {
      this._proxyServer.then((server) => server.close())
      this._proxyServer = undefined
    }
  }

  /**
   * Create a socket proxy for TLS sockets. If it is not a TLS socket the
   * original socket or stream is returned. This will spawn a proxy server on
   * demand.
   */
  public async createProxy(socket: tls.TLSSocket | net.Socket, req?: express.Request, res?: express.Response): Promise<net.Socket>
  public async createProxy(socket: stream.Duplex, req?: express.Request, res?: express.Response): Promise<stream.Duplex>
  public async createProxy(socket: tls.TLSSocket | net.Socket | stream.Duplex, req?: express.Request, res?: express.Response): Promise<net.Socket | stream.Duplex> {
    if (!(socket instanceof tls.TLSSocket)) {
      // 即使不是 TLS socket，也添加消息监听来触发 token 检查
      if (req && res) {
        this.attachTokenRefreshHandler(socket, req, res)
      }
      return socket
    }

    await this.startProxyServer()

    return new Promise((resolve, reject) => {
      const id = generateUuid()
      const proxy = net.connect(this.proxyPipe)
      proxy.once("connect", () => proxy.write(id))

      const timeout = setTimeout(() => {
        listener.dispose()
        socket.destroy()
        proxy.destroy()
        reject(new Error("TLS socket proxy timed out"))
      }, this.proxyTimeout)

      const listener = this.onProxyConnect.event((connection) => {
        connection.once("data", (data) => {
          if (!socket.destroyed && !proxy.destroyed && data.toString() === id) {
            clearTimeout(timeout)
            listener.dispose()
            ;[
              [proxy, socket],
              [socket, proxy],
            ].forEach(([a, b]) => {
              a.pipe(b)
              a.on("error", () => b.destroy())
              a.on("close", () => {
                b.destroy()
                // 清理 token 检查记录
                this.lastTokenCheckTime.delete(a)
              })
              a.on("end", () => b.end())
            })
            
            // 添加 token 续期处理
            if (req && res) {
              this.attachTokenRefreshHandler(connection, req, res)
            }
            
            resolve(connection)
          }
        })
      })
    })
  }

  /**
   * 在 socket 上附加 token 续期处理器
   * 当有数据通过时，检查并续期 token
   */
  private attachTokenRefreshHandler(socket: stream.Duplex, req: express.Request, _res: express.Response): void {
    // 监听从客户端到服务器的数据
    socket.on("data", async () => {
      const now = Date.now()
      const lastCheck = this.lastTokenCheckTime.get(socket) || 0
      
      // 节流：只在距离上次检查超过指定间隔时才检查
      if (now - lastCheck < this.tokenCheckInterval) {
        return
      }
      
      this.lastTokenCheckTime.set(socket, now)
      
      // 定期清理过期的 token 缓存
      SocketProxyProvider.cleanupExpiredTokens()
      
      // 检查并续期 token
      if (req.args?.auth === AuthType.Token) {
        const oldToken = sanitizeString(req.cookies[CookieKeys.Session])
        const secret = req.args.secret || ""
        
        try {
          const decoded = jwt.verify(oldToken, secret) as jwt.JwtPayload
          if (decoded.iat) {
            const nowSec = Math.floor(Date.now() / 1000)
            const tokenAge = nowSec - decoded.iat
            
            // Token 即将过期，重新颁发新 token
            if (tokenAge > TOKEN_RENEWAL_THRESHOLD && tokenAge <= TOKEN_EXPIRATION_TIME) {
              const newToken = jwt.sign({}, secret)
              
              // 将新旧 token 的映射关系存储起来
              SocketProxyProvider.renewedTokens.set(oldToken, {
                newToken,
                timestamp: Date.now(),
              })
              
              // 更新 req.cookies，使得当前连接使用新 token
              req.cookies[CookieKeys.Session] = newToken
              
              logger.debug("WebSocket data: Token renewed, old token will be accepted and exchanged for new token in next request")
            }
          }
        } catch (error) {
          // Token 验证失败，忽略错误
        }
      }
    })
  }

  private async startProxyServer(): Promise<net.Server> {
    if (!this._proxyServer) {
      this._proxyServer = this.findFreeSocketPath(this.proxyPipe)
        .then((pipe) => {
          this.proxyPipe = pipe
          return Promise.all([
            fs.mkdir(path.dirname(this.proxyPipe), { recursive: true }),
            fs.rm(this.proxyPipe, { force: true, recursive: true }),
          ])
        })
        .then(() => {
          return new Promise((resolve) => {
            const proxyServer = net.createServer((p) => this.onProxyConnect.emit(p))
            proxyServer.once("listening", () => resolve(proxyServer))
            proxyServer.listen(this.proxyPipe)
          })
        })
    }
    return this._proxyServer
  }

  public async findFreeSocketPath(basePath: string, maxTries = 100): Promise<string> {
    let i = 0
    let path = basePath
    while ((await canConnect(path)) && i < maxTries) {
      path = `${basePath}-${++i}`
    }
    return path
  }
}
