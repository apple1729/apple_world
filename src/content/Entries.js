const labels = {thoughts:'个人思考', notes:'学习笔记', library:'资源库'};
function publicationDate(value) {
  const date = new Date(value);
  const time = document.createElement('time');
  time.dateTime = value;
  time.textContent = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2,'0')).join('.');
  return time;
}

export async function renderEntries(main, provider, signal, section) {
  let revision = 0;
  let category = '';
  const back = main.closest('dialog').querySelector('.list-back');
  back.textContent = section === 'library' ? '← 全部资源' : '← 全部文章';
  back.onclick = () => show();
  async function show(id) {
    const current = ++revision;
    const path = section + (id ? '/' + id : '');
    history.replaceState(history.state, '', '/' + path);
    main.replaceChildren();
    const title = document.createElement('h1');
    title.textContent = labels[section];
    const heading = document.createElement('div');
    heading.className = 'chapter-heading';
    heading.append(title);
    back.hidden = !id;
    const status = document.createElement('p');
    status.textContent = '正在加载…';
    main.append(heading, status);
    try {
      const data = await provider.get(path, signal);
      if (signal.aborted || current !== revision) return;
      if (id) {
        title.textContent = data.title;
        status.remove();
        heading.append(publicationDate(data.publishedAt));
        const article = document.createElement('article');
        article.className = 'writing';
        article.innerHTML = data.body;
        if (section === 'library') {
          const summary = document.createElement('p');
          summary.textContent = data.summary;
          const reason = document.createElement('h2');
          reason.textContent = '推荐理由';
          const resource = document.createElement('a');
          resource.href = data.link;
          resource.textContent = '访问资源 ↗';
          resource.target = '_blank';
          resource.rel = 'noopener noreferrer';
          article.prepend(summary, reason);
          article.append(resource);
        }
        main.append(article);
      } else {
        if (data.length) status.remove();
        else status.textContent = '这里还没有公开的内容。';
        const categories = [...new Set(data.map(item => item.category || '未分类'))];
        if (!categories.includes(category)) category = '';
        const entries = document.createElement('div');
        if (section !== 'thoughts' && data.length) {
          const filters = document.createElement('div');
          filters.className = 'filters';
          for (const name of ['', ...categories]) {
            const button = document.createElement('button');
            button.textContent = name || '全部';
            button.setAttribute('aria-pressed',String(name === category));
            button.onclick = () => {
              category = name;
              for (const control of filters.children) control.setAttribute('aria-pressed',String(control === button));
              for (const row of entries.children) row.hidden = !!name && row.dataset.category !== name;
            };
            filters.append(button);
          }
          main.append(filters);
        }
        main.append(entries);
        for (const item of data) {
          const link = document.createElement('a');
          link.className = 'thought-link';
          link.href = '/' + section + '/' + item.id;
          link.dataset.category = item.category || '未分类';
          link.hidden = !!category && link.dataset.category !== category;
          const label = document.createElement('strong');
          label.textContent = item.title;
          if (item.summary) {
            const summary = document.createElement('small');
            summary.textContent = item.summary;
            label.append(summary);
          }
          link.append(label, publicationDate(item.publishedAt));
          link.onclick = event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            show(item.id);
          };
          entries.append(link);
        }
      }
      main.scrollTop = 0;
    } catch {
      if (!signal.aborted) status.textContent = id ? '这篇文章暂时无法阅读。' : '暂时无法加载文章列表。';
    }
  }
  await show(location.pathname.split('/')[2]);
}
