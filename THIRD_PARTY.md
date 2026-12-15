# 第三方来源

## Three.js

使用版本 `0.180.0`，MIT 许可证。完整许可证随构建复制为 `dist/three-license.txt`。依赖由 `package-lock.json` 固定。esbuild `0.25.12` 为构建工具，无运行时加载需求。

## 英语词纲

核验依据为教育部教育考试院网站提供的《全国大学英语四、六级考试大纲（2016 年修订版）》PDF。原始地址为

```text
https://cet.neea.edu.cn/res/Home/1704/55b02330ac17274664f06d9d3db8249d.pdf
```

文件 SHA-256 为 `9166d3c03b7bc43abd9d9df91bd2ef8085b4419286f1e5ca100dea68f3cfd1f1`。检索 PDF 第 21–149 页，即印刷页 16–144，排除带六级星号的条目。选取候选表中在未加星条目内完整匹配的 5–7 字母单词，包含主词和大纲列出的派生词，共 93 个。`src/lexicon.json` 记录对应印刷页码，未将完整 PDF 打包分发。

复核工具需要 Python 与 pypdf

```powershell
python tools/verify-words.py output/syllabus.pdf
```

这份子集不等同于完整四级词纲，也不声称覆盖全部考试词汇。音素来自 `tools/words.txt` 的静态表，尚未进行逐词人工听音验收。

## 单词播报

本地资源由 Kokoro-82M ONNX 预生成，使用 `af_heart` 和 `af_bella` 的混合音色。普通和暴击使用不同的混合比例、速度和后处理参数。游戏只加载生成的 WAV，不分发、下载或执行模型权重。

模型仓库及其上游为

```text
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
https://huggingface.co/hexgrad/Kokoro-82M
```

2026-12-14 查询的模型卡标示 Apache-2.0。随附 `LICENSES/Kokoro-Apache-2.0.txt` 保存该许可证全文。此处记录模型来源和许可声明，不对生成音频作独立权利保证。

复现工具为 `tools/voices.py`，需要 numpy、scipy 和 onnxruntime。传入目录需包含重命名为 `kokoro.onnx` 的权重、`tokenizer.json`、`af_heart.bin` 和 `af_bella.bin`，均在同一层。权重 SHA-256 为 `fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478`。脚本会校验此哈希，并跳过已有 WAV。

```powershell
python tools/voices.py path/to/local-model
```

不读取麦克风，不将音频输入发给任何模型。本次仅核对生成结果的文件存在、播放开始与结束事件，未听取或转录音频内容。

## Pixabay 配乐、场景音与音效

除上节的整词播报外，游戏使用下列 27 条来自 Pixabay 的免费作品。作品适用 [Pixabay Content License](https://pixabay.com/service/license-summary/) 和 [服务条款](https://pixabay.com/service/terms/)，不属于本项目的 GPL-2.0-only 授权范围。仅随游戏和实机演示使用，不得将这些素材单独转售或分发为素材库。

- 晶矿前哨：[Just a Click Away](https://pixabay.com/music/build-up-scenes-just-a-click-away-sci-fi-background-music-109864/) · OB-LIX，配合 SoundReality 的工业低鸣。
- 赤焰熔炉：[Dark Sci-Fi Cyberpunk Trailer](https://pixabay.com/music/suspense-dark-sci-fi-cyberpunk-trailer-201657/) · SigmaMusicArt，配合 AudioPapkin 的炉火声。
- 车轮和风声：freesound_community、SoundReality。轨道信号取自 Garuda1982（freesound_community）的列车实录；变招警报来自 freesound_community，扫描、设备确认与错字来自 RescopicSound 的 Modern Interface 系列。
- 挥剑、斩击、格挡、装甲、喷翼、电弧、重踏、爆炸与火焰：DavidDumaisAudio、DRAGON-STUDIO、AudioPapkin、Audley_Fergine、BiWw。
- 充能、等离子与命中：RescopicSound；晶翼脉冲：[Single Shot Bass Heavy 02](https://pixabay.com/sound-effects/film-special-effects-sci-fi-weapon-single-shot-bass-heavy-02-316418/) · DavidDumaisAudio；熔芯射线：[Ultra-Heavy Cannon B](https://pixabay.com/sound-effects/film-special-effects-08-weaponry-ultra-heavy-cannon-b-343781/) · Snoops_Audio。

源码中的 `tools/pixabay.json`（构建后为 `score/pixabay.json`）列出每个声音的作者、作品页、下载原件 SHA-256 和选段。游戏只分发按事件编排的两份索引音轨，不包含独立下载原件；运行时按游戏事件切换、叠放、调整声像与音量。没有振荡器、噪声生成或合成补音。

正常构建不需要 FFmpeg 或访问 Pixabay。如需重建音轨，请从清单中对应的作品页下载 MP3，保留文件名末尾的作品编号。安装含 libmp3lame 的 FFmpeg（或设置 `FFMPEG` 指向可执行文件），运行 `node tools/pack-score.mjs <下载目录>`，再执行 `npm run build`。脚本校验原件，截取游戏所用部分、对齐起音、滤除次低频和部分刺耳高频、调整响度与淡入淡出并编码。不同编码器版本的输出字节可能不同。

## 项目造型

玩家、敌人、矿车、场景与特效均由项目中的几何代码构建。`reference` 中图像用于与本对话已确认形象比对，运行时不将这些图像作为角色贴图。
