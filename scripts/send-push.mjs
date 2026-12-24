import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, 'data', 'posts');
const APP_ID = (process.env.ONESIGNAL_APP_ID || '').trim();
const REST_API_KEY = (process.env.ONESIGNAL_REST_API_KEY || '').trim();
const SITE_URL = (process.env.SITE_URL || 'https://vicharmint.vercel.app').replace(/\/+$/, '');
const EVENT_NAME = process.env.GITHUB_EVENT_NAME || 'workflow_dispatch';

if (!APP_ID || !REST_API_KEY) {
  console.error('Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY in GitHub Secrets.');
  process.exit(1);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function getAllPublishedPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => readJson(path.join(POSTS_DIR, file)))
    .filter((post) => post && (!post.status || post.status === 'published'))
    .sort((a, b) => {
      const dateDiff = new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
      if (dateDiff !== 0) return dateDiff;
      return Number(b.id || 0) - Number(a.id || 0);
    });
}

function getNewPostFilesFromGit() {
  try {
    const output = execSync('git diff --name-only --diff-filter=A HEAD~1 HEAD', {
      encoding: 'utf8'
    }).trim();
    if (!output) return [];
    return output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => /^data\/posts\/[^/]+\.json$/.test(line));
  } catch {
    return [];
  }
}

function resolveImageUrl(src) {
  if (!src) return `${SITE_URL}/assets/images/brand/og-default.png`;
  if (/^https?:\/\//i.test(src)) return src;
  return `${SITE_URL}/${src.replace(/^\/+/, '')}`;
}

async function sendNotification(post) {
  const articleUrl = `${SITE_URL}/article.html?id=${encodeURIComponent(post.id)}`;
  const payload = {
    app_id: APP_ID,
    target_channel: 'push',
    included_segments: ['Total Subscriptions'],
    headings: {
      en: post.title || 'New Post on VicharMint'
    },
    contents: {
      en: post.excerpt || post.subtitle || 'VicharMint par naya article padhein!'
    },
    url: articleUrl,
    chrome_web_icon: `${SITE_URL}/assets/icons/apple-touch-icon.png`,
    chrome_web_image: resolveImageUrl(post.featuredImage && post.featuredImage.src)
  };

  const response = await fetch('https://api.onesignal.com/notifications?c=push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      Authorization: `Key ${REST_API_KEY}`
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`OneSignal error (${response.status}):`, JSON.stringify(data));
    process.exit(1);
  }

  console.log(`Push sent for post #${post.id} (${post.title}) ->`, JSON.stringify(data));
}

async function main() {
  let postsToNotify = [];

  if (EVENT_NAME === 'push') {
    const addedFiles = getNewPostFilesFromGit();
    postsToNotify = addedFiles
      .map((relPath) => readJson(path.join(ROOT, relPath)))
      .filter((post) => post && (!post.status || post.status === 'published'));

    if (postsToNotify.length === 0) {
      console.log('No newly added published post detected in this push. Skipping notification.');
      return;
    }
  } else {
    const allPosts = getAllPublishedPosts();
    if (allPosts.length === 0) {
      console.log('No published posts found.');
      return;
    }
    postsToNotify = [allPosts[0]];
  }

  for (const post of postsToNotify) {
    await sendNotification(post);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
