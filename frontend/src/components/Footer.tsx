import { ExternalLink } from 'lucide-react';

const FRIEND_LINKS = [
  { name: '爆枪突击中文维基', url: 'https://bqtj.huijiwiki.com/wiki/' },
];

export function Footer() {
  return (
    <footer className="relative z-10 mt-12 border-t border-border bg-surface-raised/95">
      <div className="max-w-[1280px] 2xl:max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
        <div>
          爆枪英雄军队数据排行榜与趋势分析平台 · 仅供学习交流
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span>友情链接：</span>
          {FRIEND_LINKS.map(link => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-primary-600 font-semibold transition"
            >
              {link.name}
              <ExternalLink className="w-3 h-3 text-neutral-400" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
