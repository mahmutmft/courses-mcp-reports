export const categories = {
  bug: { title: 'Bug report', prefix: 'Bug', description: 'Something isn’t working as expected.', detail: 'What happened?', placeholder: 'Describe the problem and how it affects you.' },
  idea: { title: 'Feature request', prefix: 'Feature', description: 'An idea to make Courses MCP better.', detail: 'What would you like to see?', placeholder: 'Describe your idea, the problem it solves, and who it helps.' },
  docs: { title: 'Documentation', prefix: 'Docs', description: 'Help make the docs clearer.', detail: 'What needs improving?', placeholder: 'Share the documentation page and what is missing or unclear.' },
  contribution: { title: 'Contribution', prefix: 'Contribution', description: 'Offer your skills or share your work.', detail: 'How would you like to contribute?', placeholder: 'Tell us what you would like to work on. Include a pull request link if you have one.' },
};
export function buildReport(data) {
  const category = categories[data.type] ?? categories.bug;
  const section = (title, value) => value?.trim() ? `## ${title}\n${value.trim()}\n` : '';
  const body = [section('Type', category.title), section(category.detail, data.description), ...(data.type === 'bug' ? [section('Steps to reproduce', data.steps), section('Expected behavior', data.expected)] : []), section('Environment', [data.client && `MCP client: ${data.client}`, data.os && `Operating system: ${data.os}`, data.version && `Courses MCP version: ${data.version}`].filter(Boolean).join('\n')), section('Additional context', data.context)].filter(Boolean).join('\n');
  const title = `[${category.prefix}] ${data.title.trim()}`;
  return { title, body, markdown: `# ${title}\n\n${body}` };
}
