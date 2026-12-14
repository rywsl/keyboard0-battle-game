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

## 战斗分轨

`dist/sfx` 中的 A/B/C 分轨源自以下 CC0 音效包；本项目做了剪辑、变速、滤波和混合。素材清单、校验和复现见源码中的 `tools/sfx/README.md` 和 `tools/sfx/edit.py`。

- artisticdude · [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack)
- Vehicle · [Fantasy Sound Effects](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx)
- StarNinjas · [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes)

另有爆炸、燃烧和电弧三个音效由 `tools/sfx/combustion.py` 生成，不含外部录音。

## 项目造型

玩家、敌人、矿车、场景与特效均由项目中的几何代码构建。`reference` 中图像用于与本对话已确认形象比对，运行时不将这些图像作为角色贴图。
