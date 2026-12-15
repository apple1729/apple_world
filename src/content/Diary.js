function button(text, action) {
  const control = document.createElement('button');
  control.textContent = text;
  control.onclick = action;
  return control;
}

const pad = value => String(value).padStart(2,'0');

export async function renderDiary(main, provider, signal) {
  const records = await provider.get('diary', signal);
  if (signal.aborted) return;
  const days = new Map(records.map(item => [item.day, item.title]));
  const initial = location.pathname.split('/')[2];
  const date = /^\d{4}-\d\d-\d\d$/.test(initial) ? initial : '';
  let year = date ? Number(date.slice(0,4)) : new Date().getFullYear();
  let revision = 0;
  const back = main.closest('dialog').querySelector('.list-back');

  function page(title, previous, action, day = '') {
    revision++;
    history.replaceState(history.state, '', day ? '/diary/' + day : '/diary');
    back.hidden = !action;
    back.textContent = previous;
    back.onclick = action;
    const heading = document.createElement('div');
    heading.className = 'chapter-heading diary-heading';
    const label = document.createElement('h1');
    label.textContent = title;
    heading.append(label);
    main.replaceChildren(heading);
    main.scrollTop = 0;
    return heading;
  }
  function grid() {
    const panel = document.createElement('div');
    panel.className = 'diary-grid';
    main.append(panel);
    return panel;
  }
  function months() {
    const heading = page(year + ' 年日记', '', null);
    const controls = document.createElement('div');
    const prev = button('上一年', () => { year--; months(); });
    const next = button('下一年', () => { year++; months(); });
    prev.disabled = year <= 1000;
    next.disabled = year >= 9999;
    controls.append(prev,next);
    heading.append(controls);
    const panel = grid();
    for (let month=1; month<=12; month++) {
      const prefix = year + '-' + pad(month);
      const count = records.filter(item => item.day.startsWith(prefix)).length;
      const control = button(month + ' 月', () => calendar(month));
      const total = document.createElement('small');
      total.textContent = count + ' 篇';
      control.append(total);
      panel.append(control);
    }
  }
  function calendar(month) {
    page(year + ' 年 ' + month + ' 月', '← 全部月份', months);
    const panel = grid();
    panel.classList.add('days');
    const length = new Date(year,month,0).getDate();
    for (let i=1; i<=length; i++) {
      const day = [year,pad(month),pad(i)].join('-');
      const control = button(pad(i), () => read(day));
      control.disabled = !days.has(day);
      control.title = days.get(day) || '暂无公开日记';
      panel.append(control);
    }
    const legend = document.createElement('p');
    legend.textContent = '黑色日期可阅读日记';
    main.append(legend);
  }
  async function read(day) {
    const month = Number(day.slice(5,7));
    const heading = page(days.get(day) || '日记','← '+month+' 月',()=>calendar(month),day);
    const request = revision;
    const time = document.createElement('time');
    time.textContent = day;
    heading.append(time);
    const article = document.createElement('article');
    article.className = 'writing';
    article.textContent = '正在加载…';
    main.append(article);
    try {
      const entry = await provider.get('diary/'+day,signal);
      if (!signal.aborted && request === revision) article.innerHTML = entry.body;
    } catch {
      article.textContent = '这一天暂无公开日记。';
    }
  }
  if (date && Number(date.slice(5,7))>=1 && Number(date.slice(5,7))<=12) await read(date);
  else months();
}
