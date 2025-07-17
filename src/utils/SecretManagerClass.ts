export class SecretManagerClass {
  ENCRYPTION_KEY: string;
  IV_STRING: string;

  constructor(ENCRYPTION_KEY: string, IV_STRING: string) {
    this.ENCRYPTION_KEY = ENCRYPTION_KEY;
    this.IV_STRING = IV_STRING;
  }

  setENCRYPTION_KEY(ENCRYPTION_KEY: string) {
    this.ENCRYPTION_KEY = ENCRYPTION_KEY;
  }

  setIV_KEY(IV_STRING: string) {
    this.IV_STRING = IV_STRING;
  }
}
