function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function picture(project) {
  const img = element('img');
  img.src = project.cover;
  img.alt = project.alt || project.title;
  return img;
}

function external(label, url) {
  const a = element('a', label + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

export async function renderProjects(main, provider, signal) {
  const projects = await provider.get('projects', signal);
  if (signal.aborted) return;
  const back = main.closest('dialog').querySelector('.list-back');
  let revision = 0;
  function list(focusIndex) {
    revision++;
    history.replaceState(history.state, '', '/projects');
    back.hidden = true;
    const grid = element('div');
    grid.className = 'project-grid';
    projects.forEach((project, index) => {
      const card = element('button');
      card.className = 'project-card';
      card.type = 'button';
      if (project.cover) card.append(picture(project));
      card.append(element('small', project.category), element('strong',project.title), element('p',project.summary));
      card.onclick = () => detail(project.id,index);
      grid.append(card);
    });
    const heading = element('div');
    heading.className = 'chapter-heading';
    heading.append(element('h1','项目与作品'));
    main.replaceChildren(heading,grid);
    if (!projects.length) main.append(element('p','还没有公开的作品。'));
    grid.children[focusIndex]?.focus();
  }
  async function detail(id,index) {
    const request = ++revision;
    back.textContent = '← 作品列表';
    back.hidden = false;
    back.onclick = () => list(index);
    history.replaceState(history.state, '', '/projects/' + id);
    main.textContent = '正在加载…';
    let project;
    try {
      project = await provider.get('projects/' + id, signal);
    } catch {
      if (!signal.aborted && request === revision) main.textContent = '这件作品暂时无法查看。';
      return;
    }
    if (signal.aborted || request !== revision) return;
    const article = element('article');
    const heading = element('div');
    heading.className = 'chapter-heading';
    heading.append(element('h1',project.title));
    article.innerHTML = project.body;
    if (project.cover) article.prepend(picture(project));
    if (project.video) {
      const video = element('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      if (project.cover) video.poster = project.cover;
      video.src = project.video;
      video.setAttribute('aria-label', project.title + '展示短片');
      article.append(video);
    }
    const links = element('footer');
    if (project.link) links.append(external('在线演示',project.link));
    if (project.github) links.append(external('GitHub',project.github));
    article.append(links);
    main.replaceChildren(heading,article);
    main.scrollTop = 0;
    back.focus();
  }
  const id = location.pathname.split('/')[2];
  if (id) await detail(id, projects.findIndex(item=>item.id===id));
  else list();
}
