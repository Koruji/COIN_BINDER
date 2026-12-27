export type User = {
  id: number;
  email: string;
  username: string;
  created_at: string;
};

export type SessionUser = User & {
  csrf_token: string;
};

export type Credentials = {
  email: string;
  password: string;
};

export type Registration = Credentials & {
  username: string;
};
