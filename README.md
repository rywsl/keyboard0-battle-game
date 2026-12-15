# 晶矿轨线

一款用英语单词驱动机甲战斗的 3D 单机网页游戏。敲下首字母锁定敌人，每拼完一个音节，机甲就会根据战况出剑、招架或闪避。零失误拼完整词，最后一斩触发暴击。

## 实机通关演示

从晶矿前哨到赤焰熔炉，全程约 1 分 35 秒。点击播放器的扬声器图标，开启游戏配乐、战斗音效和单词播报。

https://github.com/user-attachments/assets/16d392b7-0107-40fa-9556-b33f1a53a076

- **晶矿前哨**：`00:06` 晶矿充能，`00:14` 操作转运吊机，`00:20` 弱点扫描，`00:26` 迎战三名守卫。
- **矿车转场**：`00:46` 登车，穿过隧道抵达赤焰熔炉。
- **赤焰熔炉**：`01:02` 搭滑索登上高台，`01:07` 俯冲发动**绞索斩**，削去熔冠君王 230 点生命，`01:27` 击破首领。

桌面版实机原速连续录制。脚本模拟键鼠操作，保留了停顿、拼错后重输和受击的过程。

## 本地运行

本地构建和启动需要 Node.js 22 或更高版本。游戏需要支持 WebGL 2 的浏览器，可用桌面键鼠或手机触屏游玩。Windows 可双击 `start-game.cmd`，首次构建缺少依赖时会安装依赖。已有 `dist` 时，启动只需要 Node.js。终端与服务保持运行，浏览器打开 `http://127.0.0.1:5187/`。

开发时在项目目录执行

```powershell
npm ci
npm run dev
```

`npm run dev` 会先构建一次再启动。修改代码后运行 `npm run build` 并刷新页面。已经构建时可用 `npm start` 单独启动服务。服务只监听本机回环地址，按 Ctrl+C 停止。端口冲突时可先设置 `$env:PORT='5188'`。

构建后的网页、Three.js、字体和语音均在本地运行，无需 CDN、LLM 或在线推理服务。首次安装构建依赖需要网络。当前未提供桌面安装包或离线缓存服务，需要保留本地服务器。

## 发布与缓存

公网部署用 `npm run build:release`，仅发布 `output/site/`，不要直接上传含测试页的本地 `dist/`。配套的 [Nginx 配置](deploy/nginx.conf) 在容器内监听 8080，站点目录为 `/site/current`。入口页每次校验，未变时返回 304；脚本、样式、天空、开场影片及音频使用带内容摘要的路径，可缓存一年。每种画幅的封面与视频共用摘要。

更新时先合并 `static/` 下的文件，保留旧版本供已打开的页面使用，再一起切换入口页及其 `.gz` 副本。开发服务仍禁用缓存。

## 怎么玩

### 手机触控

横竖屏均可，不需要键盘。手机请访问已部署的网址，本机开发服务默认不对局域网开放。

- **探索**：在左半屏按住拖动，摇杆在落指处出现，轻推走、持续推加速、推到最外圈冲刺，松手停下。右侧滑动环顾；摇杆激活时，另一根手指在其余区域滑动都能转向。
- **互动**：靠近设备后直接点设备上的发光菱形，操作期间移动会中断。清场后点矿车上的亮点上车，坐稳后点「发车」。
- **战斗**：点敌人或头顶词牌，锁定并输入首字母。点空白处优先选正在攻击的敌人，否则选最近的敌人。锁定后逐次点击动作位置的单个字母键帽，直到整词完成；滑动不算点击。

### 流程与桌面操作

- 开场静帧、60 fps 无声短片与 WebGL 预热并行。GPU 就绪时，如果短片已经播放，就对齐镜头、云层和列车并淡入实景；如果图片和视频还没到，就直接显示实景，不再等待。高清天空未到时先用内置的小图，加载后平滑换清晰版。初始化期间只记一次开始请求，不提前计时。
- 外港的指挥楼、储罐检修廊和船坞都在实景中。雷达扫向云海，船坞内外环反向旋转，通勤艇和矿运列车分别经过空中与高架，远端龙门吊在两层栈桥间运送货箱。
- 点击「开始游戏」从晶矿前哨出发。未聚焦按钮时，Enter 或空格也可开始。击破三名守卫后，才能乘矿车前往赤焰熔炉挑战首领。
- 镜头用 1.5 秒从云层和矿塔之间俯下，沿矿轨跟到外港的机甲肩后。开场不接收或缓存字母。开启系统「减少动态效果」或死亡后重新挑战会跳过开场。
- 两站都可以先自由探索。按住 **WASD** 按视角方向移动，先以 5 米/秒步行 1.5 秒，再用 1 秒加速到 6.5 米/秒的重型跑步；按住 **Shift** 可提速至 8.4 米/秒冲刺。停下后重新起步，或突然反向时，从步行开始。机甲上的按键提示在第一次移动后淡出。沿主轨直走约 6.6 秒抵达警戒线，也可以绕行两侧。
- 开始游戏后鼠标锁定并隐藏，探索时移动鼠标环顾，无需按住按键。俯冲、交战和矿车自动运镜。浏览器不允许锁定时仍可按住鼠标左键拖动转向。
- 靠近金色标记，右侧会显示设备用途、收益和本站的《夜班交接簿》。按一次 **E**，机甲会转身抬手，自动完成操作。设备上方显示步骤和进度。移动会中断操作，不消耗次数；再次按 **E** 从头开始。暂停会保留进度。
- **晶矿前哨**：靠近时设备自动展开，不切换镜头。**晶矿充能**（1.8 秒）展开 25 点护盾；**转运吊机**（2 秒）将矿箱放到主轨旁，延迟守卫首轮攻击 1.5 秒；**弱点扫描**（1.6 秒）让本场所有攻击伤害提高 10%，包括暴击和反击。三台设备各可用一次，均可跳过。
- **赤焰熔炉**：沿主轨直走可直接迎战熔冠君王。两侧的突袭机会不能叠加：
  - 左路 **震荡炮台**：按 **E** 充能 1.65 秒，发射即开战。命中后君王眩晕 4 秒，期间可正常拼词进攻。
  - 右路 **上行滑索**：按 **E** 登上检修台。高台可以自由停留、移动，走到前缘按 **E** 施展**绞索斩**。跃下踩住肩甲，刺入背部热芯时扣除首领 1/6 生命（230 点）；抽剑、蹬离并落地后才开始打字，全程约 2.4 秒。不想出手就回到吊具旁按 **E** 下行，仍可用炮台或走主轨。
- 探索时机甲收剑行进，可以观察铜甲巡检、晶翼扫描、重甲搬运和首领吸能。触发警戒后，机甲自动拔剑，敌人停止工作并集结。通常约 1.15 秒后显示词牌并开始战斗（绞索斩约 2.4 秒），此时 WASD 和 E 只参与拼词。
- 地面追击时敌人也会从走过渡到跑。铜甲提速快，擅长绕侧；重甲和首领步幅更大、起步更慢。招式的突进和受击滑行不计入追击加速。
- 输入敌人头顶单词的首字母选定目标。同屏首字母唯一，选定后整词锁定。
- 每词按发音节拍分组，以不同淡色标示。`ability` 使用已确认的 `a / bi / li / ty`。动作位置的键帽只显示下一字母。
- 完成一组拼写产生一个动作。可以提前输入当前整词，普通连招按 200–500 ms 的间隔执行，招架或闪避可提前打断收招。完整输入后继续敲字会被忽略，普通战斗不跨词缓存，按住按键不会连发。
- 本地规则 AI 根据距离选择展翼突刺、换侧斜斩或腾空。连贯输入时，上挑后可以空中追斩并俯冲收尾；停顿太久则重新落地。已缓存的音节也能用于应对新出现的威胁。
- 敌人蓄力时仍可进攻。敌人真正挥击时，AI 优先用尚未命中的一拍或已排队的音节防守。正面来袭倾向于招架反击，侧后夹击更可能喷翼闪避。走位、错字或半个音节不能免伤。
- 闪避只拉开距离，不会反击。下一拍仍攻击原锁定目标。若用末音节闪避，AI 会在下一拍自动补上终结斩，不需再打一次，也不会提前换词或回血。
- 错字停在当前字母，保留已经输入的缓存，本词失去暴击资格。整词的最后一击完成后触发反馈和一次整词语音，零失误获得暴击。
- 每个单词在最后一击实际命中后恢复 10 HP，上限 100。普通完成和零失误都能恢复，预输入本身不回血。
- 击破时短暂慢动作并拉近镜头，此时允许预输下一词，镜头结束后再执行。这个例外最多缓存一词。
- 停止输入时敌人继续攻击。探索、交战和清场后步行时按 **Esc** 释放鼠标并暂停，点击画面继续。切换到后台会自动暂停。损毁或坐稳等待发车时归还指针；重新挑战或按空格发车时再次锁定。
- 生命耗尽时先显示「机体损毁」，约 1.5 秒后淡入「重新挑战」。可直接重试当前站，不必等尾奏播完。
- **两站均需手动上车。** 清场后原地收剑，恢复鼠标环顾和 WASD，可以留在现场或返回货场。金色标记指向矿车并显示距离，走近后按 **E** 上车。约 2.2 秒后坐稳，再按 **空格** 发车；约 5 秒后抵达下一站。熔炉站发车返回晶矿前哨。
- 守卫错峰轮攻。铜甲优先绕向侧后，晶翼会拉开距离找射线，重甲封堵侧移路线。玩家机甲会换侧、撤步、追击，命中后敌人沿受力方向滑退，重甲位移较短。铜甲左右手冲锋连刺，晶翼连续扫射三发脉冲，重甲跃起砸出地面冲击波。三只、两只、单只在场时，合计持续秒伤分别约为 14.8、13.3、10。
- 首领按剩余血量切换招式：高于 65% 时熔岩裂地斩（20 秒伤），降至 65% 时双翼交叉斩（25 秒伤），降至 30% 时过载三连（30 秒伤）。每阶段先发动招牌技，随后按距离穿插回翼横扫、陨火跃砸或熔芯射线及其连招。每段攻击都要单独防守，没有锁血或固定完成词数。
- 裂地斩、跃砸和过载三连蓄力时，首领亮起金色装甲，霸体期间受伤但不退、不被打断，致命攻击仍可击破。AI 优先向空位闪避，退路被堵或出手过晚时招架。
- 秒伤按不防守的完整攻击周期计算，不含登场等待和斩杀慢动作。常规开战的首击在 2 秒后命中。吊机让前哨首击推迟至 3.5 秒；震荡炮台让君王在眩晕结束后才开始第一招的前摇。
- 右下角可切换声音，探索和战斗时还可暂停。除整词播报外，配乐、环境声、战斗与提示音都来自 Pixabay，随游戏本地加载，不请求麦克风权限。

## 本阶段范围

五台机甲使用分件硬甲和独立关节，三名守卫的静态轮廓高度是玩家的 1.19–1.28 倍，熔冠君王为 1.65 倍。详见[同尺度阵容、玩家三视图与 GLB 导出说明](reference/characters/v2/README.md)。

包含两站循环、侧翼守卫、远程压制守卫、重击守卫、首领三阶段变招、机体血条、关节动作、剑光拖尾、火花碎屑和冲击环。守卫约需 2–3 个完美词，首领按血量变招，不设置锁血或固定词数。

选词时从肩后观察。包抄时镜头随参战者的位置平移、拉远，闪避时跟随侧移，地面冲击、突刺和光束仍指向闪避前的位置。普通战斗以矿轨为方向基准，水平偏转控制在同侧约 30° 内，不跟着机甲转身或翻滚。连续换敌时保持同一侧，半词停顿时稍微拉开距离，不退回全景。

- 踏步斩在过肩推进、侧移和高位观察间轮换。横斩侧向跟刀，上挑从低处抬升，展翼突进压低机位追拍。
- 招架先定镜，实际接触后才推近反击。破绽突刺沿攻击方向推近，词尾终结斩从侧面收势。
- 只有实际击破和清场才放大转角。还有敌人时，镜头在慢动作内回到原侧，再执行预输的下一词。清场后扬剑收势，镜头转向矿车，机甲不自动寻路。
- 跟随系统的“减少动态效果”偏好时，战斗改用稳定的后方视角，并关闭动态模糊和震动。

两站共使用五首现代电子摇滚循环配乐和一段独立的损毁尾奏。前哨和熔炉各有探索曲，越过警戒线时，随着敌人集结分别切到守卫战和首领战的曲目。清场收剑后转入舒展的战后旋律，坐稳后不会重播。发车时音乐淡出，保留车轮、轨道信号和隧道风声；刹车时先引入目的地的环境声，下车后再切入当地的探索曲。

机体损毁时，最后一击的余响保留，战斗曲淡出。6.94 秒的摇滚钢琴尾奏只播一次，随后只留前哨低鸣或熔炉火声。提前重试会从尾奏淡入当前站的探索曲。

挥剑按左右手势移动声像，只有实际命中才播放切击。格挡和装甲受击用不同的金属声，完美终结斩叠加破甲声。晶翼每轮扫射只蓄能一次，三次发射各有短促的低频脉冲。熔芯射线叠加重炮与等离子声，直击后才有燃烧尾音。招架时只听到格挡与电弧，闪避保留发射与喷翼声，不播放命中声。普通与暴击播报均使用 0.32 的播放音量。播报期间仅将配乐和环境声分别降至原增益的 74% 和 65%，战斗声与警报保持原有音量。

首领的裂地斩在落点喷出一线火焰，双翼连击用方向相反的切风和交叉刃光，过载三连先放电、再引爆火环。火焰是声画反馈，不产生持续伤害；闪避后地面的火线和冲击波不会跟随玩家。

守卫击破时装甲局部爆炸，约 0.8 秒烧蚀消散。首领先后引爆两侧装甲和核心，约 1.5 秒消散，与机甲原地收剑并行。残骸不会继续影响战斗取景。爆炸碎片、余烬、地面余焰共用一批 160 个实例。

展翼突进先收拢翼片再拍翼，喷口和六个翼尖分别带出蓝白尾迹；接触时才出现冲击环和局部闪光。钢板接收机翼、脚甲、车体的动态投影，金属反射按主光遮蔽程度衰减。脚底与车轮的接触阴影共用一批实例。

晶矿前哨有冷蒸汽与晶尘，赤焰熔炉有双闸岩浆、熔壳和火星。发车时琥珀灯沿轨道亮起、短鸣两声，进站转为青色、提示一声。首领两次变招都会触发红灯、警报与岩浆涌动。减少动态效果时关闭上浮粒子和熔炉激涌，警灯改为缓亮缓灭。

实现时采用守卫 230 HP、首领 1380 HP、完美词基础总伤害 82、普通词 54、招架反击额外 18 的调试数值。它们用于落实战斗时长目标，仍需长期平衡测试。新交互记录在 `reference/combat-v2.md`。原始 `reference/interaction-v1.html` 和 `reference/README.md` 保留冻结版本。

当前词池为从官方大纲逐项核验的 **93 个 5–7 字母单词**，每词有普通和暴击两份播报，共 186 个本地 WAV。尚未接入全量四级词库。93 词均有显式分组，逐词权威音节词典复核尚未完成。完整战役、存档、难度进阶与设置持久化仍未实现。

## 代码和资源

| 路径 | 内容 |
| --- | --- |
| `src/opening.js`、`src/skyline.js`、`src/flight-console.js` | 高空巡游、工业建筑、货列与玻璃终端 |
| `src/exploration.js`、`src/port.js` | 外港、移动碰撞、设备、敌方作业与警戒集结 |
| `src/forge-route.js`、`src/forge-machinery.js` | 熔炉炮台、滑索、高台移动与两种突袭开场 |
| `src/combat.js` | 无渲染依赖的规则 AI 和战斗状态机 |
| `src/tactics.js` | 侧后包抄、射线选择、追击、退路评估、击退与场地边界 |
| `src/actors/`、`src/enemies.js` | 装甲轮廓、骨骼、步态、双骨 IK 和战斗姿态 |
| `src/geometry.js`、`src/models.js` | 场景几何缓存、材质、角色入口与矿车 |
| `src/rendering.js` | 多重采样 HDR、接触阴影、动态模糊、辉光、调色与 SMAA |
| `src/motion.js`、`src/camera.js`、`src/world.js` | 动作节拍、分镜与角度限制、镜头避挡、登车与跨站时序 |
| `src/mine.js`、`src/grounding.js`、`src/effects.js`、`src/skill-fx.js` | 两站与隧道、脚底与车轮接触阴影、粒子池、剑光和敌人技能特效 |
| `src/wreck.js`、`src/pyro.js` | 装甲烧蚀、爆炸碎片、地面火线与火环 |
| `src/atmosphere.js`、`src/signals.js`、`src/propulsion.js`、`src/fx-batch.js` | 熔岩与蒸汽、轨旁信号、翼尖与喷口尾焰、实例批次 |
| `src/main.js`、`src/touch-input.js`、`src/style.css` | 键鼠和多指输入、世界坐标键帽、HUD 与自适应布局 |
| `src/lexicon.json`、`src/syllables.js` | 已核验单词、大纲印刷页码和拼写分组 |
| `assets/voice`、`assets/score`、`src/sound.js`、`src/combat-sfx.js`、`src/sound-bank.js`、`src/soundscape.js` | 整词播报、战斗音效、场景切换与配乐混音 |
| `reference` | 原型冻结快照与已确认形象参考 |
| `tests` | 状态机及真实浏览器回归 |

词纲、语音、配乐、音效与依赖来源见 [第三方说明](THIRD_PARTY.md) 和 [Pixabay 作品清单](tools/pixabay.json)。语音生成工具只用于构建资源，运行游戏不加载语音模型。

## 验证

```powershell
npm test
npm run build
npm run models
node tools/build-render-fixture.mjs
```

本地服务器启动后可运行 `node tests/http.mjs`，核对构建文件、两份音频资源、全部语音与 HTTP 状态。

在新开的 Edge 进程中测量首屏、模拟天空贴图延迟，核对视频与实时场景的交接及静帧回退：

```powershell
npx --yes --package @playwright/cli playwright-cli -s=rail-cover open --browser=msedge about:blank
npx --yes --package @playwright/cli playwright-cli -s=rail-cover run-code --filename tests/cover-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail-cover run-code --filename tests/reel-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail-cover run-code --filename tests/harbor-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail-cover run-code --filename tests/view-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail-cover close
```

如果修改开场机位、天空或建筑，先构建游戏及渲染测试页，再通过上述 Playwright CLI 会话执行 `run-code --filename tools/capture-opening.js`。离线录制按两倍宽高渲染，用无损 PNG 序列导出 4 种桌面画幅到 `output/playwright`（需要数 GB 临时磁盘空间），不包含标题或按钮。运行 `node tools/encode-sky.mjs`（可追加 FFmpeg 可执行文件路径）同时生成 WebP 和无声 MP4。运行 `npm run build` 更新本地游戏。网页只选择一组匹配窗口比例的资源。

首次启动性能需单独使用新浏览器进程，先不要打开游戏。该脚本自行打开首页，验证首屏已准备好装甲着色器、顶点缓冲和顶点数组，并记录俯冲期间的帧间隔：

```powershell
npx --yes --package @playwright/cli playwright-cli -s=rail-cold open about:blank
npx --yes --package @playwright/cli playwright-cli -s=rail-cold run-code --filename tests/opening-cold-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail-cold close
```

其他真实浏览器脚本可通过 Playwright CLI 在已打开的本地游戏页面执行

```powershell
npx --yes --package @playwright/cli playwright-cli -s=rail3d open http://127.0.0.1:5187/
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/opening-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/exploration-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/layout.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/touch-roam-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/touch-battle-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/recovery.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/rendering-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/direction-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/camera-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/atmosphere-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/skills-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/wreck-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/strike-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/tactics-browser.js
npx --yes --package @playwright/cli playwright-cli -s=rail3d run-code --filename tests/sightlines-browser.js
```

浏览器、页面及 CLI 需要提前可用。首次获取 CLI 可能联网。渲染检查会切换至独立测试页，重跑战斗前请先回到游戏首页。验证截图和导出模型放在忽略的 `output` 目录。测试结果、环境和覆盖边界见 `VERIFICATION.md`。

## 许可证

《晶矿轨线》采用 [GNU 通用公共许可证第 2 版](LICENSE)（`GPL-2.0-only`，仅限第 2 版）。第三方依赖和素材保留各自的许可，来源与说明见 [THIRD_PARTY.md](THIRD_PARTY.md)。
