export class ValidationError extends Error {}
export function validateReport(data) {
 if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ValidationError('Invalid report.');
 const limits = {type:20,title:100,description:5000,steps:3000,expected:2000,client:100,os:100,version:100,context:3000};
 const report = {};
 for (const [key,max] of Object.entries(limits)) {
  if (data[key] !== undefined && typeof data[key] !== 'string') throw new ValidationError('Invalid field.');
  report[key] = (data[key] || '').trim();
  if (report[key].length > max) throw new ValidationError(`${key} is too long.`);
 }
 if (!['bug','idea','docs','contribution'].includes(report.type) || !report.title || report.description.length < 20 || data.consent !== true) throw new ValidationError('Complete the required fields and privacy acknowledgment.');
 if (report.type !== 'bug') report.steps = report.expected = '';
 return report;
}
