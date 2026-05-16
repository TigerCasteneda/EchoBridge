const pages = [
  'pages/home/index',
  'pages/records/index',
  'pages/settings/index',
  'pages/login/index',
  'pages/exhibit/index',
  'pages/caption/index',
  'pages/about/index',
  // Phase 2
  'pages/memory/index',
  'pages/community/index',
  'pages/avatar/index',
  'pages/model-preview/index',
  // Admin
  'pages/admin/index',
  'pages/admin/edit',
  'pages/admin/zones',
]

export default defineAppConfig({
  pages,
  tabBar: {
    color: '#6B7280',
    selectedColor: '#0D9488',
    backgroundColor: '#FFFFFF',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/home/index',
        text: '导览',
        iconPath: './assets/icons/home_unselected.png',
        selectedIconPath: './assets/icons/home_selected.png',
      },
      {
        pagePath: 'pages/records/index',
        text: '记录',
        iconPath: './assets/icons/records_unselected.png',
        selectedIconPath: './assets/icons/records_selected.png',
      },
      {
        pagePath: 'pages/settings/index',
        text: '设置',
        iconPath: './assets/icons/settings_unselected.png',
        selectedIconPath: './assets/icons/settings_selected.png',
      },
    ],
  },
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#0D9488',
    navigationBarTitleText: '回声桥',
    navigationBarTextStyle: 'white',
  },
})
