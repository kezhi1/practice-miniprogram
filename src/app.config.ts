export default defineAppConfig({
  pages: [
    'pages/banks/index',
    'pages/notes/index',
    'pages/review/index',
    'pages/history/index',
    'pages/import/index',
    'pages/bank-detail/index',
    'pages/quiz/index',
    'pages/result/index',
    'pages/wrong/index',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ffffff',
    navigationBarTitleText: '墨·题',
    navigationBarTextStyle: 'black',
    backgroundColor: '#f7f7f5',
  },
  tabBar: {
    color: '#8c8c8c',
    selectedColor: '#111111',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/banks/index',
        text: '刷题',
        iconPath: 'assets/tabbar/practice.png',
        selectedIconPath: 'assets/tabbar/practice-active.png',
      },
      {
        pagePath: 'pages/notes/index',
        text: '笔记',
        iconPath: 'assets/tabbar/notes.png',
        selectedIconPath: 'assets/tabbar/notes-active.png',
      },
      {
        pagePath: 'pages/review/index',
        text: '错题',
        iconPath: 'assets/tabbar/review.png',
        selectedIconPath: 'assets/tabbar/review-active.png',
      },
      {
        pagePath: 'pages/history/index',
        text: '我的',
        iconPath: 'assets/tabbar/mine.png',
        selectedIconPath: 'assets/tabbar/mine-active.png',
      },
    ],
  },
})
