import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import './admin.css';

const sections = { thoughts:'个人思考', projects:'项目与作品', notes:'学习笔记', library:'资源库', diary:'日记' };
type Section = keyof typeof sections;
type Article = {
  id?:string; section:Section; title:string; body:string; publishedAt?:string; updatedAt?:string;
  day?:string; category?:string; summary?:string; link?:string; video?:string; github?:string; cover?:string;
};
type Session = { signedIn: boolean; setup?: boolean };
function blank(section:Section):Article {
  const today = new Date();
  today.setMinutes(today.getMinutes()-today.getTimezoneOffset());
  return {title:'',body:'',section,day:today.toISOString().slice(0,10)};
}

async function api(path:string, data?:object) {
  const options:RequestInit = {};
  if (data) {
    options.method = 'POST';
    if (data instanceof File) {
      options.headers = {'Content-Type':'application/octet-stream'};
      options.body = data;
    } else {
      options.headers = {'Content-Type':'application/json'};
      options.body = JSON.stringify(data);
    }
  }
  const response = await fetch('/api/' + path,options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.message || '保存失败，请检查本地服务和文件大小');
  return result;
}

function Workspace({logout}:{logout:()=>void}) {
  const [articles,setArticles] = useState<Article[]>([]);
  const [current,setCurrent] = useState<Article>(()=>blank('thoughts'));
  const {section} = current;
  const project = section === 'projects';
  const resource = section === 'library';
  const diary = section === 'diary';
  const [title,setTitle] = useState('');
  const [dirty,setDirty] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const editor = useEditor({
    extensions:[StarterKit.configure({heading:{levels:[2,3]},link:{openOnClick:false}}), Image],
    onUpdate:()=>{ setDirty(true); setMessage(''); },
  });
  useEffect(() => {
    api('admin/articles').then(setArticles).catch(error=>setMessage(error.message));
  },[]);
  useEffect(() => {
    if (!dirty) return;
    function warn(event:BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);
  function canLeave() {
    return !busy && (!dirty || window.confirm('要放弃尚未保存的修改吗？'));
  }
  function select(article:Article) {
    if (!canLeave()) return;
    setCurrent(article);
    setTitle(article.title);
    editor?.commands.setContent(article.body,{emitUpdate:false});
    setDirty(false);
    setMessage('');
  }
  function change(values:Partial<Article>) {
    setCurrent(previous=>({...previous,...values}));
    setDirty(true);
    setMessage('');
  }
  function field(key:'category'|'summary'|'link'|'github'|'video'|'day',label:string) {
    const limit = key==='category' ? 48 : key==='summary' ? 600 : 2048;
    return <label>{label}<input type={key==='day'?'date':'text'} value={current[key] || ''}
      maxLength={limit} onChange={event=>change({[key]:event.target.value})}/></label>;
  }
  async function save(publish:boolean) {
    if (!editor || busy) return;
    if (!title.trim()) { setMessage('请填写标题'); return; }
    if (!publish && current.publishedAt && !confirm('撤回后，访客将无法查看这篇文章。确认撤回吗？')) return;
    setBusy(true);
    editor.setEditable(false,false);
    try {
      const saved:Article = await api('admin/articles',{
        ...current, title, body:editor.getHTML(), publish,
      });
      setCurrent(saved);
      setArticles(previous => [saved,...previous.filter(item => item.id !== saved.id)]);
      setTitle(saved.title);
      setDirty(false);
      setMessage(publish ? '已发布到「'+sections[section]+'」' : '草稿已保存');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      editor.setEditable(true,false);
      setBusy(false);
    }
  }
  async function upload(file?:File,cover=false) {
    if (!file || !editor || busy) return;
    if (file.size>8*1024*1024) { setMessage('图片需要小于 8 MB'); return; }
    setBusy(true);
    try {
      const image = await api('admin/images',file);
      if (cover) change({cover:image.src});
      else editor.chain().focus().setImage({src:image.src,alt:file.name}).run();
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="workspace">
    <nav>
      <a href="/" target="_blank" rel="noopener">工作桌 ↗</a>
      <select aria-label="内容栏目" value={section} disabled={busy} onChange={e=>select(blank(e.target.value as Section))}>
        {Object.entries(sections).map(([key,label])=><option value={key} key={key}>{label}</option>)}
      </select>
      <button className="new" onClick={()=>select(blank(section))}>＋ 新建{diary?'日记':project?'作品':resource?'资源':'文章'}</button>
      <div className="entries">
        {articles.filter(item=>item.section===section).map(item=><button key={item.id} aria-current={item.id===current.id} onClick={()=>select(item)}>
          <strong>{item.title}</strong>
          <small>{item.publishedAt?'已发布':'草稿'} · {item.day || new Date(item.updatedAt!).toLocaleDateString('zh-CN')}</small>
        </button>)}
      </div>
      <button onClick={()=>{if(canLeave()) logout();}}>退出登录</button>
    </nav>
    <section>
      <header>
        <span role="status">{message || (dirty?'未保存':current.publishedAt?'已发布':'草稿')}</span>
        {current.publishedAt && <a target="_blank" rel="noopener" href={'/'+section+'/'+(diary?current.day:current.id)}>阅读原文 ↗</a>}
        <button disabled={busy} onClick={()=>save(false)}>{current.publishedAt?'撤回为草稿':'保存草稿'}</button>
        <button disabled={busy} className="primary" onClick={()=>save(true)}>{current.publishedAt?'更新发布':diary?'公开日记':'发布'}</button>
      </header>
      <div className="paper">
        <input disabled={busy} className="title" aria-label="文章标题" maxLength={180} placeholder={resource?'资源名称':project?'作品名称':'文章标题'} value={title}
          onChange={event=>{setTitle(event.target.value);setDirty(true);setMessage('');}}/>
        {section!=='thoughts' && <fieldset className="metadata" disabled={busy}>
          {diary ? field('day','日记日期') : field('category','分类')}
          {(project || resource) && <>
            {field('summary','简介')}
            {field('link',project?'在线演示地址':'资源链接')}
          </>}
          {project && <>
            {field('github','GitHub 地址')}
            {field('video','视频直链（MP4 / WebM）')}
            <label>作品封面<input type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{
              upload(e.target.files?.[0],true);e.target.value='';
            }}/></label>
            {current.cover && <div><img src={current.cover} alt="当前封面"/><button onClick={()=>change({cover:''})}>移除封面</button></div>}
          </>}
        </fieldset>}
        {resource && <p>请在下方填写推荐理由。</p>}
        <fieldset disabled={busy} aria-label="格式">
          <button onClick={()=>editor?.chain().focus().toggleHeading({level:2}).run()}>小标题</button>
          <button onClick={()=>editor?.chain().focus().toggleBold().run()}><b>粗体</b></button>
          <button onClick={()=>editor?.chain().focus().toggleBlockquote().run()}>引用</button>
          <button onClick={()=>editor?.chain().focus().toggleBulletList().run()}>列表</button>
          <label>＋ 图片<input hidden type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{
            upload(e.target.files?.[0]); e.target.value='';
          }}/></label>
        </fieldset>
        <EditorContent editor={editor}/>
      </div>
    </section>
  </div>;
}

function Admin() {
  const [session,setSession] = useState<Session>();
  const [error,setError] = useState('');
  useEffect(()=>{api('session').then(setSession).catch(()=>setError('本地服务不可用，请运行 npm start'));},[]);
  if (!session) return <p>{error || '正在连接…'}</p>;
  if (session.signedIn) return <Workspace logout={()=>api('logout',{}).then(setSession)}/>;
  return <div className="login">
    <form onSubmit={async e=>{
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const password = fields.get('password');
      if (session.setup && password!==fields.get('confirm')) {setError('两次密码不一致');return;}
      try {setSession(await api('session',{password,setup:session.setup})); setError('');}
      catch (err) {setError((err as Error).message);}
    }}>
      <a href="/">← 工作桌</a>
      <h1>{session.setup?'设置管理员密码':'登录写作后台'}</h1>
      <label>密码<input type="password" name="password" required minLength={10} maxLength={128}
        placeholder="至少 10 个字符" autoComplete={session.setup?'new-password':'current-password'}/></label>
      {session.setup && <label>确认密码<input type="password" name="confirm" required autoComplete="new-password"/></label>}
      {error && <p role="alert">{error}</p>}
      <button className="primary">{session.setup?'设置密码并进入':'登录'}</button>
    </form>
  </div>;
}
export function mount(root:HTMLElement) {createRoot(root).render(<Admin/>);}
