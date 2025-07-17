// import { executeQuery } from "../config/pgClient";
import { User } from "../models/userModel";

export const createUser = async (username: string, email: string, name?: string): Promise<any> => {
  // const result = await executeQuery(
  //   "INSERT INTO users (username, email, name) VALUES ($1, $2, $3) RETURNING *",
  //   [username, email, name]
  // );
  // return result.rows[0];

  return true
}

export const getUserById = async (id: number): Promise<any> => {
  // const result = await executeQuery(
  //   "SELECT * FROM users WHERE id = $1",
  //   [id]
  // );
  // return result.rows.length ? result.rows[0] : null;
  return true
}