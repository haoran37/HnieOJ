import type { InjectionKey, Ref, ShallowRef } from 'vue'
import type { Profile } from '@/utils/dto'

export interface UserProfileContext {
  profile: ShallowRef<Profile | undefined>
  loading: Ref<boolean>
  error: Ref<string>
  reload: () => Promise<void>
  isOwner: Ref<boolean>
}

export const USER_PROFILE_KEY: InjectionKey<UserProfileContext> = Symbol('userProfile')
