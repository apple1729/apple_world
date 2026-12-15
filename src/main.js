if (/^\/admin\/?$/.test(location.pathname)) {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  document.title = '文章管理 · 工作桌';
  import('./admin/Admin.tsx').then(({ mount }) => mount(root));
} else {
  import('./desk-viewer.js');
}
