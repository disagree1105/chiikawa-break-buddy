# 素材与日历来源

核验日期：2026-12-14。

## 2026-12-15 角色与主题扩充

三位角色的经典外观以各自的官网透明 PNG 为身份参考，主题动作通过内置 imagegen 补绘。每个角色、每套皮肤拥有独立的透明 4×4 动作图集，不是给同一只吉伊改颜色，也不是用主题海报替代动画。

参考链接与本地文件：

- [餐厅员工图](https://chiikawa-info.jp/images/restaurant2.jpg) → `assets/references/themes/kfc.jpg`。用户最初标为肯德基，但图中实际为 Chiikawa 餐厅造型；肯德基皮肤另行按红白员工制服补绘，此文件名仅保留最初下载标识，不作为官方肯德基联名证据。
- [麦当劳主题页](https://chiikawawallpaper.com/zh-Hans/tags/chiikawa-mcdonalds)：页面可查阅，图片 CDN 直连返回 403；皮肤采用页面描述的红帽、耳麦与红黄员工服元素补绘，未直接使用站内图片。
- [餐厅 / Cafe](https://chiikawa-info.jp/p21/chiikawa_cafe/nagoya/img/main.jpg) → `assets/references/themes/cafe.jpg`
- [2027 羊年](https://chiikawa-info.jp/chiikawa_happybag27/img/main.jpg) → `assets/references/themes/sheep.jpg`
- [ANA](https://www.ana.co.jp/domestic/theme/chiikawa-jet/img/MV.png) → `assets/references/themes/ana.png`
- [夏日祭](https://chiikawa-info.jp/images/ck_pocket_summerfes2026.jpg) → `assets/references/themes/festival.jpg`
- [天使与恶魔](https://chiikawa-info.jp/p23/tenshi_akuma/fukuoka/img/main.jpg) → `assets/references/themes/angel.jpg`，拆分为两套皮肤。
- [魔法少女](https://chiikawa-info.jp/p22/magical/img/main_2.jpg) → `assets/references/themes/magical.jpg`

三位角色均有经典、睡衣、肯德基、麦当劳、餐厅、羊年、ANA、夏日祭、天使、恶魔、魔法少女、诊所护士、铜锣烧、圣诞主题、三丽鸥联名、寿司、寿司师傅、Baby，共 54 份动作图集，保存为 `assets/{chiikawa,hachiware,usagi}/{skin}-atlas.png`。图集保持生成原文件透明通道，运行时裁切帧；衣橱预览直接取各自动作图集首帧。提示词与生成记录见 `skin-generation.json`。

2026-12-16 新增主题使用用户提供的三张图片作为服装参考，分别保存为 `assets/references/themes/nurse.png`、`dorayaki.png`、`christmas.png`。三位角色各自以经典图集作为身份、线条和动作参考，经内置 imagegen 生成新的透明 4×4 图集。铜锣烧主题采用红头巾与白色工作服，进食帧改用铜锣烧；圣诞主题采用红色贝雷帽与白色绒边披风。完整提示词和生成记录见 [skin-generation-2026-12-16.json](skin-generation-2026-12-16.json)。

四套追加主题使用用户提供的前四张插图和内置 imagegen 制作，[提示词与文件清单](skin-generation-sushi.json)记录了各角色的生成参数。三丽鸥联名按原图配对。寿司使用 2×1 双帧图，只播放睁眼和眨眼。寿司师傅在第 6、7 帧（从 0 开始）展示各自的拿手动作。Baby 使用粉、蓝、黄三色爬服和围兜。

## 官方角色参考

- [动画官网](https://www.anime-chiikawa.jp/) / [角色页面](https://www.anime-chiikawa.jp/chara.html)
- [官方资讯](https://chiikawa-info.jp/)
- [官方商店角色及系列](https://chiikawamarket.jp/collections/)
- [吉伊透明 PNG](https://www.anime-chiikawa.jp/images/bg_top_chiikawa_01.png) → `assets/references/bg_top_chiikawa_01.png`
- [小八透明 PNG](https://www.anime-chiikawa.jp/images/bg_top_hachiware_01.png) → `assets/references/bg_top_hachiware_01.png`
- [乌萨奇透明 PNG](https://www.anime-chiikawa.jp/images/bg_top_usagi_01.png) → `assets/references/bg_top_usagi_01.png`
- [吉伊页脚参考](https://www.anime-chiikawa.jp/images/bg_foot_chiikawa.png) → `assets/references/bg_foot_chiikawa.png`
- 官网 `images/icon.png`、`images/favicon.ico` 保存在同一参考目录；样例使用官网角色参考作为托盘图标。

这些入口提供了可查阅的角色外观和静态透明图。本次未找到或核实可直接覆盖所需全部行为的官方桌宠动画库。官网图片可访问不等于取得可再分发许可；本记录不对素材作开放许可声明。

## 吉伊经典样例动画

`assets/chiikawa/classic-atlas.png` 是通过内置 imagegen 工具生成的透明二维动作图集，以官网吉伊 PNG 为身份与线条风格参考，并非官方动画素材。原图为 1254×1254 RGBA，保留透明通道，程序运行时分为 4×4 单元播放，未改写原图。

帧 0–1：待机 / 眨眼；2–3：饭团 / 咀嚼；4–5：睡眠 / 气泡；6–7：办公 / 打字；8–9：游戏 / 按键；10–13：举手 / 敲屏幕；14–15：举心形提示牌 / 眨眼。

初版吉伊提示词记录在 [animation-prompt.md](animation-prompt.md)。此段记录 0.1.0 的首份图集；新增小八、乌萨奇、睡衣与主题图集的记录见本页上方及 `skin-generation.json`。

## 中国大陆法定工作日日历

采用 [NateScarlet/holiday-cn](https://github.com/NateScarlet/holiday-cn) 整理的 JSON，使用日期与 `isOffDay` 判断放假和补班，并保留原始 `papers` 公告来源。打包 2026、2027 年数据供离线使用；自动更新通过 jsDelivr 获取，失败后尝试 GitHub 原始地址，每次请求限时 12 秒。成功后原子保存至用户目录，不用错误响应覆盖缓存。

- [2026 年数据](https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/2026.json)
- [2027 年数据](https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/2027.json)

缺失年份明确提示并退回周一至周五；手动指定日期始终优先。程序同时检查相邻年度公告中的日期，不将“周末”直接等同于休息日。
