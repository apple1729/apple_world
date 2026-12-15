export class ContentProvider {
  constructor(base = import.meta.env.VITE_CONTENT_API_BASE || '/content/', local = base === '/content/') {
    this.base = base.replace(/\/$/, '');
    this.local = local;
  }
  async get(module, signal) {
    const response = await fetch(this.base + '/' + module + (this.local ? '.json' : ''), {signal});
    if (!response.ok) throw new Error('内容暂时无法加载');
    return response.json();
  }
}
