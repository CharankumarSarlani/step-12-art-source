export function createGitHubClient(repository, token, fetchApi = fetch) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository || ''))
    throw new Error('Set GITHUB_REPOSITORY to owner/repository.');
  if (!token) throw new Error('Set GH_TOKEN to a GitHub token with access to this repository.');

  async function request(path) {
    const response = await fetchApi(`https://api.github.com/repos/${repository}/${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`GitHub API request failed (HTTP ${response.status}).`);
    return response.json();
  }

  async function listApprovedIssues() {
    const issues = [];
    for (let page = 1; ; page++) {
      const batch = await request(
        `issues?state=all&labels=artwork,publish-artwork&per_page=100&page=${page}`,
      );
      issues.push(...batch);
      if (batch.length < 100) return issues;
    }
  }

  return { listApprovedIssues };
}
