import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUT_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(OUT_DIR, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  if (!days.length) {
    return {
      currentStreak: { count: 0, start: null, end: null },
      longestStreak: { count: 0, start: null, end: null, dates: [] }
    };
  }

  // Sort chronologically
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  let longestCount = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let runCount = 0;
  let runStart = null;
  let runDates = [];

  for (const day of sorted) {
    if (day.contributionCount > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      runDates.push(day.date);
      if (runCount > longestCount) {
        longestCount = runCount;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      runCount = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: count backwards from today (or yesterday if today has 0)
  let currentCount = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = sorted.length - 1;

  if (idx >= 0 && sorted[idx].contributionCount === 0) {
    idx -= 1; // allow today to still be 0 without breaking yesterday's streak
  }
  while (idx >= 0 && sorted[idx].contributionCount > 0) {
    if (currentEnd === null) currentEnd = sorted[idx].date;
    currentStart = sorted[idx].date;
    currentCount += 1;
    idx -= 1;
  }

  return {
    currentStreak: { count: currentCount, start: currentStart, end: currentEnd },
    longestStreak: { count: longestCount, start: longestStart, end: longestEnd, dates: longestDates }
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN found in environment; skipping live GitHub fetch (render will use sample data if no cached data exists).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username }
    })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL API error (${res.status}): ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repoNodes = user.repositories?.nodes || [];
  const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  // Aggregate language sizes across owned non-fork public repos
  const langMap = new Map();
  let totalLangBytes = 0;
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      const size = edge.size || 0;
      if (!name || size <= 0) continue;
      totalLangBytes += size;
      const prev = langMap.get(name) || { name, size: 0, color: edge.node?.color || '#E1141A' };
      prev.size += size;
      langMap.set(name, prev);
    }
  }

  const languages = [...langMap.values()]
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      size: l.size,
      color: l.color,
      percent: totalLangBytes > 0 ? Math.round((l.size / totalLangBytes) * 1000) / 10 : 0
    }));

  const calendar = user.contributionsCollection?.contributionCalendar;
  const weeks = calendar?.weeks || [];
  const allDays = weeks.flatMap((w) => w.contributionDays || []);
  const streaks = computeStreaks(allDays);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    followers: user.followers?.totalCount || 0,
    stats: {
      commits:
        (user.contributionsCollection?.totalCommitContributions || 0) +
        (user.contributionsCollection?.restrictedContributionsCount || 0),
      prs: user.pullRequests?.totalCount || 0,
      issues: user.issues?.totalCount || 0,
      stars: totalStars,
      repos: user.repositories?.totalCount || 0
    },
    languages,
    calendar: {
      totalContributions: calendar?.totalContributions || 0,
      weeks
    },
    streaks
  };

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');
  console.log(`Fetched GitHub data for @${username} -> ${path.relative(ROOT, OUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
