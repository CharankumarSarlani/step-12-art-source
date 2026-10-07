const repository = import.meta.env.VITE_GITHUB_REPOSITORY || '';
export const submissionUrl = /^[\w.-]+\/[\w.-]+$/.test(repository)
  ? `https://github.com/${repository}/issues/new?template=artwork.yml`
  : '';
