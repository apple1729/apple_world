export class ContentRouter {
  constructor(routes, camera, setRoomActive) {
    this.routes = routes;
    this.camera = camera;
    this.setRoomActive = setRoomActive;
    this.dialog = document.querySelector('#content-panel');
    this.body = this.dialog.querySelector('main');
    this.dialog.querySelector('[data-close]').onclick = () => this.close();
    this.dialog.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.active) { e.preventDefault(); this.close(); }
    });
    window.addEventListener('popstate', () => this.sync());
  }
  open(path) {
    if (this.active || !this.routes[path]) return;
    history.pushState({fromDesk:true}, '', path);
    this.sync();
  }
  close() {
    if (!this.active || this.closing) return;
    this.closing = true;
    if (history.state?.fromDesk) history.back();
    else { history.replaceState(null,'','/'); this.sync(); }
  }
  sync() {
    this.closing = false;
    const path = location.pathname.replace(/\/$/, '');
    const route = this.routes[path.replace(/^(\/\w+)\/[\w-]+$/, '$1')];
    if (route === this.active) return;
    if (this.active) {
      this.request.abort();
      this.dialog.close();
      this.dialog.querySelector('.list-back').hidden = true;
      this.body.replaceChildren();
      this.camera.restore();
      this.setRoomActive(true);
      document.querySelector('canvas').focus({preventScroll:true});
      document.title = '工作桌 · 3D 预览';
    }
    this.active = route;
    if (!route) return;
    this.request = new AbortController();
    this.setRoomActive(false);
    this.camera.focus(route.bounds, () => {
      this.dialog.showModal();
      document.title = route.title + ' · 工作桌';
      this.dialog.setAttribute('aria-label', route.title);
      this.body.textContent = '正在加载…';
      const signal = this.request.signal;
      route.render(this.body, signal).catch(() => {
        if (!signal.aborted) this.body.textContent = '内容暂时无法加载，请返回工作桌后重试。';
      });
    });
  }
}
