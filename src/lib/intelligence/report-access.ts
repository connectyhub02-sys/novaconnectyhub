// Detailed personal records are interactive, single-record panel operations.
const reports = new Set([
  'br.cpf.profile',
  'br.cpf.status',
  'br.cpf.companies',
  'br.phone.records',
  'br.phone.profile',
]);
export const isPanelReport = (code: string) => reports.has(code);
export const canReadPanelReports = (platformAdmin: boolean, role: string) =>
  platformAdmin || role === 'owner' || role === 'admin';
