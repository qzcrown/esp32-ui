# PINLAB — ESP32 引脚控制台前端（CDN / Cloudflare Pages）

本目录是一个可直接发布的静态站点，也是 jsDelivr 的 GitHub 仓库内容（`qzcrown/esp32-ui`）。
界面完全重写自零：暗色仪器风格、SPA 式单页应用、2D 板图 + three.js 3D 模型、引脚点击控制与 PWM 控制。

## 目录结构

```
cdn-github/
├── index.html          完整页面入口（Cloudflare Pages / Workers 静态托管；无设备时自动进入演示模式）
├── _headers            Pages/Workers 响应头（Access-Control-Allow-Origin: *，供设备外壳跨域加载模块）
├── app.css             全部样式（字体从 jsDelivr 加载 Space Grotesk / JetBrains Mono）
├── provision.html      Web Bluetooth (BLE NUS) 配网页，配合 /provision 路径使用
├── provision.js        BLE 配网逻辑（未改动协议）
├── README.md
└── js/
    ├── main.js         启动：探测 /api → 真实设备；否则演示模式
    ├── api.js          真实设备 HTTP API 客户端（仅使用后端既有接口）
    ├── demo.js         浏览器内模拟器（与后端相同的接口形状与行为，仅用于无设备预览/测试）
    ├── pins.js         ESP32 DevKit V1 30 引脚物理排列、能力与警告元数据
    ├── store.js        状态管理：配置/状态同步、自动注册引脚、队列、重启监听、轮询
    ├── ui.js           外壳、顶栏、Inspector 控制台、事件绑定、toast
    ├── view2d.js       内联 SVG 板图（纯手绘，无外部图片）
    ├── view3d.js       three.js 程序化 3D 模型（three@0.180.0 动态 import 自 jsDelivr）
    ├── device-dialog.js 设备面板：概览、WiFi 配网、重启、分块 OTA 文件更新
    ├── sha256.js       纯 JS SHA-256（http 页面没有 crypto.subtle）
    └── util.js         格式化、波形 SVG 等小工具
```

## 两种运行方式

1. **真实设备（主用法）**
   ESP32 上的 `/index.html` 只是一个约 7 KB 的极简外壳。浏览器从 `http://<设备IP>/` 打开页面，外壳先探测
   可用资源源（优先 jsDelivr 主站，600 ms 内未响应则采用更快的 jsDelivr 镜像 fastly / gcore / testingcf，
   再退到 Cloudflare Pages、Workers），从选中的源加载 `app.css` 与 `js/main.js`（当前版本 `@v10`）。
   页面与 `/api` 同源，不需要 CORS，也不会被 HTTPS 混合内容策略拦截；ESP32 上不存放任何业务前端代码。
   - **加载失败不再误弹配网**：只有 `GET /api/status` 显示设备处于 AP / 未联网状态（或打开 `?setup=1`）时才显示
     WiFi 配网表单。若设备已联网（STA 有 IP）但浏览器加载不到任何 CDN，则显示「页面资源加载失败」诊断面板，
     提供「重新加载页面」和「手动打开 WiFi 配网」，不会要求已联网的设备重新配网。
   - 3D 的 three.js 也按 jsDelivr 主站 → fastly → gcore → unpkg 顺序回退；JS 模块走 CORS，`_headers` 为
     Pages/Workers 资源显式加上 `Access-Control-Allow-Origin: *`。

2. **Cloudflare Pages / jsDelivr 直接预览（演示模式）**
   直接打开 `https://esp32-ui.pages.dev/` 或 `https://esp32-ui.qzc-zzz.workers.dev/`：页面没有同源设备
   `/api`，会自动启用 `demo.js` 模拟器（顶栏显示「演示模式 / DEMO」），所有交互（自动注册、电平、PWM、
   重启、配网、OTA）都可用，便于没有硬件时预览或验收 UI。也可用 `?demo=1` 强制演示模式。

   真实设备控制只能通过设备同源页面完成：设备后端没有 CORS 头，HTTPS 页面也无法直接请求局域网 HTTP API。

## 交互说明

- **2D 板图**：手绘 DevKit V1 30 针板图（EN、VP、VN、D34/35、D32/33、D25/26/27、D14/12/13、GND、VIN、
  D23/22、TX0/RX0、D21/19/18、D5、TX2/RX2、D4、D2、D15、GND、3V3）。点击焊盘/标签选择引脚；LED 点与光晕显示
  高电平（青绿）、低电平（灰蓝）、PWM（琥珀，亮度随占空比）；板载 LED 同步响应 GPIO2。
- **3D 模型**：three.js 程序化生成 PCB、金属屏蔽罩 ESP32-WROOM-32E、PCB 天线、CP2102、AMS1117、阻容、
  EN/BOOT 按键、Micro-USB、双侧 30 针排针。支持拖拽旋转、滚轮缩放、悬停 tooltip、单击选中、双击翻转输出引脚，
  支持「重置视角」。WebGL / three.js 加载失败时给出重试界面，不影响 2D 与全部控制功能。
- **数字输出**：按钮为「关 / 开」（OFF / ON），不把 0 V / 3.3 V 用作按钮名；点击调用
  `POST /api/gpio {action:"set", value:0|1}`。D2 与配置名 `led` 是同一物理引脚（GPIO2，接板载 LED），面板用
  「配置名 · led」标签明确标注。
- **PWM**：10-bit 占空比滑块（0–100%，换算 `duty = round(% * 1023 / 100)`）与快捷值；频率使用**对数水平滑块**
  （**10 Hz–1 MHz**，与占空比滑块一致）+ 常用频率 + 精确 Hz 输入，实时显示有效占空比位数与方波预览。
  固件 `pwm.freq()` 实测可接受到 40 MHz（40,000,001 Hz 报错），但 LEDC 自动降低占空比分辨率：
  1 kHz ≈ 16 bit、20 kHz ≈ 11 bit、78.125 kHz ≈ 10 bit、200 kHz ≈ 8 bit、1 MHz ≈ 6 bit、2 MHz ≈ 5 bit、
  20 MHz ≈ 2 bit、40 MHz ≈ 1 bit（且固件 duty 回读异常 1536/98304）。因此应用层把可用上限定为 **1 MHz**
  （仍保留 6-bit / 64 级占空比），2 MHz 以上与 40 MHz 均不开放；后端对 `freq > 1,000,000` 返回 HTTP 400。
  **下限 10 Hz**：该固件低于 10 Hz 会切到 REF_TICK 时钟，实测 ≤6 Hz 触发 `TG1WDT_SYS_RESET` 整机复位
  （8/7 Hz 正常，6/5/4/3/2/1 Hz 全部复位），因此前端与后端（`controller.py` 返回 400）都限制不低于 10 Hz。
  发送 `{action:"pwm", freq, duty}`。
- **推荐范围**：LED 调光 1–20 kHz；一般 PWM/电机 1–50 kHz；需要 ≥10-bit 占空比时 ≤78.125 kHz；
  最高 1 MHz 仅适合对占空比精度不敏感的简单高速脉冲。
- **移动端**：≤960px 单列布局，顶栏右侧对齐；触控设备使用更大点击目标（滑杆 40px、快捷按钮 36px、图标 42px、
  关闭 40px、3D 重置 40px）与 16px 输入框；≤960px 控制台顶部提供「快速选择引脚」下拉框；短横屏（高度 ≤520px）
  自动左右分栏、不产生页面滚动；设置弹窗单列滚动；`/provision` 横屏压缩到一屏。已在 320/360/390/768/844×390
  视口验证无横向溢出。3D 缩放目前仅桌面滚轮，手机端模型自动适配屏幕并可用重置按钮。
- **为什么 50% 占空比下频率越高 LED 越暗**：10 Hz–20 MHz 下 `duty=512` 的 `duty()`/`duty_u16()` 回读均为
  50%，引脚采样高电平比例约 0.50，软件占空比没有随频率变化。变暗来自电气层：ESP32 GPIO 有有限的上升/下降
  时间，LED 有结电容和杂散电容；周期越短，边沿占半周期的比例越大，LED 实际导通时间/平均电流越小。
  MHz 级以上尤其明显；LED 调光建议使用 **1–20 kHz**，该频率范围内 50% 亮度与频率基本无关。
- **退出 PWM**：PWM 运行时「开 / 关」按钮保持可用，点击即发数字 `set`，由后端 `controller.gpio` 先
  `pwm.deinit()`、清理 PWM 与 Pin 缓存再按输出模式重新初始化引脚，真正切回普通 GPIO 输出；另有
  「退出 PWM 并关闭输出」按钮（等价于数字 `set 0`）。设备重启也会恢复数字输出。
- **仅输入引脚**（GPIO34/35/36/39）：以 `mode:"in", pull_up:true` 注册后轮询 `/api/status` 显示实时电平；
  无内部上下拉，界面会提示外接电阻。
- **电源/复位引脚**（EN、GND、VIN、3V3）：只展示说明，不提供控制。
- **自动注册引脚**：后端只认识 `/config.json` 中已登记的 `gpio.<name>`。点击未登记的 GPIO 引脚执行操作时，
  前端先调用 `POST /api/config {action:"set", values:{"gpio.<name>": {...}}}`（`controller.config_action` 对
  `gpio.` 前缀放行，`controller._pin` 按需惰性创建 `machine.Pin`，无需重启），再调用 `/api/gpio`。已有配置名
  （如 `led` → GPIO2，与板载 LED 同脚）会被保留并优先使用，新引脚命名为 `io<GPIO>`。
- **设备面板**（右上角齿轮）：设备/固件/堆/WiFi 概览、`POST /api/provision` WiFi 配网、`POST /api/reboot`、
  分块 OTA 文件更新（16 KB/块，浏览器本地 SHA-256，`/api/update/{begin,chunk,commit}`）。设备重启期间页面显示
  「设备重启中」并自动轮询上线后重新同步配置与状态。
- 顶栏 3 秒轮询 `/api/status`；断线显示「连接中断」，恢复后自动重读配置、清零 PWM 标记并提示。

## 接口契约（HTTP 接口未变）

| 方法 | 路径 | 请求 | 返回 |
|---|---|---|---|
| GET | `/api/status` | - | `{device_id, fw, uptime_s, heap_free, wifi, gpio}` |
| GET | `/api/config` | - | 完整配置对象 |
| GET | `/api/gpio` | - | `{gpio:{name:0/1}}` |
| POST | `/api/gpio` | `{name, action:"set/get/toggle/pwm", value?, freq?, duty?}` | `{ok, result:{name, value}}` |
| POST | `/api/config` | `{action:"get"}` 或 `{action:"set",values:{...}}` | `{ok, result}` |
| POST | `/api/provision` | `{ssid,password}` | `{ok, result}` |
| POST | `/api/reboot` | `{}` | `{ok, result}` |
| POST | `/api/update/begin` | `{path,size,sha256}` | `{ok, result}` |
| POST | `/api/update/chunk?offset=N` | 原始字节（`application/octet-stream`） | `{ok, result:{written}}` |
| POST | `/api/update/commit` | `{}` | `{ok, result}` |

错误返回 `{ok:false, error:"..."}`，HTTP 400/403/404/500。`duty` 为 0–1023（MicroPython `PWM.duty()` 10-bit
用户接口，实际硬件分辨率随频率自动调整）；`freq` 合法范围为 10–1,000,000 Hz（应用可用上限 1 MHz，保留
≥6-bit 占空比；固件虽可配置到 40 MHz，但 2 MHz 以上占空比 ≤5 bit、40 MHz 仅 1 bit 且 duty 回读异常；
低于 10 Hz 会被后端以 400 拒绝，避免固件低频复位）。
后端 `controller.py` 行为补充：`gpio` 的 `set` / `toggle` 在引脚处于 PWM 时会先 `deinit` 并重新初始化该
`machine.Pin`，因此数字操作总是能退出 PWM 并恢复普通 GPIO 输出。
文件更新白名单：`/main.py`、`/core/config.py`、`/core/web.py`、`/core/mqtt.py`、`/core/controller.py`。

## 发布到 GitHub / jsDelivr

`cdn-github/` 同步到公开仓库 `https://github.com/qzcrown/esp32-ui`（`main` 分支），版本标签 `v10`：

```bash
# 在 esp32-project 目录，把 cdn-github 内容同步到公开仓库
git clone https://github.com/qzcrown/esp32-ui.git /tmp/esp32-ui-pub
rsync -a --delete --exclude .git --exclude .wrangler ./cdn-github/ /tmp/esp32-ui-pub/
cd /tmp/esp32-ui-pub
git add -A && git commit -m "feat: PINLAB UI v10 (2D/3D pin console + PWM)"
git tag -f v10 && git push origin main && git push -f origin v10
```

jsDelivr 地址（设备外壳引用的就是这些）：

- `https://cdn.jsdelivr.net/gh/qzcrown/esp32-ui@v10/app.css`
- `https://cdn.jsdelivr.net/gh/qzcrown/esp32-ui@v10/js/main.js`（相对导入其余 `js/*.js`）
- 标签内容不可变；更新前端需发新标签并同步修改 `new_system/index.html` 中的 `@v10`。
- 清缓存：`https://purge.jsdelivr.net/gh/qzcrown/esp32-ui@v10/js/main.js`（按需）。

## 发布到 Cloudflare Pages / Workers

> 经验：始终在 `esp32-project/` 根目录运行 wrangler（`wrangler.jsonc` 已指定 `assets.directory = cdn-github`），
> 不要 `cd` 进 `cdn-github/` 执行，否则 wrangler 会在资源目录里生成 `.wrangler/` 缓存并可能被当作静态资源上传。
> 项目 `esp32-ui` 已创建（`esp32-ui.pages.dev` 生效）。若在新账号重建 Pages 项目，可用 Dashboard 或 Cloudflare API
> `POST /accounts/<id>/pages/projects {"name":"esp32-ui","production_branch":"main"}`；新版 wrangler 的
> `pages project create` 可能直接委托为 Workers 部署。

```bash
# 在 esp32-project/ 根目录执行：部署完整站点（含 index.html、演示模式、/provision）到 Pages
wrangler pages deploy cdn-github --project-name esp32-ui --branch main --commit-dirty=true
# 同时更新 Workers 静态资源（esp32-ui.qzc-zzz.workers.dev）
wrangler deploy
```

- Pages：`https://esp32-ui.pages.dev/`（以及 `/provision`）
- Workers：`https://esp32-ui.qzc-zzz.workers.dev/`（以及 `/provision`）

## 测试

主机单元测试（Python）：

```bash
.venv/bin/python -m unittest discover -s esp32-project/tests -t esp32-project -v
```

`tests/test_shell.py` 校验：设备外壳 < 8 KB、引用 `@v10` CDN 资源、多 CDN 回退与诊断面板存在、CDN 资源与 ES 模块相对
导入可解析、three.js 来自 jsDelivr。前端交互（2D/3D 选择、注册、电平、PWM、输入、重启、OTA、配网）在
无头 Chromium 中通过 Playwright 对演示模式和真实设备分别验证。
