import { BadRequestException } from '@nestjs/common';

export const sections = ['thoughts','notes','library','projects','diary'];
export const mediaName = /^[a-f0-9-]{36}\.(png|jpg|webp)$/;

export type Entry = {
  id?: string; updatedAt?: string; title: string; body: string; publish: boolean;
  section?: string; category?: string; summary?: string; day?: string;
  link?: string; github?: string; video?: string; cover?: string;
};

function text(value = '', limit = 300) {
  if (typeof value !== 'string' || value.length > limit) throw new BadRequestException('请检查输入长度');
  return value.trim();
}

function url(value?: string) {
  const link = text(value,2048);
  if (!link || /^\/(?![\/\\])[^\s\\]*$/.test(link)) return link;
  if (!URL.canParse(link) || !['https:','http:'].includes(new URL(link).protocol)) {
    throw new BadRequestException('请填写完整的 http 或 https 网址');
  }
  return link;
}

export function fields(input:Entry) {
  const section = input.section ?? 'thoughts';
  if (!sections.includes(section)) throw new BadRequestException('未知栏目');
  const project = section === 'projects';
  const resource = section === 'library';
  const day = section === 'diary' ? text(input.day,10) : null;
  if (day !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0,10) !== day)) throw new BadRequestException('请选择有效的日记日期');
  const link = project || resource ? url(input.link) : '';
  const summary = project || resource ? text(input.summary,600) : '';
  if (resource && input.publish && (!link || !summary)) throw new BadRequestException('请填写资源简介和链接');
  const cover = project ? text(input.cover) : '';
  if (cover && !/^\/content\/(desk|capsules)\.webp$/.test(cover) &&
      !(cover.startsWith('/api/images/') && mediaName.test(cover.slice(12)))) {
    throw new BadRequestException('请重新上传封面');
  }
  return {
    section, day, link, summary, cover,
    category: project || resource || section === 'notes' ? text(input.category,48) : '',
    github: project ? url(input.github) : '',
    video: project ? url(input.video) : '',
  };
}
