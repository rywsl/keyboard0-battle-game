# 晶矿轨线

首个可玩的 3D 战斗切片。玩家驾驶白蓝机甲，使用长剑与机械翼，在晶矿前哨和赤焰熔炉间乘矿车往返。机甲采用已确认形象制作的低多边形初模，交互以 `reference/interaction-v1.html` 为冻结基线。

## 本地运行

需要 Node.js 22 或更高版本、支持 WebGL 2 的桌面浏览器和实体键盘。Windows 可双击 `start-game.cmd`，首次构建缺少依赖时会安装依赖。已有 `dist` 时，启动只需要 Node.js。终端与服务保持运行，浏览器打开 `http://127.0.0.1:5187/`。

开发时在项目目录执行

```powershell
npm ci
npm run dev
```

`npm run dev` 会先构建一次再启动。修改代码后运行 `npm run build` 并刷新页面。已经构建时可用 `npm start` 单独启动服务。服务只监听本机回环地址，按 Ctrl+C 停止。端口冲突时可先设置 `$env:PORT='5188'`。

构建后的网页、Three.js、字体和语音均在本地运行，无需 CDN、LLM 或在线推理服务。首次安装构建依赖需要网络。当前未提供桌面安装包或离线缓存服务，需要保留本地服务器。

## 怎么玩

- 点击开始战斗，或输入敌人头顶单词的首字母。同屏首字母唯一，选定后整词锁定。
- 亮起的键帽代表 AI 已准备好一个动作。每个正确字母执行一次动作。空窗输入被忽略，按住按键不会连发。
- 战斗 AI 根据威胁时间决定推进、展翼、斩击和格挡。防御也需要正确输入，能拦截其他敌人的攻击。
- 错字停在当前字母，进入恢复，本词失去暴击资格。零失误完成整词触发暴击和整词语音。
- 停止输入时敌人继续攻击。Esc 或右下角按钮暂停，切换到后台会自动暂停。
- 机体生命耗尽后点击重新挑战。获胜会自动归车，按空格前往下一站。
- 首领可从首页直达。长血条持续战，65% 和 30% 血量阈值切换招式。没有锁血或固定完成词数。
- 右下角提供试听与静音。只播放预生成单词，程序不请求麦克风权限。

## 本阶段范围

包含两站循环、三名守卫、首领三种招式、机体血条、第三人称跟随镜头、关节动画、受击与暴击特效、自动归车和发车动画。恢复时长和伤害数值保留已确认原型，见 `reference/README.md`。

当前词池为从官方大纲逐项核验的 **93 个 5–7 字母单词**，每词有普通和暴击两份播报，共 186 个本地 WAV。当前是词纲子集，尚未接入全量四级词库。模型也尚未达到精细美术成品，完整战役、存档、难度进阶与设置持久化仍未实现。本阶段没有扩展已确认的交互设计。

## 代码和资源

| 路径 | 内容 |
| --- | --- |
| `src/combat.js` | 无渲染依赖的规则 AI 和战斗状态机 |
| `src/geometry.js`、`src/models.js` | 几何缓存、材质、关节角色与矿车 |
| `src/mine.js`、`src/world.js` | 两个 3D 场景、跟随镜头、动作与特效 |
| `src/main.js`、`src/style.css` | 键盘门控、世界坐标键帽、HUD 与自适应布局 |
| `src/lexicon.json` | 已核验单词与大纲印刷页码 |
| `assets/voice`、`src/sound.js` | 整词播报和合成战斗音效 |
| `reference` | 原型冻结快照与已确认形象参考 |
| `tests` | 状态机及真实浏览器回归 |

词纲、语音与依赖来源见 `THIRD_PARTY.md`。语音生成工具只用于构建资源，运行游戏不加载语音模型。遵循用户要求，本次没有听取或转录音频内容，声音验证限于文件存在和浏览器播放事件。播报风格仍需玩家实际试听判断。

## 验证

```powershell
npm test
npm run build
```

本地服务器启动后可运行 `node tests/http.mjs`，核对构建文件内容、全部语音资源响应和 HTTP 状态。

真实浏览器脚本可通过 Playwright CLI 在已打开的本地游戏页面执行

```powershell
npx --yes --package @playwright/cli playwright-cli -s=rail3d open http://127.0.0.1:5187/
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/layout.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/recovery.js
```

浏览器、页面及 CLI 需要提前可用。首次获取 CLI 可能联网。验证截图和第三方原始下载放在忽略的 `output` 目录。测试结果、环境和覆盖边界见 `VERIFICATION.md`。

本仓库按阶段提交。当前未配置 Git 远端，提交保存在本机。
