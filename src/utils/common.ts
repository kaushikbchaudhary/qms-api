export const generateComplaintNumber = (): number => {
  const timestampPart: string = Date.now().toString().slice(-6);
  const randomPart: number = Math.floor(1000 + Math.random() * 9000);
  return parseInt(`${timestampPart}${randomPart}`);
}

export const escapeRegExp = (pattern: string) => {
  return (pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).trim();
}

export const getPublicFilePath = (folder: string, filename: string) => {
  return `uploads/${folder}/${filename}`.replace(/\\/g, '/');
}
