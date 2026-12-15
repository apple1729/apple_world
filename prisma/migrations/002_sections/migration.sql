ALTER TABLE "Article"
  ADD COLUMN "section" TEXT NOT NULL DEFAULT 'thoughts',
  ADD COLUMN "category" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "summary" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "link" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "github" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "video" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "cover" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "day" TEXT;
CREATE UNIQUE INDEX "Article_day_key" ON "Article"("day");
CREATE INDEX "Article_section_publishedAt_idx" ON "Article"("section", "publishedAt");

-- Import the two existing public projects once so they can be edited or withdrawn.
INSERT INTO "Article" ("id","section","title","category","summary","body","cover","link","github","video","publishedAt","updatedAt")
VALUES
('desk','projects','工作桌','交互场景','一张桌子、一面线索墙，以及一间可以慢慢探索的房间。',
'<p>工作桌是这个网站的入口。观察者可以拖动视角，靠近桌面的物件，再从电脑进入作品列表。</p><p>画面用分层的灰阶区分墙面与家具。档案板上的红线连接纸张，也把视线从桌面引向墙上。</p>',
'/content/desk.webp','/','https://github.com/mrdoob/three.js','',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('capsules','projects','十二枚胶囊','三维物件','十二个不同姿态的小人，收进同一张挂在墙上的药板。',
'<p>胶囊以四列三行排列。透明外壳里，有人在读书，有人在奔跑，也有人抬头仰望。</p><p>下面的短片从整张药板移向其中的细节。也可以打开在线演示，自由调整观察角度。</p>',
'/content/capsules.webp','/?view=calendar','','/content/capsules.webm',CURRENT_TIMESTAMP - INTERVAL '1 second',CURRENT_TIMESTAMP);
