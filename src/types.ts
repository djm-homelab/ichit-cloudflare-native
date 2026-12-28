export type Role = "admin" | "operator";

export interface Env {
  DB: D1Database;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  BOOTSTRAP_EMAIL?: string;
  CSRF_SECRET?: string;
  APP_ENV?: string;
  DEV_ACCESS_EMAIL?: string;
}

export interface AppUser {
  user_id: number;
  email: string;
  display_name: string;
  role: Role;
  active: number;
}

export interface AppBindings {
  Bindings: Env;
  Variables: {
    user: AppUser;
    csrfToken: string;
  };
}
