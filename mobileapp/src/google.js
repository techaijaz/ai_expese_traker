import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin'
import { GOOGLE_WEB_CLIENT_ID } from './config'

GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID })

// Resolves to a Google id token, or null if the person closed the account picker.
export async function getGoogleCredential() {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
    const result = await GoogleSignin.signIn()
    return result.type === 'success' ? result.data.idToken : null
  } catch (error) {
    // code 10 = this app's signing key is not registered in Google Cloud yet
    if (String(error.code) === '10' || /DEVELOPER_ERROR/.test(error.message)) {
      throw new Error('Google sign-in is not set up for this app yet. Use email and password for now.')
    }
    if (error.code === statusCodes.IN_PROGRESS) return null
    throw error
  }
}

export const googleSignOut = () => GoogleSignin.signOut().catch(() => {})
