# ESP32 管理前端（jsDelivr CDN）

这个文件夹可直接作为 GitHub 仓库根目录使用，里面只放两个静态文件：`app.js`、`app.css`。
页面外壳 `index.html` 留在 ESP32 本地，**不要**放到这里——浏览器必须从设备加载页面，才能与 `/api/...` 同源。

## 发布到 jsDelivr

1. 在 GitHub 新建一个**公开**仓库（例如 `esp32-ui`），把本目录内容推到仓库根目录（`main` 分支）。
   jsDelivr 的 `gh` 端点只服务公开仓库，私有仓库不会生效。
2. 打 tag 并推送：
   ```bash
   git tag v1
   git push origin v1
   ```
3. 得到 CDN 地址：
   - `https://cdn.jsdelivr.net/gh/<用户名>/<仓库名>@v1/app.js`
   - `https://cdn.jsdelivr.net/gh/<用户名>/<仓库名>@v1/app.css`
4. 把 ESP32 上 `/index.html` 中的 `YOUR_USER/esp32-ui@1` 替换成 `<用户名>/<仓库名>@v1`，然后重启设备。
   替换后浏览器打开 `http://<设备IP>/` 即可看到完整界面。

提示：jsDelivr 会按 tag/commit 缓存；修改前端后要打新 tag（或用 `https://purge.jsdelivr.net/gh/...` 清缓存）。

## 工作原理

设备返回的 `index.html` 是一个极简外壳：内联配网表单 + 通过 HTTPS 引用本仓库的 JS/CSS。
浏览器加载页面后，CDN 的 `app.js` 接管界面，调用同源的 `http://<设备IP>/api/...`，因此无需 CORS，
也不会被 HTTPS 页面加载 HTTP 接口的混合内容策略拦截。

## 接口契约

| 方法 | 路径 | 请求 | 返回 |
|---|---|---|---|
| GET | /api/status | - | `{device_id, fw, uptime_s, heap_free, wifi, gpio}` |
| GET | /api/config | - | 完整配置对象 |
| GET | /api/gpio | - | `{gpio:{name:0/1}}` |
| POST | /api/provision | `{ssid,password}` | `{ok,result}` |
| POST | /api/config | `{action:"get"}` 或 `{action:"set",values:{...}}` | `{ok,result}` |
| POST | /api/gpio | `{name,action:"set/get/toggle/pwm",value}` | `{ok,result}` |
| POST | /api/reboot | `{}` | `{ok,result}` |
| POST | /api/update/begin | `{path,size,sha256}` | `{ok,result}` |
| POST | /api/update/chunk?offset=N | 原始字节 | `{ok,result}` |
| POST | /api/update/commit | `{}` | `{ok,result}` |

错误返回：`{ok:false, error:"..."}`，HTTP 状态码 400/403/404/500。

文件更新白名单：`/main.py`、`/core/config.py`、`/core/web.py`、`/core/mqtt.py`、`/core/controller.py`。

SHA-256 在浏览器端用纯 JS 计算（页面是 http，无法用 `crypto.subtle`）。
