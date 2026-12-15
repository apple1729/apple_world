import 'reflect-metadata';
import { BadRequestException, Body, ConflictException, Controller, Get, HttpException, Module,
  NotFoundException, Param, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaClient, Prisma } from '@prisma/client';
import { fields, sections, mediaName, type Entry } from './sections.js';
import express, { type Request, type Response } from 'express';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import sanitize from 'sanitize-html';

const db = new PrismaClient();
const hash = promisify(scrypt);
const uploads = resolve('.local', 'images');
const sessions = new Map<string, number>();
const cookieName = 'deskSession';
const sessionDuration = 12 * 3600 * 1000;
const port = Number(process.env.PORT || 4180);

function token(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)deskSession=([a-f0-9]{64})(?:;|$)/)?.[1] || '';
}
function signedIn(req: Request) {
  return (sessions.get(token(req)) || 0) > Date.now();
}
function cleanBody(body: string) {
  return sanitize(body, {
    allowedTags: ['p','strong','em','s','u','blockquote','h2','h3','ul','ol','li','br','pre','code','hr','img','a'],
    allowedAttributes: { img:['src','alt'], a:['href'] },
    allowedSchemes: ['http','https','mailto'],
    exclusiveFilter: frame => frame.tag === 'img' &&
      (!frame.attribs.src?.startsWith('/api/images/') || !mediaName.test(frame.attribs.src.slice(12))),
  });
}

@Controller('api')
class DeskController {
  private failures: number[] = [];

  @Get('session')
  async session(@Req() req: Request) {
    return { signedIn:signedIn(req), setup:!(await db.admin.count()) };
  }

  @Post('session')
  async login(@Body() input: {password:string; setup:boolean}, @Res({passthrough:true}) res: Response) {
    this.failures = this.failures.filter(time => time > Date.now()-60000);
    if (this.failures.length >= 8) throw new HttpException('请一分钟后重试',429);
    if (typeof input?.password !== 'string' || input.password.length < 10 || input.password.length > 128) {
      throw new BadRequestException('密码需要 10 到 128 个字符');
    }
    const admin = await db.admin.findUnique({where:{id:1}});
    if (!admin && input.setup !== true) throw new ConflictException('请刷新后设置管理员密码');
    const [salt, expected] = admin ? admin.password.split(':') : [randomBytes(16).toString('hex')];
    const key = await hash(input.password,salt,64) as Buffer;
    if (admin && !timingSafeEqual(key,Buffer.from(expected,'hex'))) {
      this.failures.push(Date.now());
      throw new UnauthorizedException('密码错误');
    }
    if (!admin) await db.admin.create({data:{id:1,password:salt+':'+key.toString('hex')}});
    for (const [id, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(id);
    const id = randomBytes(32).toString('hex');
    sessions.set(id,Date.now()+sessionDuration);
    res.cookie(cookieName,id,{httpOnly:true,sameSite:'strict',maxAge:sessionDuration,path:'/api'});
    return {signedIn:true};
  }

  @Post('logout')
  logout(@Req() req:Request,@Res({passthrough:true}) res:Response) {
    sessions.delete(token(req));
    res.clearCookie(cookieName,{path:'/api'});
    return {signedIn:false};
  }

  @Get('admin/articles')
  all() { return db.article.findMany({orderBy:{updatedAt:'desc'}}); }

  @Post('admin/articles')
  async save(@Body() input: Entry) {
    if (typeof input?.title !== 'string' || !input.title.trim() || input.title.length > 180 ||
        typeof input.body !== 'string' || typeof input.publish !== 'boolean') {
      throw new BadRequestException('请检查文章标题和正文');
    }
    const body = cleanBody(input.body);
    if (input.publish && !body.includes('<img ') && !sanitize(body,{allowedTags:[]}).trim()) {
      throw new BadRequestException('请先填写正文');
    }
    const old = input.id ? await db.article.findUnique({where:{id:input.id}}) : null;
    const data = {...fields(input), title:input.title.trim(),body,publishedAt:input.publish ? old?.publishedAt ?? new Date() : null};
    try {
      if (!input.id) return await db.article.create({data});
      if (!old || old.section !== data.section || old.updatedAt.toISOString() !== input.updatedAt) {
        throw new ConflictException('内容已在其他窗口更新，请先保存好当前文字再刷新');
      }
      const updated = await db.article.updateManyAndReturn({where:{id:old.id,updatedAt:old.updatedAt},data});
      if (!updated.length) throw new ConflictException('内容发生冲突，请刷新后重试');
      return updated[0];
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('这一天已有日记，请在列表中打开它继续编辑');
      }
      throw error;
    }
  }

  @Post('admin/images')
  async upload(@Body() data:Buffer) {
    if (!Buffer.isBuffer(data)) throw new BadRequestException('图片格式无效');
    let ext;
    if (data.subarray(0,8).toString('hex') === '89504e470d0a1a0a') ext='png';
    if (data.subarray(0,3).toString('hex') === 'ffd8ff') ext='jpg';
    if (data.toString('ascii',0,4)==='RIFF' && data.toString('ascii',8,12)==='WEBP') ext='webp';
    if (!ext) throw new BadRequestException('仅支持 PNG、JPEG 和 WebP 图片');
    const name = randomUUID()+'.'+ext;
    await writeFile(resolve(uploads,name),data,{flag:'wx'});
    return {src:'/api/images/'+name};
  }

  @Get('images/:name')
  async image(@Param('name') name:string,@Req() req:Request,@Res() res:Response) {
    if (!mediaName.test(name)) throw new NotFoundException();
    if (!signedIn(req)) {
      const visible = await db.article.findFirst({
        where:{publishedAt:{not:null},OR:[{cover:'/api/images/'+name},{body:{contains:'src="/api/images/'+name+'"'}}]}, select:{id:true},
      });
      if (!visible) throw new NotFoundException();
    }
    res.sendFile(name,{root:uploads,dotfiles:'allow',cacheControl:false});
  }

  @Get(':section')
  published(@Param('section') section:string) {
    if (!sections.includes(section)) throw new NotFoundException();
    return db.article.findMany({where:{section,publishedAt:{not:null}},orderBy:{publishedAt:'desc'},
      select:{id:true,title:true,publishedAt:true,category:true,day:true,summary:true,cover:true}});
  }

  @Get(':section/:id')
  async read(@Param('section') section:string,@Param('id') id:string) {
    if (!sections.includes(section)) throw new NotFoundException();
    const key = section === 'diary' ? {day:id} : {id};
    const article = await db.article.findFirst({where:{section,...key,publishedAt:{not:null}}});
    if (!article) throw new NotFoundException('文章不存在或尚未公开');
    return article;
  }
}

@Module({controllers:[DeskController]})
class DeskModule {}

await mkdir(uploads,{recursive:true});
await db.$connect();
const app = await NestFactory.create(DeskModule,{bodyParser:false});
app.use((req:Request,res:Response,next:express.NextFunction) => {
  const host = req.headers.host || '';
  if (!['localhost:'+port,'127.0.0.1:'+port].includes(host)) return res.sendStatus(403);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control','no-store');
  if (req.method === 'POST' && req.headers.origin !== 'http://'+host) return res.sendStatus(403);
  next();
});
app.use('/api/admin',(req:Request,res:Response,next:express.NextFunction) => {
  if (!signedIn(req)) return res.status(401).json({message:'请重新登录'});
  next();
});
app.use(express.json({limit:'2mb'}));
app.use('/api/admin/images',express.raw({type:'application/octet-stream',limit:'8mb'}));
app.use(express.static(resolve('dist'),{index:false}));
app.use((req:Request,res:Response,next:express.NextFunction) => {
  if (req.method==='GET' && !req.path.startsWith('/api/')) return res.sendFile(resolve('dist/index.html'));
  next();
});
await app.listen(port,'127.0.0.1');
