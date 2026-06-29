// =================================================================
// 安全配置
// =================================================================

/**
 * 允许代理访问的目标 API 域名列表。
 */
const ALLOWED_TARGET_HOSTNAMES = [
  'qrcodeapi.115.com',
  'passportapi.115.com',
];

// =================================================================
// 内嵌 HTML 页面
// =================================================================

const HTML_PAGE = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>115 扫码获取 Cookie</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; line-height: 1.6; padding: 20px; max-width: 600px; margin: auto; background-color: #f4f4f4; }
        h1 { text-align: center; color: #333; }
        .container { background: #fff; padding: 25px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .form-group { margin-bottom: 20px; }
        label { display: block; margin-bottom: 5px; font-weight: bold; }
        select, button { width: 100%; padding: 10px; border-radius: 4px; border: 1px solid #ddd; box-sizing: border-box; }
        button { background-color: #007bff; color: white; border: none; cursor: pointer; font-size: 16px; }
        button:hover { background-color: #0056b3; }
        button:disabled { background-color: #ccc; cursor: not-allowed; }
        #qrcode-container { display: flex; justify-content: center; align-items: center; margin: 20px 0; min-height: 200px; }
        #status { text-align: center; font-size: 1.1em; color: #555; height: 30px; }
        #result-container { margin-top: 20px; }
        textarea { width: 100%; height: 120px; box-sizing: border-box; border: 1px solid #ddd; border-radius: 4px; padding: 10px; font-family: monospace; }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/davidshimjs-qrcodejs@0.0.2/qrcode.min.js"></script>
</head>
<body>
    <div class="container">
        <h1>115 扫码获取 Cookie</h1>

        <div class="form-group">
            <label for="app-select">选择 App 类型:</label>
            <select id="app-select">
                <option value="web" selected>Web</option>
                <option value="android">Android</option>
                <option value="ios">iOS</option>
                <option value="linux">Linux</option>
                <option value="mac">Mac</option>
                <option value="windows">Windows</option>
                <option value="tv">TV</option>
                <option value="alipaymini">支付宝小程序</option>
                <option value="wechatmini">微信小程序</option>
                <option value="qandroid">QAndroid</option>
            </select>
        </div>

        <button id="start-btn">开始登录</button>
        <div id="status">请点击开始登录</div>
        <div id="qrcode-container"></div>
        <div id="result-container" style="display: none;">
            <label for="cookie-result">成功！Cookie 如下:</label>
            <textarea id="cookie-result" readonly></textarea>
        </div>
    </div>

    <script>
        // 代理地址指向自身 Worker，路径 /?target= 触发代理逻辑
        const PROXY_URL = '/?target=';

        const startBtn = document.getElementById('start-btn');
        const appSelect = document.getElementById('app-select');
        const statusDiv = document.getElementById('status');
        const qrcodeContainer = document.getElementById('qrcode-container');
        const resultContainer = document.getElementById('result-container');
        const cookieResultText = document.getElementById('cookie-result');
        let qrcodeInstance = null;

        async function apiRequest(url, options = {}) {
            const targetUrl = PROXY_URL + encodeURIComponent(url);
            const response = await fetch(targetUrl, options);
            if (!response.ok) throw new Error('HTTP 错误! 状态: ' + response.status);
            return response.json();
        }

        async function getQrcodeToken() {
            return apiRequest('https://qrcodeapi.115.com/api/1.0/web/1.0/token/');
        }

        async function getQrcodeStatus(payload) {
            const params = new URLSearchParams(payload).toString();
            return apiRequest('https://qrcodeapi.115.com/get/status/?' + params);
        }

        async function postQrcodeResult(uid, app) {
            const apiUrl = 'https://passportapi.115.com/app/1.0/' + app + '/1.0/login/qrcode/';
            const payload = new URLSearchParams({ app, account: uid });
            return apiRequest(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: payload
            });
        }

        function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

        startBtn.addEventListener('click', async () => {
            startBtn.disabled = true;
            statusDiv.textContent = '正在获取二维码...';
            qrcodeContainer.innerHTML = '';
            resultContainer.style.display = 'none';

            try {
                const tokenResult = await getQrcodeToken();
                if (!tokenResult?.data?.qrcode) throw new Error('获取二维码 token 失败');

                const qrcodeToken = tokenResult.data;
                const qrcodeData = qrcodeToken.qrcode;
                delete qrcodeToken.qrcode;

                if (qrcodeInstance) {
                    qrcodeInstance.makeCode(qrcodeData);
                } else {
                    qrcodeInstance = new QRCode(qrcodeContainer, {
                        text: qrcodeData, width: 200, height: 200,
                        correctLevel: QRCode.CorrectLevel.H
                    });
                }

                while (true) {
                    await delay(2000);
                    const statusResult = await getQrcodeStatus(qrcodeToken);
                    const status = statusResult?.data?.status;

                    if (status === 0) { statusDiv.textContent = '[状态=0] 等待扫描...'; }
                    else if (status === 1) { statusDiv.textContent = '[状态=1] 已扫描, 等待确认...'; }
                    else if (status === 2) {
                        statusDiv.textContent = '[状态=2] 已确认登录!';
                        const finalResult = await postQrcodeResult(qrcodeToken.uid, appSelect.value);
                        if (finalResult?.data?.cookie) {
                            cookieResultText.value = Object.entries(finalResult.data.cookie)
                                .map(([k, v]) => k + '=' + v).join('; ');
                            resultContainer.style.display = 'block';
                            statusDiv.textContent = '登录成功!';
                        } else {
                            throw new Error('获取 Cookie 失败');
                        }
                        startBtn.disabled = false;
                        return;
                    } else if (status === -1) { throw new Error('二维码已过期'); }
                    else if (status === -2) { throw new Error('已取消登录'); }
                }
            } catch (error) {
                statusDiv.textContent = '错误: ' + error.message;
                console.error(error);
                startBtn.disabled = false;
            }
        });
    </script>
</body>
</html>`;

// =================================================================
// Worker 主逻辑
// =================================================================

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const targetUrlString = url.searchParams.get('target');

    // 没有 target 参数 → 返回 HTML 页面
    if (!targetUrlString) {
      return new Response(HTML_PAGE, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    // 有 target 参数 → 执行代理逻辑
    let targetUrl;
    try {
      targetUrl = new URL(targetUrlString);
    } catch (e) {
      return new Response('Error: Invalid "target" URL provided', { status: 400 });
    }

    if (!ALLOWED_TARGET_HOSTNAMES.includes(targetUrl.hostname)) {
      return new Response(`Target host '${targetUrl.hostname}' is not allowed.`, { status: 403 });
    }

    // 处理 CORS 预检
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': request.headers.get('Origin') || '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    // 转发请求
    const proxyRequest = new Request(targetUrl, {
      method: request.method,
      headers: request.headers,
      body: request.body,
    });

    const response = await fetch(proxyRequest);
    const newResponse = new Response(response.body, response);

    const origin = request.headers.get('Origin') || '*';
    newResponse.headers.set('Access-Control-Allow-Origin', origin);
    newResponse.headers.set('Vary', 'Origin');

    return newResponse;
  },
};
