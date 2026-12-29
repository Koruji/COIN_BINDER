export type User = {
  id: number;
  email: string;
  username: string;
  created_at: string;
  password_changed_at: string | null;
};

export type SessionUser = User & {
  csrf_token: string;
};

export type Credentials = {
  email: string;
  password: string;
};

export type PasswordChange = {
  current_password: string;
  new_password: string;
  logout_others: boolean;
};

export type Registration = Credentials & {
  username: string;
};
