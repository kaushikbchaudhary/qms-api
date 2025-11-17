export const generateComplaintNumber = (): string => {
  const timestampPart: string = Date.now().toString().slice(-6);
  const randomPart: number = Math.floor(1000 + Math.random() * 9000);
  return `${timestampPart}${randomPart}`;
}

export const generateDeviceMaterialIssueNumber = (): string => {
  const timestampPart = Date.now().toString(36).slice(-6).toUpperCase();
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `DMIR-${timestampPart}${randomPart}`;
}

export const generateCapaIdentifier = (): string => {
  const timestampPart = Date.now().toString(36).slice(-6).toUpperCase();
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `CAPA-${timestampPart}${randomPart}`;
}

export const generateNcIdentifier = (): string => {
  const timestampPart = Date.now().toString(36).slice(-6).toUpperCase();
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `NC-${timestampPart}${randomPart}`;
}

export const escapeRegExp = (pattern: string) => {
  return (pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).trim();
}

export const getPublicFilePath = (folder: string, filename: string) => {
  return `uploads/${folder}/${filename}`.replace(/\\/g, '/');
}
