/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// import * as cookie from 'cookie';
import * as fs from 'fs';
import * as http from 'http';
import * as url from 'url';
import * as path from '../../base/common/path.js';
import { generateUuid } from '../../base/common/uuid.js';
// import { connectionTokenCookieName, connectionTokenQueryName } from '../../base/common/network.js';
import { ServerParsedArgs } from './serverEnvironmentService.js';
import { Promises } from '../../base/node/pfs.js';
import jwt from 'jsonwebtoken'
const connectionTokenRegex = /^[0-9A-Za-z_-]+$/;
const tokenStore = new Map<string, { token: string; expiry: number }>()

export const enum ServerConnectionTokenType {
	None,
	Optional,// TODO: Remove this soon
	Mandatory
}

export class NoneServerConnectionToken {
	public readonly type = ServerConnectionTokenType.None;

	public validate(connectionToken: any): boolean {
		return true;
	}
}

export class MandatoryServerConnectionToken {
	public readonly type = ServerConnectionTokenType.Mandatory;

	constructor(public value: string) {
	}
public validate(connectionToken: any,req:any): boolean {
		// return (connectionToken === this.value);
		if(req){
					// 从内存中获取token进行验证
		const sessionId =  req.headers["user-agent"] || "default"
      const sessionToken = tokenStore.get(sessionId)
      const finalToken = (sessionToken ? sessionToken.token : null)
	 if(!finalToken){
 		return false
	 }
	//  console.log(454545454,finalToken);
	 
		try {
		// const jwt = require("jsonwebtoken")
			const str = "auth-legacy-token" 
      		const decoded = jwt.verify(finalToken, str)  as any
      		const currentTime = Math.floor(Date.now() / 1000) 
      		if (decoded.exp > currentTime) {
        		return true
      		}
      		return false
		} catch (error) {
		console.log(error);
		return false
		}
		
		}else{
				try {
					console.log(666666,connectionToken);
		// const jwt = require("jsonwebtoken")
			const str = "auth-legacy-token" 
      		const decoded = jwt.verify(connectionToken, str)  as any
      		const currentTime = Math.floor(Date.now() / 1000) 
      		if (decoded.exp > currentTime) {
        		return true
      		}
      		return false
		} catch (error) {
		console.log(error);
		return false
		}
		}
}
}

export type ServerConnectionToken = NoneServerConnectionToken | MandatoryServerConnectionToken;

export class ServerConnectionTokenParseError {
	constructor(
		public readonly message: string
	) { }
}

export async function parseServerConnectionToken(args: ServerParsedArgs, defaultValue: () => Promise<string>): Promise<ServerConnectionToken | ServerConnectionTokenParseError> {
	const withoutConnectionToken = args['without-connection-token'];
	const connectionToken = args['connection-token'];
	const connectionTokenFile = args['connection-token-file'];

	if (withoutConnectionToken) {
		if (typeof connectionToken !== 'undefined' || typeof connectionTokenFile !== 'undefined') {
			return new ServerConnectionTokenParseError(`Please do not use the argument '--connection-token' or '--connection-token-file' at the same time as '--without-connection-token'.`);
		}
		return new NoneServerConnectionToken();
	}

	if (typeof connectionTokenFile !== 'undefined') {
		if (typeof connectionToken !== 'undefined') {
			return new ServerConnectionTokenParseError(`Please do not use the argument '--connection-token' at the same time as '--connection-token-file'.`);
		}

		let rawConnectionToken: string;
		try {
			rawConnectionToken = fs.readFileSync(connectionTokenFile).toString().replace(/\r?\n$/, '');
		} catch (e) {
			return new ServerConnectionTokenParseError(`Unable to read the connection token file at '${connectionTokenFile}'.`);
		}

		if (!connectionTokenRegex.test(rawConnectionToken)) {
			return new ServerConnectionTokenParseError(`The connection token defined in '${connectionTokenFile} does not adhere to the characters 0-9, a-z, A-Z, _, or -.`);
		}

		return new MandatoryServerConnectionToken(rawConnectionToken);
	}

	if (typeof connectionToken !== 'undefined') {
		if (!connectionTokenRegex.test(connectionToken)) {
			return new ServerConnectionTokenParseError(`The connection token '${connectionToken} does not adhere to the characters 0-9, a-z, A-Z or -.`);
		}

		return new MandatoryServerConnectionToken(connectionToken);
	}

	return new MandatoryServerConnectionToken(await defaultValue());
}

// export async function determineServerConnectionToken(args: ServerParsedArgs): Promise<ServerConnectionToken | ServerConnectionTokenParseError> {
// 	const readOrGenerateConnectionToken = async () => {
// 		if (!args['user-data-dir']) {
// 			// No place to store it!
// 			return generateUuid();
// 		}
// 		const storageLocation = path.join(args['user-data-dir'], 'token');

// 		// First try to find a connection token
// 		try {
// 			const fileContents = await fs.promises.readFile(storageLocation);
// 			const connectionToken = fileContents.toString().replace(/\r?\n$/, '');
// 			if (connectionTokenRegex.test(connectionToken)) {
// 				return connectionToken;
// 			}
// 		} catch (err) { }

// 		// No connection token found, generate one
// 		const connectionToken = generateUuid();

// 		try {
// 			// Try to store it
// 			await Promises.writeFile(storageLocation, connectionToken, { mode: 0o600 });
// 		} catch (err) { }

// 		return connectionToken;
// 	};
// 	return parseServerConnectionToken(args, readOrGenerateConnectionToken);
// }
export async function determineServerConnectionToken(args: ServerParsedArgs): Promise<ServerConnectionToken | ServerConnectionTokenParseError> {
    const readOrGenerateConnectionToken = async () => {
        // JWT 密钥
        const jwtSecret = "auth-legacy-token";
        if (!args['user-data-dir']) {
            // 没有存储位置，生成临时 JWT
            const payload = {
                id: generateUuid(),
                exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24小时后过期
            };
            return jwt.sign(payload, jwtSecret);
        }
        
        const storageLocation = path.join(args['user-data-dir'], 'token');

        // 首先尝试读取已存在的 token
        try {
            const fileContents = await fs.promises.readFile(storageLocation);
            const connectionToken = fileContents.toString().replace(/\r?\n$/, '');
            
            // 验证是否是有效的 JWT
            try {
                jwt.verify(connectionToken, jwtSecret);
                return connectionToken;
            } catch (error) {
                console.log("现有 token 无效，生成新 JWT");
            }
        } catch (err) {
            console.log("读取 token 文件失败，生成新 JWT");
        }

        // 生成新的 JWT token
        const payload = {
            id: generateUuid(),
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60) // 7天后过期
        };
        
        const connectionToken = jwt.sign(payload, jwtSecret);

        try {
            // 保存到文件
            await Promises.writeFile(storageLocation, connectionToken, { mode: 0o600 });
            console.log("JWT token 已保存");
        } catch (err) {
            console.log("保存 JWT token 失败");
        }

        return connectionToken;
    };
    
    return parseServerConnectionToken(args, readOrGenerateConnectionToken);
}
//核心处理token认证
export function validateURLToken(req: http.IncomingMessage, connectionToken: ServerConnectionToken): boolean {
    if (!req.url) {
        console.log("❌ 没有 URL");
        return false;
    }

    const parsedUrl = url.parse(req.url, true);
    const token = parsedUrl.query.token as any;
    
	
	const sessionId =  req.headers["user-agent"] || "default"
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
	  
	  if(!finalToken) {
		return false
	  }
    if (!finalToken) {
        console.log("❌ URL 中没有 token 参数");
        return false;
    }

    // 验证 token
    return connectionToken.validate(finalToken,req);
}
export function requestHasValidConnectionToken(connectionToken: ServerConnectionToken, req: http.IncomingMessage, parsedUrl: url.UrlWithParsedQuery) {
	// First check if there is a valid query parameter
	
	const token=parsedUrl.query.token as any
	const sessionId =  req.headers["user-agent"] || "default"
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
	  if(!finalToken) {
		return false
	  }
	 
	if (connectionToken.validate(finalToken,req)) {
		// console.log("验证签名成功:", finalToken)
		return true;
	}

	return false
	// Otherwise, check if there is a valid cookie
	// const cookies = cookie.parse(req.headers.cookie || '');
	// console.log('cookies---',cookies);
	
	// return connectionToken.validate(cookies[connectionTokenCookieName]);
}
