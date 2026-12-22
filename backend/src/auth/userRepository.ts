import type { DatabaseSync } from 'node:sqlite';
import type { User } from '../../../shared/contracts.ts';

export interface StoredUser extends User {
  passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<StoredUser | null>;
}

export function createSqliteUserRepository(db: DatabaseSync): UserRepository {
  return {
    async findByEmail(email) {
      const row = db.prepare('SELECT email, name, password_hash AS passwordHash FROM users WHERE email = ?').get(email);
      return row ? (row as unknown as StoredUser) : null;
    },
  };
}
