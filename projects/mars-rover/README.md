# 火星探测展区

[火星车车队](https://hydraxman.github.io/GenWorld/scenes/mars-rover/) · [直达祝融号](https://hydraxman.github.io/GenWorld/scenes/mars-rover/?rover=zhurong) · [地火霍曼转移实验](https://hydraxman.github.io/GenWorld/scenes/mars-rover/transfer/)
· [三维地火轨道馆](https://hydraxman.github.io/GenWorld/scenes/mars-rover/transfer/space/)

## 祝融号：哪些细节有依据？

- [国家航天局「着巡合影」和着陆点全景](https://www.cnsa.gov.cn/n6759533/c6812126/content.html)对照车首两根上扬天线、双目头、前侧仪器和四翼轮廓。[由桅杆望向车尾的照片](https://www.sastind.gov.cn/n10086200/n10086344/c10142924/content.html)对照深色电池串、翼根支座、导线、集热窗金属边圈和车尾碟形天线。它不是从车外拍摄的后视图。
- [行走机构设计团队](https://doi.org/10.1360/SST-2021-0483)给出直径 300 mm、24 道高 5 mm 的轮刺、775 mm 轮间距和主副摇臂结构。[导航相机](https://doi.org/10.1360/SST-2022-0045)双目基线为 270 mm。按[热控团队](https://doi.org/10.1360/SST-2021-0490)区分集热窗和光伏电池；按 [MarSCoDe 团队图 2、4](https://doi.org/10.1007/s11214-021-00836-5)区分甲板指向镜和桅杆相机。
- 点选部件可暂停并拉近观察。摇臂随最终轮轴接地点更新；拆解时轮轴才退出轴座。外形、线束走向、非公开内件和分层位移是教学重建，不是飞行件 CAD、真实拆装规程或受力仿真。

### 复用材质，而非移植别国零件

`extract-materials.py`（Pillow）从本目录已跟踪的 NASA GLB 提取纹理：裁取[勇气／机遇号](https://science.nasa.gov/resource/spirit-and-opportunity-rover-3d-model/)的 `tex_panels` 和配套法线图同一块无标识电池区域，保留电池串细节、重新配色；[毅力号](https://science.nasa.gov/3d-resources/mars-2020-perseverance-rover/)的 `foil_n.jpg` 提供隔热毯皱褶的微法线。底色按 sRGB 读取，法线按非颜色数据读取。新绘制的中国探测器结构不含 NASA 车身贴花。使用祝融号入口只需这三张小贴图，无需下载其他车辆。来源照片不随站点分发。

## 地火转移实验

二维原理图是三维馆行星椭圆模型的黄道面正投影，两者共用轨道根数、开普勒传播和转移弧；不为凸显差异而夸大偏心率。可标示地球或火星的近日点、远日点，读数按空间距离给出。相位实验只改变火星的初始位置：本例中火星领先约 27.3° 时在约 252 天后会合，同向出发则相距约 0.76 AU。它展示的是近霍曼转移，不是某次任务的实际航迹。教学参考：[NASA · Trajectories](https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/)。

在仓库根目录运行 `node --test projects/mars-rover/*.test.mjs`、`npm run test:pages`。构建后以 `PAGES_SCENE=mars-rover` 运行 `npm run qa:pages`，可检查站内预览中的拆解、两个发射窗口和返回车辆。

三维轨道馆默认按 [JPL 表 1](https://ssd.jpl.nasa.gov/planets/approx_pos.html) 的 J2000 长半轴、偏心率、近日点方向、升交点与倾角建模，地月质心轨道近似地球。太阳在焦点，距离不作非线性压缩。行星和飞船按经过时间解开普勒方程。为教学而设的相位使转移弧在火星升交点会合（约 252 天），不是预报星历；切换为共面圆轨道才是严格的霍曼解（约 259 天）。视角可在正交俯视、斜视和天体特写间切换，天体放大不影响轨道位置。

三维展区的四张本地 WebP 只在进入该展区时加载：[Blue Marble 的含云地表图](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)、[USGS Viking 全球着色拼图](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m)、[SDO/AIA 30.4 nm 日面](https://svs.gsfc.nasa.gov/3828/)与 [WISE 红外全天图](https://science.nasa.gov/photojournal/mapping-the-infrared-universe-the-entire-wise-sky-rectangular-format/)。两颗行星使用经纬图和日心光照；太阳展示固定观测日面，不伪造不可见半球。署名和影像处理边界见[站点来源页](https://hydraxman.github.io/GenWorld/credits.html#orbital-imagery)。
