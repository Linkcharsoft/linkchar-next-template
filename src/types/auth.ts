export type AuthType = {
  access: string
  refresh: string
  access_expiration: string
  refresh_expiration: string
}

export type UserType = {
  id: number
  first_name: string
  last_name: string
  email: string
  profile: {
    is_register_complete: boolean
    created_at: string
    updated_at: string
  }
  created_at: string
  updated_at: string
}

export type SessionType = AuthType & {
  id: number
}