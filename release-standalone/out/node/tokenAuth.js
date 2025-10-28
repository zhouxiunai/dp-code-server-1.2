"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenAuthMiddleware = void 0;
const logger_1 = require("@coder/logger");
const http_1 = require("../common/http");
/**
 * Token认证中间件
 */
const tokenAuthMiddleware = (args) => {
    return (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            console.log("请求路径:", req.path);
            // 跳过健康检查、静态资源和WebSocket
            if (req.path === "/healthz" ||
                req.path.startsWith("/_static/") ||
                req.path.startsWith("/static/") ||
                req.headers.upgrade === "websocket" ||
                req.path.startsWith("/.well-known/")) {
                return next();
            }
            // 从查询参数或Authorization头获取token
            const tokenFromQuery = req.query.token;
            const authHeader = req.headers.authorization;
            const tokenFromHeader = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null;
            const token = tokenFromHeader || tokenFromQuery;
            console.log("=== Token中间件调试 ===");
            console.log("请求路径:", req.path);
            console.log("原始URL:", req.originalUrl);
            console.log("完整URL:", `${req.protocol}://${req.get("host")}${req.originalUrl}`);
            console.log(`----------Token认证检查: path=${req.path}, token=${token ? "存在" : "不存在"}:${token}`);
            // 如果没有token，返回401错误
            if (token) {
                // 先清除旧 Cookie
                res.clearCookie("token");
                // 再设置新 Cookie
                res.cookie("token", token);
            }
            else {
                logger_1.logger.warn("请求未提供认证token");
                // throw new HttpError("请提供认证token", HttpCode.Unauthorized)
            }
            // 验证token有效性
            const isValid = yield validateToken(token, args, req);
            if (!isValid) {
                logger_1.logger.warn("无效的认证token");
                throw new http_1.HttpError("无效的认证,请重新获取调试地址", http_1.HttpCode.Unauthorized);
            }
            logger_1.logger.debug("Token认证成功");
            next();
        }
        catch (error) {
            console.log("^^^^^^^^", error);
            if (error instanceof http_1.HttpError) {
            }
            // 其他错误
            next(error);
        }
    });
};
exports.tokenAuthMiddleware = tokenAuthMiddleware;
/**
 * 验证token有效性
 */
function validateToken(token, args, req) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const jwt = require("jsonwebtoken");
            const tokenLocal = req.cookies.token;
            console.log("------------------", tokenLocal);
            if (tokenLocal) {
                // const decoded = jwt.decode(tokenLocal)
                // process.env.SIGN ||
                const str = "auth-legacy-token";
                const decoded = jwt.verify(tokenLocal, str);
                console.log("验证签名成功:", decoded);
                const currentTime = Math.floor(Date.now() / 1000);
                // console.log("---------decoded---------", decoded)
                if (decoded.exp > currentTime) {
                    return true;
                }
                return false;
            }
            return false;
        }
        catch (error) {
            console.log(11111111111, error);
            return false;
        }
    });
}
//# sourceMappingURL=tokenAuth.js.map