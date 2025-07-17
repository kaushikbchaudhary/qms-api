export interface User {
  id: number;
  username: string;
  email: string;
  name?: string;
  bonus_amount: number;
  created_at: Date;
  updated_at: Date;
}