# 115-fetch-cookie

扫码读取 115 Cookie

## 简介

本项目通过扫描二维码获取 115 网盘的 Cookie。由于浏览器跨域限制，使用 Cloudflare Worker 同时承担**页面托管**和 **CORS 代理**两个角色，无需分开部署。

## 一键部署到 Cloudflare Workers

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/yelc66/115-fetch-cookie)

> 点击按钮后，授权 Cloudflare 访问你的 GitHub，即可自动完成部署。

部署完成后访问 Worker 分配的地址（如 `https://115-fetch-cookie.your-name.workers.dev`）即可使用，无需任何额外配置。

---

## 手动部署（使用 Wrangler CLI）

```bash
# 安装 Wrangler
npm install -g wrangler

# 登录 Cloudflare
wrangler login

# 部署
wrangler deploy
```

---

## 手动部署（Cloudflare 控制台）

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. 进入 **Workers & Pages** → **Create** → **Create Worker**
3. 将 `worker_index.js` 的内容粘贴到编辑器
4. 点击 **Save and Deploy**

---

## 项目结构

```
worker_index.js   # 唯一需要部署的文件，页面 + 代理合二为一
wrangler.toml     # Wrangler CLI 配置
index.html        # 独立 HTML（备用，需手动配置 PROXY_URL）
```

## 工作原理

- 访问 Worker 根路径（无参数）→ 返回内嵌的 HTML 扫码页面
- 访问 `/?target=<url>` → 代理转发请求到 115 API，解决 CORS 问题
- 页面和代理同域，CORS 问题自动消失，无需配置白名单
