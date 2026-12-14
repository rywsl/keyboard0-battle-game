# 晶矿轨线 · 战斗音效试听素材

独立试听保留原合成音作为基线。正式版只复制选中的 11 个分轨：斩击、命中与格挡反击 B，装甲受击 A，零失误终结斩 A，脉冲 C。
`clips` 是三组分轨候选，每组九个 44.1 kHz、16 位单声道 WAV。没有录音输入。

另有三个不参与试听对比的短分轨，由 `python tools/sfx/combustion.py` 离线生成。爆炸用分频噪声、气压尾音和延迟碎裂；燃烧用慢速湍流与稀疏爆裂；电弧用断续的高频噪声和短扫频。与选中分轨共用能量校准和播报压低。

## 试听

从项目根目录执行 `node tools/sfx/build.mjs`，在已有游戏服务上访问 `http://127.0.0.1:5187/sfx.html`。如未启动，先执行 `npm run dev`。试玩页单独生成，内嵌候选素材，不需要 Python、网络素材服务或额外 npm 依赖。星标只在当前页有效，复制偏好不会更改游戏。

构建时从 Combat 提取相同的战斗事件，试听时用 OfflineAudioContext 对每组分开合成。原版调用归档的 original.js，保留其随机噪声；不带环境和单词语音。每个动作的四个版本按同一加权能量目标缩放，采样峰值不超过 0.70，不等同于主观等响。四连取首词 ability，招架取第一次敌人命中和 110 ms 后的反击。对比布局、自动连播、静音调度和偏好复制可用 Playwright CLI 在已打开的本地试玩服务上执行 `run-code --filename tests/sfx-browser.js` 核查。

## 来源

以下原始素材在作者发布页上标为 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。不分发原包。

- [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) · artisticdude。
  [swishes.zip](https://opengameart.org/sites/default/files/swishes.zip)：swish-4、7、10。
- [Fantasy Sound Effects (Tinysized SFX)](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx) · Vehicle。
  [tinysized.zip](https://opengameart.org/sites/default/files/tinysized.zip)：sword-clash-01、04，knife-sheathe-01，seax-sheathe-01，paralyzer-discharge-01、02。
- [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) · [StarNinjas](https://opengameart.org/users/starninjas)。
  [sword_-_starninjas_1.zip](https://opengameart.org/sites/default/files/sword_-_starninjas_1.zip)：sword.6、8；
  [sword_clash_-_starninjas_0.zip](https://opengameart.org/sites/default/files/sword_clash_-_starninjas_0.zip)：sword_clash.2、5、6、8。

## 选样和重建

只重做 WAV 时才需要 Python（numpy、scipy、soundfile）。将上述四个压缩包放入 `output/sfx`，从项目根目录运行：

```powershell
python tools/sfx/edit.py output/sfx
```

脚本校验 SHA-256 后只按白名单读取包内音效，分析 59 条，打印原始与加工后的测量值。对齐起音后，以 32 ms 窗、约 4 ms 步长统计短时频谱。peak 是能量最强帧的时间，t90 是累计能量达到 90% 的时间，Hz 是频谱重心。tail 为 120 ms 以后的能量占比，ring 为约 48 ms 后、500 Hz 以上最强固定三频格（约 94 Hz）占全段的能量比例。后两项只用来筛短促接触音，不用于评判渐强的破风或蓄力。不是主观听感分数。

例如 metal-hammer-hit-01 的 ring 为 17.32%，sword.4 的峰值在 152 ms 且 ring 为 35.66%，均未选用。用 sword_clash.5、6、8 等起音较早、固定窄带尾音较少的素材，按动作剪辑、降调、限频、叠加风压或扫频。格挡与反击相隔 110 ms，格挡的主体要先结束。下表测量对象是分轨，不含前置破风：

| 组别 | 切击峰值 | 切击 t90 | 切击 ring | 格挡 t90 | 格挡 ring |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 刃风 | 16 ms | 48 ms | 0.60% | 44 ms | 0.83% |
| B 破甲 | 20 ms | 60 ms | 1.58% | 48 ms | 0.38% |
| C 电弧 | 16 ms | 80 ms | 1.61% | 72 ms | 1.90% |
