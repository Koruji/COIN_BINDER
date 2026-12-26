export type User = {
  id: number;
  email: string;
  created_at: string;
};

export type SessionUser = User & {
  csrf_token: string;
};

export type Credentials = {
  email: string;
  password: string;
};
