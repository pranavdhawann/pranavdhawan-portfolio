export const PAGE_SOURCES = {
  about: 'About me',
  skills: 'Skills',
  'work-pii': 'PII detection project',
  'work-rag': 'Legal RAG project',
  'work-forecasting': 'Forecasting capstone',
  'client-work': 'Client websites',
  'role-etnyre': 'Etnyre role',
  'role-siva': 'Siva Info role',
  'role-acs': 'ACS internship',
  'role-lumina': 'Lumina Datamatics role',
  'role-hcl': 'HCLTech internship',
  'role-ey': 'EY internship',
  'edu-gwu': 'GWU master’s',
  'edu-manipal': 'Manipal B.Tech',
  writing: 'Writing',
  contact: 'Contact'
};

const MAX_SOURCES = 3;
const SOURCES_LINE = /\n?[ \t]*SOURCES:[ \t]*[^\n]*\s*$/i;

export const sourcesFor = (ids) => [...new Set(Array.isArray(ids) ? ids : [])]
  .filter((id) => Object.hasOwn(PAGE_SOURCES, id))
  .slice(0, MAX_SOURCES)
  .map((id) => ({ id, label: PAGE_SOURCES[id] }));

export const stripSourcesLine = (raw) => raw.replace(SOURCES_LINE, '').trim();
