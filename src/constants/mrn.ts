export type MrnType =
  | 'patient'
  | 'visit'
  | 'deviceRequest'
  | 'invoice'
  | 'complaint'
  | 'capa'
  | 'nc'
  | 'kit'
  | string;

export const DEFAULT_SEQUENCE_SIZE = 4;
