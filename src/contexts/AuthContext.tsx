import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from 'react'
import {
  GoogleOAuthProvider,
  googleLogout,
  useGoogleLogin,
} from '@react-oauth/google'
import { getGoogleProfile, loadProfile, saveProfile, type User } from './profile'

interface AuthContextProps {
  user: User | null;
  loginWithGoogle: () => void;
  logout: () => void;
  registerManual: (name: string) => void;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthInnerProvider>{children}</AuthInnerProvider>
    </GoogleOAuthProvider>
  )
}

const AuthInnerProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    setUser(loadProfile(localStorage))
  }, [])

  const setProfile = (profile: User | null) => {
    setUser(profile)
    saveProfile(localStorage, profile)
  }

  const login = useGoogleLogin({
    onSuccess: async tokenResponse => {
      try {
        setProfile(await getGoogleProfile(tokenResponse.access_token))
      } catch {
        console.error('Failed to fetch Google profile')
      }
    },
  })

  const loginWithGoogle = () => login()

  const logout = () => {
    setProfile(null)
    googleLogout()
  }

  const registerManual = (name: string) => {
    setProfile({ id: crypto.randomUUID(), name, email: '' })
  }

  return (
    <AuthContext.Provider
      value={{ user, loginWithGoogle, logout, registerManual }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
