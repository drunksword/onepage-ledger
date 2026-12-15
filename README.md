<h1 align="center">一页账本</h1>
<p align="center"><strong>记一笔咖啡钱，填个名字和金额就够了。</strong></p>
<p align="center">仅限 Android 8.0+　·　不联网　·　不登录　·　无广告　·　免费使用</p>
<p align="center">
  <a href="download/onepage-ledger-1.1.apk?raw=true"><strong>下载 Android APK · v1.1</strong></a>
  &nbsp; · &nbsp; <a href="docs/guide.md">使用与构建指南</a>
</p>

安装即用。打开就是你的账本，家庭、旅行、装修各记各的。没有底部菜单，也不用先选分类。账目只存在手机本地，随时可以整本导出为 **Excel**。

<p align="center">
  <img src="docs/images/books.png" width="24%" alt="首页，选择独立账本">
  <img src="docs/images/ledger.png" width="24%" alt="本月收支和每日明细">
  <img src="docs/images/entry.png" width="24%" alt="记一笔，项目和承担人可选">
  <img src="docs/images/stats.png" width="24%" alt="按项目统计支出">
</p>

## 想多记一点，也很简单

周末去露营，把订金、帐篷租金和停车费都记到「山野露营」。回来后点开统计，看看这趟花了多少、谁承担了多少。点一下金额，还能查到每笔明细。

换手机时，在账本右上角点 **「⋯」→「导出本账本」**，再到新手机首页点 **「导入账本」**。项目和承担人也会一起带过去。卸载前记得逐本备份，导出的 `.xlsx` 是明文文件，请妥善保管。

## 欢迎交给任何 AI Agent 检查

无恶意代码，无广告 SDK，无行为追踪。你可以直接查看 [Android 权限声明](AndroidManifest.xml)、[本地存储与网络限制](MainActivity.java)、[记账逻辑](assets/app.js) 和 [Excel 读写](assets/excel.js)，也可以自己编译。

> 试着问你的 Agent：「请检查这个项目和 APK 有没有联网权限、隐蔽上传或恶意代码。账目存在哪里？什么操作会把数据写到应用外？」

这是一个出于个人需要做的免费项目，没有商业目的。如果你也喜欢这样的极简记账方式，欢迎 **Star**，也欢迎 **Fork**，改成自己用得顺手的样子。
